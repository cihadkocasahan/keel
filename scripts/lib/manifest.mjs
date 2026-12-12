// manifest.mjs — kitin projeye yazdığı dosyaların haritası (ADR 0016, dilim 1).
// Liste payload/payload.json'dan okunur (PowerShell de aynı dosyayı okur). lite.files proje yolunu
// kit kaynağına eşler: betikler projede .agents/bin/ altındadır (kit deposunda scripts/). Her dosyanın
// SHA-256 değeri, projeye YAZILACAK bayt üzerinden hesaplanır: lite profilde .md dosyalarından
// `@profile:full` bölümleri çıkarılmış ve kit yolları proje yollarına çevrilmiş hali. Böylece kilit
// dosyasındaki hash projedeki dosyayla birebir karşılaştırılabilir.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const PROFILE_BLOCK = /^[ \t]*<!-- @profile:full -->[ \t]*\r?\n[\s\S]*?^[ \t]*<!-- @end-profile -->[ \t]*(?:\r?\n|(?![\s\S]))/gm;

export const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const toPosix = (p) => p.split(path.sep).join('/');

export function loadPayload(kitRoot) {
  const file = path.join(kitRoot, 'payload', 'payload.json');
  if (!existsSync(file)) throw new Error(`yük listesi bulunamadı: ${file}`);
  const payload = JSON.parse(readFileSync(file, 'utf8').replace(/^﻿/, ''));
  const files = payload.lite?.files;
  if (payload.schema !== 2 || !files || typeof files !== 'object' || Array.isArray(files) || !Array.isArray(payload.full?.dirs)) {
    throw new Error(`yük listesi biçimi geçersiz (schema 2 bekleniyor): ${file}`);
  }
  return payload;
}

// Kit yolu -> proje yolu çevirileri (scripts/kit.mjs -> .agents/bin/kit.mjs); uzun yol önce.
// Hem / hem \ yazımı çevrilir: dokümanlarda PowerShell komutları ters bölüyle yazılır.
export function pathRewrites(payload) {
  const pairs = [];
  for (const [target, source] of Object.entries(payload.lite.files)) {
    if (target === source) continue;
    pairs.push([source, target], [source.replace(/\//g, '\\'), target.replace(/\//g, '\\')]);
  }
  const libSrc = 'scripts/lib/', libDst = '.agents/bin/lib/';
  if (Object.entries(payload.lite.files).some(([t, s]) => t.startsWith(libDst) && s.startsWith(libSrc))) {
    pairs.push([libSrc, libDst], ['scripts\\lib\\', '.agents\\bin\\lib\\']);
  }
  return pairs.sort((a, b) => b[0].length - a[0].length);
}

// Kit yolunu proje yoluna çevirir. Önündeki bölüm başka bir klasörse (<kit>/scripts, $env:X\\scripts,
// projects/a/scripts) çevrilmez: o yol kit deposunu gösterir. ./ ve .\\ öneki çevrilir.
export function rewritePaths(text, rewrites) {
  let out = text;
  for (const [from, to] of rewrites) {
    const esc = from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(`(?<![A-Za-z0-9_\\-}>])(?<![A-Za-z0-9_\\-}>][/\\\\])${esc}`, 'g'), to);
  }
  return out;
}

// Lite kopyada .md dosyasının projeye yazılan baytları (Get-LiteFileBytes ile aynı kural):
// `@profile:full` bölümleri çıkar, kit yolları proje yollarına çevrilir.
export function liteBytes(absPath, rewrites = []) {
  return liteTransform(readFileSync(absPath), absPath, rewrites);
}

// liteBytes'ın bellekteki baytlar için hali (adopt kitin eski sürümlerini Git'ten okur).
export function liteTransform(bytes, name, rewrites = []) {
  if (path.extname(name) !== '.md') return bytes;
  const text = bytes.toString('utf8');
  let out = text;
  if (text.includes('<!-- @profile:full -->')) {
    out = text.replace(PROFILE_BLOCK, '');
    // `@profile:full` bloğu dosya sonunda kalınca önündeki boş satır geride kalır;
    // sondaki boş satırları tek satır sonuna indir (pre-commit "blank line at EOF" kapısı).
    // Yalnız profil bloğu çıkarılan dosyada: üçüncü taraf skill'ler bayt bayt korunur.
    const eol = text.includes('\r\n') ? '\r\n' : '\n';
    out = out.replace(/(?:[^\S\r\n]*\r?\n)+$/, '') + eol;
  }
  if (rewrites.length) out = rewritePaths(out, rewrites);
  return out === text ? bytes : Buffer.from(out, 'utf8');
}

// Lite kit dosyaları: [proje yolu, kaynak yolu] çiftleri. packs verilirse seçili stack paketlerinin skill
// klasörlerindeki her dosya da eklenir (ADR 0022; eşleme payload.lite.packs, klasör kitte skills/<ad>/).
export function liteEntries(payload, { kitRoot = null, packs = [] } = {}) {
  const entries = Object.entries(payload.lite.files);
  if (!kitRoot || !packs?.length) return entries;
  const seen = new Set(entries.map(([rel]) => rel));
  for (const rel of packFiles(kitRoot, payload, packs)) if (!seen.has(rel)) { seen.add(rel); entries.push([rel, rel]); }
  return entries;
}

// Seçili paketlerin kit dosyaları (proje yolu = kit yolu): skills/<ad>/ altındaki her dosya.
export function packFiles(kitRoot, payload, packs) {
  const map = payload.lite.packs ?? {};
  const names = [];
  for (const p of packs ?? []) for (const s of map[p] ?? []) if (!names.includes(s)) names.push(s);
  const out = [];
  for (const name of names) {
    const abs = path.join(kitRoot, 'skills', name);
    if (existsSync(abs) && !lstatSync(abs).isSymbolicLink()) walkFiles(abs, `skills/${name}`, out);
  }
  return out.sort();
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

export function buildManifest(kitRoot, { profile = 'lite', git = true, packs = [] } = {}) {
  if (!['lite', 'full'].includes(profile)) throw new Error(`profil lite veya full olmalı: ${profile}`);
  const payload = loadPayload(kitRoot);
  const local = new RegExp(payload.local);
  const files = {};
  const add = (rel, buf, owner, source) => {
    files[rel] = owner === 'seed' ? { sha256: sha256(buf), owner, source } : { sha256: sha256(buf), owner };
  };

  if (profile === 'lite') {
    const rewrites = pathRewrites(payload);
    for (const [rel, src] of liteEntries(payload, { kitRoot, packs })) {
      const abs = path.join(kitRoot, src);
      if (existsSync(abs)) files[rel] = { sha256: sha256(liteBytes(abs, rewrites)), owner: 'kit', ...(rel === src ? {} : { source: src }) };
    }
    for (const [target, source] of Object.entries(payload.lite.seed ?? {})) {
      const abs = path.join(kitRoot, source);
      if (existsSync(abs)) add(target, liteBytes(abs, rewrites), 'seed', source);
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
