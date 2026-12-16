// packs.mjs — stack skill paketleri (ADR 0022).
// Kit, dil ve teknoloji skill'lerini paket olarak taşır (rust, ts, py, web, sql ...). Lite proje yalnız seçili
// paketlerin skill'lerini alır; seçim künyede `skillPacks` dizisidir. Paket → skill eşlemesi kitte
// payload/payload.json → lite.packs içindedir; bu dosya yalnız paket adlarını ve tespit kuralını bilir,
// böylece projedeki kopya (.agents/bin/lib/packs.mjs) da hangi paketin eksik olduğunu söyleyebilir.
//   node scripts/kit.mjs packs [<proje>] [--add a,b] [--remove a] [--set auto|a,b] [--json]
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { projectProfile } from './profile.mjs';

// Sıra: rapor ve künye bu sırayı izler. base her projede vardır (doküman ve yapılandırma her projede var).
export const PACKS = ['base', 'rust', 'ts', 'js', 'react', 'web', 'webtest', 'py', 'go', 'flutter', 'kotlin', 'swift', 'delphi', 'pascal', 'sql', 'shell', 'powershell', 'docker'];
// --stack değerinin doğrudan getirdiği paket (boş klasörde init: dosya yokken de seçilsin).
const STACK_PACK = { rust: 'rust', ts: 'ts', py: 'py', go: 'go', delphi: 'delphi', flutter: 'flutter' };
const SKIP = new Set(['.git', 'node_modules', 'target', 'dist', 'build', 'out', 'site', '.venv', 'venv', '__pycache__', 'bin', 'obj',
  '.agents', '.githooks', '.agentwork', '.zwork', '.answers', 'vendor', 'lib', 'backup', '__history', '__recovery']);
const read = (p) => { try { return readFileSync(p, 'utf8').replace(/^﻿/, ''); } catch { return ''; } };
const isDir = (p) => { try { return statSync(p).isDirectory(); } catch { return false; } };

// Kökten derinlik 3'e kadar dosya adları (bağımlılık ve çıktı klasörleri hariç), en çok 5000 dosya.
function listFiles(root) {
  const out = [];
  const queue = [{ abs: root, rel: '', depth: 0 }];
  for (let i = 0; i < queue.length && out.length < 5000; i++) {
    const cur = queue[i];
    let entries = [];
    try { entries = readdirSync(cur.abs, { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      const rel = cur.rel ? `${cur.rel}/${e.name}` : e.name;
      if (e.isDirectory()) {
        if (cur.depth < 3 && !SKIP.has(e.name.toLowerCase()) && !e.name.startsWith('.')) queue.push({ abs: path.join(cur.abs, e.name), rel, depth: cur.depth + 1 });
      } else if (e.isFile()) out.push(rel);
    }
  }
  return out;
}

// Projedeki dosyalardan paket önerisi. Dönen dizi PACKS sırasındadır ve base içerir.
export function detectPacks(root, { stack = '', profile } = {}) {
  const found = new Set(['base']);
  if (STACK_PACK[stack]) found.add(STACK_PACK[stack]);
  if (!root || !isDir(root)) return PACKS.filter((p) => found.has(p));
  const prof = profile ?? projectProfile(root);
  // profile.mjs her package.json'u "ts" sayar; JS/TS ayrımı aşağıda dosyalardan yapılır.
  for (const st of prof.stacks ?? []) if (STACK_PACK[st] && st !== 'ts') found.add(STACK_PACK[st]);
  const files = listFiles(path.resolve(root));
  const names = files.map((f) => path.posix.basename(f).toLowerCase());
  const ext = (re) => names.some((n) => re.test(n));

  const pkgs = files.filter((f) => path.posix.basename(f) === 'package.json');
  const pkgText = pkgs.map((f) => read(path.join(root, f))).join('\n');
  if (pkgs.length) {
    const ts = /"typescript"\s*:/.test(pkgText) || names.includes('tsconfig.json') || ext(/\.tsx?$/);
    found.add(ts ? 'ts' : 'js');
    if (/"(react|react-dom|next|preact)"\s*:/.test(pkgText)) found.add('react');
  } else if (ext(/\.(m|c)?js$/)) found.add('js');
  if (ext(/\.(html?|css|scss|sass|less|vue|svelte)$/) || /"(vite|next|astro|@sveltejs\/kit|vue)"\s*:/.test(pkgText)) found.add('web');
  if (ext(/\.(lpi|lpr|lpk|pp)$/) || (ext(/\.pas$/) && !found.has('delphi'))) found.add('pascal');
  // Mobil: Flutter (pubspec), Android Kotlin (Gradle kts ya da .kt), iOS Swift.
  if (names.includes('pubspec.yaml')) found.add('flutter');
  if (ext(/\.(kt|kts)$/)) found.add('kotlin');
  if (ext(/\.swift$/)) found.add('swift');
  if (ext(/\.sql$/)) found.add('sql');
  if (ext(/\.(sh|bash)$/)) found.add('shell');
  if (ext(/\.(ps1|psm1|psd1)$/)) found.add('powershell');
  if (names.some((n) => n === 'dockerfile' || n.startsWith('dockerfile.') || n.endsWith('.dockerfile') || /^(docker-)?compose(\.[\w-]+)?\.ya?ml$/.test(n))) found.add('docker');
  if (found.has('ts')) found.delete('js'); // ts paketi javascript-core'u da taşır
  return PACKS.filter((p) => found.has(p));
}

// Liste metnini ("auto", "rust,sql", "auto,webtest") paket dizisine çevirir. Bilinmeyen ad hata verir.
export function parsePacks(value, detected = ['base']) {
  const items = String(value ?? 'auto').split(/[,\s]+/).map((s) => s.trim().toLowerCase()).filter(Boolean);
  const out = new Set(['base']);
  for (const it of items.length ? items : ['auto']) {
    if (it === 'auto') { for (const p of detected) out.add(p); continue; }
    if (!PACKS.includes(it)) throw new Error(`bilinmeyen paket: ${it} (seçenekler: auto, ${PACKS.join(', ')})`);
    out.add(it);
  }
  return PACKS.filter((p) => out.has(p));
}

export function readCardPacks(root) {
  try {
    const card = JSON.parse(read(path.join(root, 'agent.config.json')));
    return Array.isArray(card?.skillPacks) ? PACKS.filter((p) => p === 'base' || card.skillPacks.includes(p)) : null;
  } catch { return null; }
}

// Kullanıcının istemediğini söylediği paketler (packs --remove): conform bunları önermez.
export function readSkippedPacks(root) {
  try {
    const card = JSON.parse(read(path.join(root, 'agent.config.json')));
    return Array.isArray(card?.skillPacksSkip) ? PACKS.filter((p) => card.skillPacksSkip.includes(p)) : [];
  } catch { return []; }
}

// Künyeye yazar; künyenin geri kalanı ve satır sonu korunur. skip verilirse skillPacksSkip de yazılır.
export function writeCardPacks(root, packs, skip = null) {
  const file = path.join(root, 'agent.config.json');
  if (!existsSync(file)) throw new Error(`künye yok: ${file}`);
  const raw = readFileSync(file, 'utf8');
  const card = JSON.parse(raw.replace(/^﻿/, ''));
  card.skillPacks = PACKS.filter((p) => p === 'base' || packs.includes(p));
  if (skip) {
    const list = PACKS.filter((p) => p !== 'base' && skip.includes(p) && !card.skillPacks.includes(p));
    if (list.length) card.skillPacksSkip = list; else delete card.skillPacksSkip;
  }
  const text = JSON.stringify(card, null, 2);
  writeFileSync(file, raw.includes('\r\n') ? text.replace(/\n/g, '\r\n') : text);
  return card.skillPacks;
}

// Kitte: paket → skill klasörleri (payload.lite.packs). Paket sırası korunur, tekrar eden skill bir kez.
export function packSkills(payload, packs) {
  const map = payload?.lite?.packs ?? {};
  const out = [];
  for (const p of packs ?? []) for (const s of map[p] ?? []) if (!out.includes(s)) out.push(s);
  return out;
}

// node kit.mjs packs — künyedeki seçimi gösterir ya da değiştirir. Dosyaları yükseltme yazar.
export function runPacksCli({ root, add = '', remove = '', set = '', asJson = false, log = console.log }) {
  if (!existsSync(path.join(root, 'agent.config.json'))) { console.error(`packs: künye yok (agent.config.json): ${root}`); return 2; }
  const detected = detectPacks(root, { stack: (() => { try { return JSON.parse(read(path.join(root, 'agent.config.json'))).stack ?? ''; } catch { return ''; } })() });
  const current = readCardPacks(root);
  const skipped = readSkippedPacks(root);
  let next = current ?? detected;
  let skip = skipped;
  try {
    if (set) next = parsePacks(set, detected);
    if (add) next = parsePacks([...next, ...String(add).split(',')].join(','), detected);
    if (remove) {
      const rm = parsePacks(remove, []).filter((p) => p !== 'base');
      next = next.filter((p) => !rm.includes(p));
      skip = [...new Set([...skip, ...rm])];
    }
  } catch (e) { console.error(`packs: ${e.message}`); return 2; }
  skip = PACKS.filter((p) => skip.includes(p) && !next.includes(p));
  const changed = Boolean(set || add || remove) && (JSON.stringify(next) !== JSON.stringify(current) || JSON.stringify(skip) !== JSON.stringify(skipped));
  if (changed) writeCardPacks(root, next, skip);
  const missing = detected.filter((p) => !next.includes(p) && !skip.includes(p));
  if (asJson) {
    process.stdout.write(JSON.stringify({ packs: next, detected, missing, skipped: skip, changed }, null, 2) + '\n');
    return 0;
  }
  log(`Paketler: ${next.join(', ')}${current ? '' : ' (künyede yok; algılanan)'}`);
  log(`Algılanan: ${detected.join(', ')}`);
  if (skip.length) log(`İstenmeyen: ${skip.join(', ')} (önerilmez)`);
  if (missing.length) log(`Eksik: ${missing.join(', ')} — eklemek için: kit.mjs packs --add ${missing.join(',')} · istemiyorsan: --remove`);
  if (changed) log('Künye güncellendi. Skill dosyalarını yazmak için: kit.mjs upgrade (aynı sürümde de çalışır).');
  return 0;
}
