// manifest.mjs — kitin projeye yazdığı dosyaların haritası (ADR 0016, dilim 1).
// Liste scripts/lib/payload.json'dan okunur (PowerShell de aynı dosyayı okur). Her dosyanın
// SHA-256 değeri, projeye YAZILACAK bayt üzerinden hesaplanır: lite profilde .md dosyalarından
// `@profile:full` bölümleri çıkarılmış hali. Böylece kilit dosyasındaki hash projedeki dosyayla
// birebir karşılaştırılabilir.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const PROFILE_BLOCK = /^[ \t]*<!-- @profile:full -->[ \t]*\r?\n[\s\S]*?^[ \t]*<!-- @end-profile -->[ \t]*(?:\r?\n|(?![\s\S]))/gm;

export const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const toPosix = (p) => p.split(path.sep).join('/');

export function loadPayload(kitRoot) {
  const file = path.join(kitRoot, 'scripts', 'lib', 'payload.json');
  if (!existsSync(file)) throw new Error(`yük listesi bulunamadı: ${file}`);
  const payload = JSON.parse(readFileSync(file, 'utf8').replace(/^﻿/, ''));
  if (payload.schema !== 1 || !Array.isArray(payload.lite?.files) || !Array.isArray(payload.full?.dirs)) {
    throw new Error(`yük listesi biçimi geçersiz: ${file}`);
  }
  return payload;
}

// Lite kopyada .md dosyasının projeye yazılan baytları (Get-LiteFileBytes ile aynı kural).
export function liteBytes(absPath) {
  const bytes = readFileSync(absPath);
  if (path.extname(absPath) !== '.md') return bytes;
  const text = bytes.toString('utf8');
  if (!text.includes('<!-- @profile:full -->')) return bytes;
  return Buffer.from(text.replace(PROFILE_BLOCK, ''), 'utf8');
}

function walkFiles(abs, rel, out) {
  for (const entry of readdirSync(abs, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) continue;
    const childAbs = path.join(abs, entry.name);
    const childRel = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) walkFiles(childAbs, childRel, out);
    else if (entry.isFile()) out.push(childRel);
  }
}

function gitInfo(kitRoot, paths) {
  const run = (args) => spawnSync('git', ['-C', kitRoot, ...args], { encoding: 'utf8' });
  const head = run(['rev-parse', 'HEAD']);
  if (head.status !== 0) return { commit: null, dirty: null };
  const status = run(['status', '--porcelain', '--', ...paths]);
  return { commit: head.stdout.trim(), dirty: status.status === 0 ? status.stdout.trim().length > 0 : null };
}

function kitIdentity(kitRoot) {
  const versionFile = path.join(kitRoot, '.agents', 'VERSION');
  const version = existsSync(versionFile) ? readFileSync(versionFile, 'utf8').replace(/^﻿/, '').trim() : '0.0.0';
  let name = path.basename(kitRoot);
  const card = path.join(kitRoot, 'agent.config.json');
  if (existsSync(card)) {
    try {
      const c = JSON.parse(readFileSync(card, 'utf8').replace(/^﻿/, ''));
      if (c.kind === 'project') throw new Error(`manifest kit kökünden üretilir; bu klasör bir proje: ${kitRoot}`);
      if (c.slug || c.name) name = String(c.slug || c.name);
    } catch (e) { if (/kit kökünden/.test(e.message)) throw e; }
  }
  return { name, version };
}

export function buildManifest(kitRoot, { profile = 'lite', git = true } = {}) {
  if (!['lite', 'full'].includes(profile)) throw new Error(`profil lite veya full olmalı: ${profile}`);
  const payload = loadPayload(kitRoot);
  const local = new RegExp(payload.local);
  const files = {};
  const add = (rel, buf, owner, source) => {
    files[rel] = owner === 'seed' ? { sha256: sha256(buf), owner, source } : { sha256: sha256(buf), owner };
  };

  if (profile === 'lite') {
    for (const rel of payload.lite.files) {
      const abs = path.join(kitRoot, rel);
      if (existsSync(abs)) add(rel, liteBytes(abs), 'kit');
    }
    for (const [target, source] of Object.entries(payload.lite.seed ?? {})) {
      const abs = path.join(kitRoot, source);
      if (existsSync(abs)) add(target, readFileSync(abs), 'seed', source);
    }
  } else {
    const rels = [];
    for (const dir of payload.full.dirs) {
      const abs = path.join(kitRoot, dir);
      if (existsSync(abs) && !lstatSync(abs).isSymbolicLink()) walkFiles(abs, dir, rels);
    }
    for (const rel of payload.full.files ?? []) if (existsSync(path.join(kitRoot, rel))) rels.push(rel);
    for (const rel of rels) {
      if (local.test(rel)) continue;
      add(toPosix(rel), readFileSync(path.join(kitRoot, rel)), 'kit');
    }
  }

  const sorted = Object.fromEntries(Object.keys(files).sort().map((k) => [k, files[k]]));
  const id = kitIdentity(kitRoot);
  const sources = Object.entries(sorted).map(([rel, f]) => f.source ?? rel);
  const info = git ? gitInfo(kitRoot, sources) : { commit: null, dirty: null };
  return { schema: 1, kit: { ...id, commit: info.commit, dirty: info.dirty }, profile, files: sorted };
}

export function runManifestCli({ root, profile, out }) {
  let manifest;
  try { manifest = buildManifest(root, { profile }); }
  catch (e) { console.error(`manifest: ${e.message}`); return 1; }
  const text = JSON.stringify(manifest, null, 2) + '\n';
  if (!out) { process.stdout.write(text); return 0; }
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, text);
  const k = manifest.kit;
  console.log(`manifest: ${out}  (${manifest.profile}, ${Object.keys(manifest.files).length} dosya, kit ${k.version}` +
    `${k.commit ? ' @ ' + k.commit.slice(0, 7) : ''}${k.dirty ? ', commit edilmemiş değişiklik var' : ''})`);
  return 0;
}
