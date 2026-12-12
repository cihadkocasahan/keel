// align.mjs — mevcut projeye kit hizalaması yapılırken etkilenen yolların kaydı (.agents/kit-alignment.json).
// Kayıt, sonraki ajanın hangi kit farklarını commit'e alacağını Git durumuyla karşılaştırarak seçmesi içindir
// (orchestration.md). Biçim _lib.ps1 → Get-KitAlignmentBaseline / Write-KitAlignmentNote ile aynıdır;
// sync-kit.ps1 aynı kaydı PowerShell'den yazmaya devam eder (ADR 0016 dilim 5'e kadar).
import { createHash, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadPayload } from './manifest.mjs';

// Get-FileHash ile aynı biçim: büyük harfli SHA-256.
const fileHash = (file) => createHash('sha256').update(readFileSync(file)).digest('hex').toUpperCase();
const isFile = (file) => existsSync(file) && statSync(file).isFile();
const readText = (file) => readFileSync(file, 'utf8').replace(/^﻿/, '');

const PROJECT_FILES = ['.gitignore', 'AGENTS.md', 'INDEX.md', 'agent.config.json', 'CONTEXT.md', 'CHANGELOG.md',
  'docs/handoff.md', 'docs/adr/README.md', '.agents/claims.md', '.agents/adapters/README.md',
  '.agents/user-profile.md', '.agents/logs/README.md', '.agents/rules/audit.rules',
  '.agents/project-workflow.json', 'teams/project-delivery/TEAM.md'];

function walk(abs, rel, out) {
  for (const e of readdirSync(abs, { withFileTypes: true })) {
    const childRel = `${rel}/${e.name}`;
    if (e.isDirectory()) walk(path.join(abs, e.name), childRel, out);
    else if (e.isFile()) out.push(childRel);
  }
}

// Git'te commit bekleyen yollar (projeye göre göreli). Git yoksa veya proje depo değilse null.
export function pendingPaths(target) {
  const prefix = spawnSync('git', ['-C', target, 'rev-parse', '--show-prefix'], { encoding: 'utf8' });
  if (prefix.error || prefix.status !== 0) return null;
  const pre = prefix.stdout.trim();
  const st = spawnSync('git', ['-C', target, 'status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all', '--', '.'], { encoding: 'utf8' });
  if (st.status !== 0) throw new Error(`Git durumu okunamadı: ${target}`);
  const paths = new Set();
  for (const entry of st.stdout.split('\0')) {
    if (entry.length <= 3) continue;
    const p = entry.slice(3);
    if (p.startsWith(pre)) paths.add(p.slice(pre.length));
  }
  return paths;
}

export function alignmentBaseline(kitRoot, target, profile) {
  const payload = loadPayload(kitRoot);
  const local = new RegExp(payload.local);
  let relative = [];
  if (profile === 'lite') relative = [...payload.lite.files];
  else {
    for (const dir of payload.full.dirs) {
      const abs = path.join(kitRoot, dir);
      if (existsSync(abs)) walk(abs, dir, relative);
    }
  }
  const paths = [...new Set([...relative.filter((p) => !local.test(p)), ...PROJECT_FILES])].sort();
  const hashes = new Map();
  for (const p of paths) {
    const file = path.join(target, p);
    hashes.set(p, isFile(file) ? fileHash(file) : '');
  }
  return { hashes, pending: pendingPaths(target), sourceFiles: new Set(relative) };
}

export function writeAlignmentNote(kitRoot, target, baseline, log = () => {}) {
  const note = path.join(target, '.agents/kit-alignment.json');
  const pending = pendingPaths(target);
  const files = new Map();
  if (existsSync(note)) {
    const previous = JSON.parse(readText(note));
    if (previous.schema !== 1) throw new Error(`Hizalama kaydı şeması tanınmıyor: ${note}`);
    for (const entry of previous.files ?? []) {
      if (pending === null || pending.has(entry.path)) files.set(entry.path, entry);
    }
  }
  const same = (a, b) => String(a ?? '').toUpperCase() === String(b ?? '').toUpperCase();
  for (const [p, before] of baseline.hashes) {
    if (pending !== null && !pending.has(p)) continue;
    const file = path.join(target, p);
    if (!isFile(file)) continue;
    const hash = fileHash(file);
    const prior = files.get(p);
    const source = path.join(kitRoot, p);
    const adopted = pending !== null && baseline.sourceFiles.has(p) && isFile(source) && hash === fileHash(source);
    const pendingProjectFile = pending !== null && ['AGENTS.md', 'INDEX.md', '.gitignore'].includes(p) &&
      /orchestration\.md|\bINDEX\b|\.agents\/sessions\.json/i.test(readText(file));
    if (hash === before && !prior && !adopted && !pendingProjectFile) continue;
    const review = prior
      ? Boolean(prior.reviewRequired || !same(prior.sha256, before))
      : Boolean(before && baseline.pending && baseline.pending.has(p) && (hash !== before || pendingProjectFile));
    files.set(p, { path: p, sha256: hash, reviewRequired: review });
  }
  if (files.size === 0) return false;
  const versionFile = path.join(target, '.agents/VERSION');
  const record = {
    schema: 1,
    source: 'agent-env-setup',
    kitVersion: existsSync(versionFile) ? readText(versionFile).trim() : '0.0.0',
    files: [...files.keys()].sort().map((k) => files.get(k)),
  };
  const text = JSON.stringify(record, null, 2) + os.EOL;
  if (existsSync(note) && readFileSync(note, 'utf8') === text) return false;
  const temp = `${note}.${randomUUID().replace(/-/g, '')}.tmp`;
  try { writeFileSync(temp, text); renameSync(temp, note); }
  finally { rmSync(temp, { force: true }); }
  log('[kit] hizalama kaydı: .agents/kit-alignment.json');
  return true;
}
