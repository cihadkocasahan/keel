// lock.mjs — projenin kit kilidi: .agents/kit.lock.json (ADR 0016, dilim 1).
//
// Kilit, "bu projeye kitin hangi sürümünden hangi dosya hangi içerikle yazıldı" sorusunun
// tek cevabıdır. Yükseltme (dilim 3) dosyanın elle değiştirilip değiştirilmediğini buradan
// anlar: projedeki hash == kilitteki hash ise dosya dokunulmamıştır.
//
// Biçim (zaman damgası yok: aynı girdiden aynı bayt; tarihçe agent.config.json'da):
// {
//   "schema": 1,
//   "kit":     { "name": "...", "version": "0.34.1", "commit": "<sha|null>", "dirty"?: true },
//   "profile": "lite" | "full",
//   "answers": { ... },                    // init cevapları (ad, stack ...); yeniden üretim girdisi
//   "files":   { "<yol>": { "sha256": "<hex>", "owner": "kit" | "seed" | "managed", "source"?: "<kit yolu>" } }
// }
// owner: kit = her yükseltmede kitle aynı tutulur; seed = yalnız yoksa yazılır, sonra projenin;
//        managed = dosyanın yalnız yönetilen bloğu kitindir (dilim 3).
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { buildManifest, sha256 } from './manifest.mjs';
import { readCardPacks } from './packs.mjs';

export const LOCK_PATH = '.agents/kit.lock.json';
const OWNERS = new Set(['kit', 'seed', 'managed']);
const HEX = /^[0-9a-f]{64}$/;

export function createLock(manifest, { answers = {} } = {}) {
  return {
    schema: 1,
    // dirty: kit commit edilmemiş değişiklik içeriyordu; commit bu baytları yeniden üretmez.
    kit: { name: manifest.kit.name, version: manifest.kit.version, commit: manifest.kit.commit ?? null, ...(manifest.kit.dirty ? { dirty: true } : {}) },
    profile: manifest.profile,
    answers,
    files: manifest.files,
  };
}

export function validateLock(lock) {
  const errors = [];
  if (!lock || typeof lock !== 'object') return ['kilit bir JSON nesnesi değil'];
  if (lock.schema !== 1) errors.push(`schema 1 olmalı (${lock.schema})`);
  if (typeof lock.kit?.name !== 'string' || !lock.kit.name) errors.push('kit.name eksik');
  if (!/^\d+\.\d+\.\d+/.test(String(lock.kit?.version ?? ''))) errors.push(`kit.version SemVer değil (${lock.kit?.version})`);
  if (lock.kit?.commit !== null && lock.kit?.commit !== undefined && !/^[0-9a-f]{40}([0-9a-f]{24})?$/.test(lock.kit.commit)) errors.push('kit.commit tam git sha değil');
  if (lock.kit?.dirty !== undefined && lock.kit.dirty !== true) errors.push('kit.dirty yalnız true olabilir');
  if (!['lite', 'full'].includes(lock.profile)) errors.push(`profile lite/full değil (${lock.profile})`);
  if (!lock.files || typeof lock.files !== 'object') errors.push('files eksik');
  else {
    for (const [rel, f] of Object.entries(lock.files)) {
      if (path.isAbsolute(rel) || rel.split('/').includes('..') || rel.includes('\\')) errors.push(`proje dışı veya ters bölülü yol: ${rel}`);
      if (!HEX.test(f?.sha256 ?? '')) errors.push(`sha256 geçersiz: ${rel}`);
      if (!OWNERS.has(f?.owner)) errors.push(`owner kit/seed/managed değil: ${rel}`);
    }
  }
  return errors;
}

export function readLock(projectRoot) {
  const file = path.join(projectRoot, LOCK_PATH);
  if (!existsSync(file)) return null;
  return JSON.parse(readFileSync(file, 'utf8').replace(/^﻿/, ''));
}

// Atomik yazım: yarım kalmış kilit, yükseltmenin "dokunulmamış" kararını bozar.
export function writeLock(projectRoot, lock) {
  const errors = validateLock(lock);
  if (errors.length) throw new Error('kilit geçersiz: ' + errors.join('; '));
  const file = path.join(projectRoot, LOCK_PATH);
  mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(lock, null, 2) + '\n');
  renameSync(tmp, file);
  return file;
}

// Kilitteki her dosyanın projedeki durumu: clean | modified | missing.
// seed dosyası projeye bırakılmıştır: değişmesi beklenir, yalnız yokluğu raporlanır.
export function lockStatus(projectRoot, lock) {
  const entries = [];
  for (const [rel, f] of Object.entries(lock.files)) {
    const abs = path.join(projectRoot, rel);
    let state;
    if (!existsSync(abs)) state = 'missing';
    else if (f.owner === 'seed') state = 'clean';
    else state = sha256(readFileSync(abs)) === f.sha256 ? 'clean' : 'modified';
    entries.push({ path: rel, owner: f.owner, state });
  }
  return entries;
}

// node kit.mjs status — projenin kilide göre sapması (drift). 0 temiz, 2 sapma var, 1 kilit yok/bozuk.
export function runStatusCli({ root, asJson }) {
  let lock;
  try { lock = readLock(root); }
  catch (e) { console.error(`status: kilit okunamadı (${e.message})`); return 1; }
  if (!lock) {
    console.log(`status: ${LOCK_PATH} yok — bu proje kilitsiz (eski düzen). İçeri alma: node <kit>/scripts/kit.mjs adopt (ADR 0016, dilim 4).`);
    return 1;
  }
  const errors = validateLock(lock);
  if (errors.length) { console.error('status: kilit geçersiz — ' + errors.join('; ')); return 1; }
  const entries = lockStatus(root, lock);
  const drift = entries.filter((e) => e.state !== 'clean');
  if (asJson) {
    process.stdout.write(JSON.stringify({ kit: lock.kit, profile: lock.profile, files: entries.length, drift }, null, 2) + '\n');
  } else {
    console.log(`status: kit ${lock.kit.version}${lock.kit.commit ? ' @ ' + lock.kit.commit.slice(0, 7) : ''} · ${lock.profile} · ${entries.length} dosya`);
    for (const e of drift) console.log(`  [${e.state === 'missing' ? 'YOK' : 'DEĞİŞTİ'}] ${e.path}  (${e.owner})`);
    console.log(drift.length ? `Sapma: ${drift.length} dosya — kit dosyasını elle değiştirme; yükseltme bunları ezmez, plana "manual" olarak yazar.` : 'Sapma yok.');
  }
  return drift.length ? 2 : 0;
}

// Kilidi yalnız kanıtla yazar: projedeki her kit dosyası bu kitin baytlarıyla birebir aynıysa.
// init ve sync-kit hemen sonrasında bu doğrudur; aksi halde dosyanın kökeni bilinmez (adopt işi).
export function lockProject(kitRoot, projectRoot, { profile } = {}) {
  let card = {};
  const cardFile = path.join(projectRoot, 'agent.config.json');
  if (existsSync(cardFile)) card = JSON.parse(readFileSync(cardFile, 'utf8').replace(/^\uFEFF/, ''));
  const prof = profile || card.profile || 'full';
  const manifest = buildManifest(kitRoot, { profile: prof, packs: prof === 'lite' ? (readCardPacks(projectRoot) ?? []) : [] });
  const mismatches = [];
  for (const [rel, f] of Object.entries(manifest.files)) {
    if (f.owner !== 'kit') continue;
    const abs = path.join(projectRoot, rel);
    if (!existsSync(abs)) mismatches.push({ path: rel, state: 'missing' });
    else if (sha256(readFileSync(abs)) !== f.sha256) mismatches.push({ path: rel, state: 'modified' });
  }
  if (mismatches.length) return { ok: false, profile: prof, mismatches };
  const answers = {};
  for (const k of ['name', 'slug', 'stack', 'branchStrategy']) if (card[k]) answers[k] = card[k];
  const lock = createLock(manifest, { answers });
  return { ok: true, profile: prof, file: writeLock(projectRoot, lock), lock };
}

// node kit.mjs lock --project <klasör> [--profile lite|full] — 0 yazıldı, 2 uyuşmazlık, 1 hata.
export function runLockCli({ kitRoot, project, profile }) {
  if (!project) { console.error('lock: --project <klasör> gerekli'); return 1; }
  let r;
  try { r = lockProject(kitRoot, project, { profile }); }
  catch (e) { console.error(`lock: ${e.message}`); return 1; }
  if (r.ok) {
    const k = r.lock.kit;
    console.log(`lock: ${r.file}  (${r.profile}, ${Object.keys(r.lock.files).length} dosya, kit ${k.version}${k.commit ? ' @ ' + k.commit.slice(0, 7) : ''})`);
    return 0;
  }
  console.log(`lock: yazılmadı — ${r.mismatches.length} kit dosyası bu kit sürümüyle aynı değil (${r.profile}):`);
  for (const m of r.mismatches.slice(0, 20)) console.log(`  [${m.state === 'missing' ? 'YOK' : 'FARKLI'}] ${m.path}`);
  if (r.mismatches.length > 20) console.log(`  … ${r.mismatches.length - 20} dosya daha`);
  console.log('Dosyaların kökeni bilinmiyor: önce sync-kit ile tazele ya da adopt kullan (ADR 0016, dilim 4).');
  return 2;
}
