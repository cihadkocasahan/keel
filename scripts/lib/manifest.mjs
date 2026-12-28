// manifest.mjs — Keel’in projeye yazdığı dosyaların haritası (ADR 0016, dilim 1).
// Liste payload/payload.json'dan okunur (PowerShell de aynı dosyayı okur). lite.files proje yolunu
// keel kaynağına eşler: betikler projede .agents/bin/ altındadır (keel deposunda scripts/). Her dosyanın
// SHA-256 değeri, projeye YAZILACAK bayt üzerinden hesaplanır: lite profilde .md dosyalarından
// `@profile:full` bölümleri çıkarılmış ve keel yolları proje yollarına çevrilmiş hali. Böylece kilit
// dosyasındaki hash projedeki dosyayla birebir karşılaştırılabilir.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const PROFILE_BLOCK = /^[ \t]*<!-- @profile:full -->[ \t]*\r?\n[\s\S]*?^[ \t]*<!-- @end-profile -->[ \t]*(?:\r?\n|(?![\s\S]))/gm;

export const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

// Satır sonu (CRLF/LF) projenin git ayarına göre değişir (core.autocrlf, .gitattributes): aynı keel baytı
// Windows'ta CRLF, Linux klonunda LF olur. Kilit ham hash'in yanında LF'e indirgenmiş hash'i de taşır (`lf`,
// yalnız farklıysa); karşılaştırma ikisinden birini kabul eder. Böylece yalnız satır sonu farkı "elle
// değiştirildi" sayılmaz (sahte SAPMA, upgrade'de gereksiz .keel-new/manual).
export const eolNorm = (buf) => {
  if (buf.includes(0)) return buf; // ikili dosya
  const text = buf.toString('utf8');
  return text.includes('\r\n') ? Buffer.from(text.replace(/\r\n/g, '\n'), 'utf8') : buf;
};
export const lfHash = (buf) => sha256(eolNorm(buf));
// Kilit/manifest girdisi için hash alanları: { sha256, lf? }.
export const hashFields = (buf) => { const raw = sha256(buf), lf = lfHash(buf); return raw === lf ? { sha256: raw } : { sha256: raw, lf }; };
// Diskteki bayt kilit/manifest girdisiyle aynı içerik mi (satır sonu farkı yok sayılır)?
export function sameContent(buf, entry) {
  if (!entry) return false;
  const raw = sha256(buf);
  if (raw === entry.sha256) return true;
  const norm = eolNorm(buf);
  const lf = sha256(norm);
  if (lf === entry.lf || lf === entry.sha256) return true;
  // `lf` alanı olmayan eski kilit: kaynak CRLF ise ham hash CRLF baytındandır
  if (entry.lf === undefined && !norm.includes(0)) return sha256(Buffer.from(norm.toString('utf8').replace(/\n/g, '\r\n'), 'utf8')) === entry.sha256;
  return false;
}
const toPosix = (p) => p.split(path.sep).join('/');

export function loadPayload(keelRoot) {
  const file = path.join(keelRoot, 'payload', 'payload.json');
  if (!existsSync(file)) throw new Error(`yük listesi bulunamadı: ${file}`);
  const payload = JSON.parse(readFileSync(file, 'utf8').replace(/^﻿/, ''));
  const files = payload.lite?.files;
  if (payload.schema !== 2 || !files || typeof files !== 'object' || Array.isArray(files) || !Array.isArray(payload.full?.dirs)) {
    throw new Error(`yük listesi biçimi geçersiz (schema 2 bekleniyor): ${file}`);
  }
  return payload;
}

// Keel yolu -> proje yolu çevirileri (scripts/keel.mjs -> .agents/bin/keel.mjs); uzun yol önce.
// Hem / hem \ yazımı çevrilir: dokümanlarda PowerShell komutları ters bölüyle yazılır.
export function pathRewrites(payload) {
  const pairs = [];
  // rewriteOnly: projeye yazılmayan ama eski belge metinlerinde geçebilecek yol eşleşmeleri
  // (kaldırılan kit.mjs shim'i gibi) — adopt/unlock hash tanıması için.
  for (const [target, source] of Object.entries({ ...(payload.lite.rewriteOnly ?? {}), ...payload.lite.files })) {
    if (target === source) continue;
    pairs.push([source, target], [source.replace(/\//g, '\\'), target.replace(/\//g, '\\')]);
  }
  const libSrc = 'scripts/lib/', libDst = '.agents/bin/lib/';
  if (Object.entries(payload.lite.files).some(([t, s]) => t.startsWith(libDst) && s.startsWith(libSrc))) {
    pairs.push([libSrc, libDst], ['scripts\\lib\\', '.agents\\bin\\lib\\']);
  }
  return pairs.sort((a, b) => b[0].length - a[0].length);
}

// Keel yolunu proje yoluna çevirir. Önündeki bölüm başka bir klasörse (<keel>/scripts, $env:X\\scripts,
// projects/a/scripts) çevrilmez: o yol keel deposunu gösterir. ./ ve .\\ öneki çevrilir.
export function rewritePaths(text, rewrites) {
  let out = text;
  for (const [from, to] of rewrites) {
    const esc = from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(`(?<![A-Za-z0-9_\\-}>])(?<![A-Za-z0-9_\\-}>][/\\\\])${esc}`, 'g'), to);
  }
  return out;
}

// Lite kopyada .md dosyasının projeye yazılan baytları (Get-LiteFileBytes ile aynı kural):
// `@profile:full` bölümleri çıkar, keel yolları proje yollarına çevrilir.
export function liteBytes(absPath, rewrites = []) {
  return liteTransform(readFileSync(absPath), absPath, rewrites);
}

// liteBytes'ın bellekteki baytlar için hali (adopt Keel’in eski sürümlerini Git'ten okur).
export function liteTransform(bytes, name, rewrites = []) {
  if (path.extname(name) !== '.md') return bytes;
  const text = bytes.toString('utf8');
  let out = text.includes('<!-- @profile:full -->') ? text.replace(PROFILE_BLOCK, '') : text;
  if (rewrites.length) out = rewritePaths(out, rewrites);
  return out === text ? bytes : Buffer.from(out, 'utf8');
}

// Lite keel dosyaları: [proje yolu, kaynak yolu] çiftleri. packs verilirse seçili stack paketlerinin skill
// klasörlerindeki her dosya da eklenir (ADR 0022; eşleme payload.lite.packs, klasör Keel’de skills/<ad>/).
export function liteEntries(payload, { keelRoot = null, packs = [] } = {}) {
  const entries = Object.entries(payload.lite.files);
  if (!keelRoot || !packs?.length) return entries;
  const seen = new Set(entries.map(([rel]) => rel));
  for (const rel of packFiles(keelRoot, payload, packs)) if (!seen.has(rel)) { seen.add(rel); entries.push([rel, rel]); }
  return entries;
}

// Seçili paketlerin keel dosyaları (proje yolu = keel yolu): skills/<ad>/ altındaki her dosya.
export function packFiles(keelRoot, payload, packs) {
  const map = payload.lite.packs ?? {};
  const names = [];
  for (const p of packs ?? []) for (const s of map[p] ?? []) if (!names.includes(s)) names.push(s);
  const out = [];
  for (const name of names) {
    const abs = path.join(keelRoot, 'skills', name);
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

function gitInfo(keelRoot, paths) {
  const run = (args) => spawnSync('git', ['-C', keelRoot, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const head = run(['rev-parse', 'HEAD']);
  if (head.status !== 0) return { commit: null, dirty: null };
  const status = run(['status', '--porcelain', '--', ...paths]);
  return { commit: head.stdout.trim(), dirty: status.status === 0 ? status.stdout.trim().length > 0 : null };
}

function keelIdentity(keelRoot) {
  const versionFile = path.join(keelRoot, '.agents', 'VERSION');
  const version = existsSync(versionFile) ? readFileSync(versionFile, 'utf8').replace(/^﻿/, '').trim() : '0.0.0';
  let name = path.basename(keelRoot);
  const card = path.join(keelRoot, 'agent.config.json');
  if (existsSync(card)) {
    try {
      const c = JSON.parse(readFileSync(card, 'utf8').replace(/^﻿/, ''));
      if (c.kind === 'project') throw new Error(`manifest keel kökünden üretilir; bu klasör bir proje: ${keelRoot}`);
      if (c.slug || c.name) name = String(c.slug || c.name);
    } catch (e) { if (/keel kökünden/.test(e.message)) throw e; }
  }
  return { name, version };
}

export function buildManifest(keelRoot, { profile = 'lite', git = true, packs = [] } = {}) {
  if (!['lite', 'full'].includes(profile)) throw new Error(`profil lite veya full olmalı: ${profile}`);
  const payload = loadPayload(keelRoot);
  const local = new RegExp(payload.local);
  const files = {};
  const add = (rel, buf, owner, source) => {
    files[rel] = owner === 'seed' ? { ...hashFields(buf), owner, source } : { ...hashFields(buf), owner };
  };

  if (profile === 'lite') {
    const rewrites = pathRewrites(payload);
    for (const [rel, src] of liteEntries(payload, { keelRoot, packs })) {
      const abs = path.join(keelRoot, src);
      if (existsSync(abs)) files[rel] = { ...hashFields(liteBytes(abs, rewrites)), owner: 'keel', ...(rel === src ? {} : { source: src }) };
    }
    for (const [target, source] of Object.entries(payload.lite.seed ?? {})) {
      const abs = path.join(keelRoot, source);
      if (existsSync(abs)) add(target, liteBytes(abs, rewrites), 'seed', source);
    }
  } else {
    const rels = [];
    for (const dir of payload.full.dirs) {
      const abs = path.join(keelRoot, dir);
      if (existsSync(abs) && !lstatSync(abs).isSymbolicLink()) walkFiles(abs, dir, rels);
    }
    for (const rel of payload.full.files ?? []) if (existsSync(path.join(keelRoot, rel))) rels.push(rel);
    // Tohum dosyaları (payload.full.seed) projenin malıdır: ilk kurulumda yazılır, yükseltme ezmez, sapma sayılmaz.
    // .gitignore'un Keel’in istediği satırları reconcile.mjs ile eksikse eklenir; user-profile proje tercihlerini taşır.
    const seeds = payload.full.seed ?? {};
    for (const rel of rels) {
      if (local.test(rel) || seeds[toPosix(rel)]) continue;
      add(toPosix(rel), readFileSync(path.join(keelRoot, rel)), 'keel');
    }
    for (const [target, source] of Object.entries(seeds)) {
      const abs = path.join(keelRoot, source);
      if (existsSync(abs)) add(target, readFileSync(abs), 'seed', source);
    }
  }

  const sorted = Object.fromEntries(Object.keys(files).sort().map((k) => [k, files[k]]));
  const id = keelIdentity(keelRoot);
  const sources = Object.entries(sorted).map(([rel, f]) => f.source ?? rel);
  const info = git ? gitInfo(keelRoot, sources) : { commit: null, dirty: null };
  return { schema: 1, keel: { ...id, commit: info.commit, dirty: info.dirty }, profile, files: sorted };
}

export function runManifestCli({ root, profile, out }) {
  let manifest;
  try { manifest = buildManifest(root, { profile }); }
  catch (e) { console.error(`manifest: ${e.message}`); return 1; }
  const text = JSON.stringify(manifest, null, 2) + '\n';
  if (!out) { process.stdout.write(text); return 0; }
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, text);
  const k = manifest.keel;
  console.log(`manifest: ${out}  (${manifest.profile}, ${Object.keys(manifest.files).length} dosya, keel ${k.version}` +
    `${k.commit ? ' @ ' + k.commit.slice(0, 7) : ''}${k.dirty ? ', commit edilmemiş değişiklik var' : ''})`);
  return 0;
}
