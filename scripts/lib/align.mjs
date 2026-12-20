// align.mjs — mevcut projeye kit hizalaması yapılırken etkilenen yolların kaydı (.agents/kit-alignment.json).
// Kayıt, sonraki ajanın hangi kit farklarını commit'e alacağını Git durumuyla karşılaştırarak seçmesi içindir
// (orchestration.md). Biçim _lib.ps1 → Get-KitAlignmentBaseline / Write-KitAlignmentNote ile aynıdır;
// sync-kit.ps1 aynı kaydı PowerShell'den yazmaya devam eder (ADR 0016 dilim 5'e kadar).
import { createHash, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, renameSync, rmdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { liteBytes, liteEntries, loadPayload, pathRewrites, rewritePaths } from './manifest.mjs';
import { readCardPacks } from './packs.mjs';
import { findBlock } from './block.mjs';

// Get-FileHash ile aynı biçim: büyük harfli SHA-256.
const bufHash = (buf) => createHash('sha256').update(buf).digest('hex').toUpperCase();
const fileHash = (file) => bufHash(readFileSync(file));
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
  const prefix = spawnSync('git', ['-C', target, 'rev-parse', '--show-prefix'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (prefix.error || prefix.status !== 0) return null;
  const pre = prefix.stdout.trim();
  const st = spawnSync('git', ['-C', target, 'status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all', '--', '.'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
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
  // expected: proje yolu -> kitin o yola yazacağı baytın hash'i (hizalamanın getirdiği dosyayı tanımak için).
  const expected = new Map();
  if (profile === 'lite') {
    const rewrites = pathRewrites(payload);
    for (const [rel, src] of liteEntries(payload, { kitRoot, packs: readCardPacks(target) ?? [] })) {
      const abs = path.join(kitRoot, src);
      if (isFile(abs)) expected.set(rel, bufHash(liteBytes(abs, rewrites)));
    }
  } else {
    const relative = [];
    for (const dir of payload.full.dirs) {
      const abs = path.join(kitRoot, dir);
      if (existsSync(abs)) walk(abs, dir, relative);
    }
    for (const rel of relative) expected.set(rel, fileHash(path.join(kitRoot, rel)));
  }
  const paths = [...new Set([...[...expected.keys()].filter((p) => !local.test(p)), ...PROJECT_FILES])].sort();
  const hashes = new Map();
  for (const p of paths) {
    const file = path.join(target, p);
    hashes.set(p, isFile(file) ? fileHash(file) : '');
  }
  return { hashes, pending: pendingPaths(target), expected };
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
    const adopted = pending !== null && baseline.expected.has(p) && hash === baseline.expected.get(p);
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
    source: 'keel',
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

// Proje malı metinlerde kit yolları (ajanın okuduğu, R33'ün denetlediği yerler).
const TEXT_FILES = ['AGENTS.md', 'CONTEXT.md', 'docs/handoff.md', '.agents/rules/audit.rules', '.agents/user-profile.md'];
const TEXT_DIRS = ['teams', 'skills', '.agents/adapters', '.agents/workflows', '.agents/rules'];

// Eski düzenden yeni düzene (ADR 0016): kit betikleri projede scripts/ altındaydı, şimdi .agents/bin/.
// - payload.lite.retired içindeki eski kopya kilitteki hash'le veya kitin bugünkü baytıyla aynıysa silinir
//   (elle değiştirilmemiş); değilse korunur ve [manual] yazılır.
// - Boş kalan scripts/lib ve scripts klasörü kalkar (projenin kendi dosyası varsa kalır).
// - Proje malı metinlerde kit yolu yeni yere çevrilir; AGENTS.md'de yönetilen blok varsa yalnız dışı.
export function migrateLayout(kitRoot, target, log = () => {}) {
  const payload = loadPayload(kitRoot);
  const retired = payload.lite.retired ?? {};
  let lock = null;
  try { lock = JSON.parse(readText(path.join(target, '.agents/kit.lock.json'))); } catch { /* kilitsiz eski proje */ }
  const removed = [], kept = [];
  for (const old of Object.keys(retired).sort()) {
    const file = path.join(target, old);
    if (!isFile(file)) continue;
    const hash = fileHash(file);
    const locked = lock?.files?.[old]?.sha256;
    const kitCopy = path.join(kitRoot, old);
    const untouched = (locked && hash === String(locked).toUpperCase()) || (isFile(kitCopy) && hash === fileHash(kitCopy));
    if (untouched) { rmSync(file); removed.push(old); }
    else kept.push(old);
  }
  for (const dir of ['scripts/lib', 'scripts']) {
    const abs = path.join(target, dir);
    try { if (statSync(abs).isDirectory() && readdirSync(abs).length === 0) rmdirSync(abs); } catch { /* yok */ }
  }

  const rewritten = rewriteProjectText(kitRoot, target, { payload });

  if (removed.length) log(`[taşıma] eski kit kopyası kaldırıldı (${removed.length}): scripts/ → .agents/bin/`);
  for (const p of rewritten) log(`[taşıma] yol güncellendi: ${p}`);
  for (const p of kept) log(`[manual] ${p} elle değiştirilmiş; korundu. Kitin güncel kopyası: ${retired[p] ?? 'yok (kaldırıldı)'}`);
  return { removed, kept, rewritten };
}

// Proje malı metinlerde kit yolunu (scripts/...) projedeki yerine (.agents/bin/...) çevirir; yalnız hedefi
// projede var olan çeviriler uygulanır. AGENTS.md'de yönetilen blok varsa yalnız dışı. dryRun yazmaz.
// Çevrilen dosyaların göreli yollarını döner. Tekrar çalıştırılabilir: ikinci çağrı boş döner.
// has(rel): hedef yol projede var mı (yükseltme planında: yazılacak olanlar da sayılır).
export function rewriteProjectText(kitRoot, target, { payload = loadPayload(kitRoot), dryRun = false, has = (rel) => existsSync(path.join(target, rel)), skip = () => false } = {}) {
  const rewritten = [];
  const rewrites = pathRewrites(payload).filter(([, to]) => has(to.replace(/\\/g, '/')) || to.endsWith('/') || to.endsWith('\\'));
  const files = TEXT_FILES.map((p) => path.join(target, p)).filter(isFile);
  for (const dir of TEXT_DIRS) {
    const abs = path.join(target, dir);
    if (existsSync(abs)) { const out = []; walk(abs, dir, out); files.push(...out.filter((p) => p.endsWith('.md')).map((p) => path.join(target, p))); }
  }
  for (const file of files) {
    if (skip(path.relative(target, file).split(path.sep).join('/'))) continue;
    const text = readFileSync(file, 'utf8');
    let next;
    const block = path.basename(file) === 'AGENTS.md' && path.dirname(file) === target ? findBlock(text) : null;
    if (block) next = rewritePaths(text.slice(0, block.begin), rewrites) + block.inner + rewritePaths(text.slice(block.end), rewrites);
    else next = rewritePaths(text, rewrites);
    if (next !== text) {
      if (!dryRun) writeFileSync(file, next);
      rewritten.push(path.relative(target, file).split(path.sep).join('/'));
    }
  }
  return rewritten;
}
