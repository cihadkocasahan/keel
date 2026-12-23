// gizli.mjs — paylaşılan depoda (kit ya da künyede `paylasim: "public"`) dışarı sızmaması gereken içerik:
// aynı makinedeki diğer projelerin adları, gerçek e-posta, kullanıcı klasörü ve iç ağ adresi.
// Adlar depoya YAZILMAZ: kardeş klasörlerdeki künyeli ya da git'li projelerden okunur; ek ad ve istisna makine
// yapılandırmasındadır (keel/config.json → gizli: { adlar: [], haric: [] }). CI'da yalnız genel kalıplar çalışır.
// Sır (anahtar, parola) taraması verify kurallarının ve gitleaks'in işidir.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { configPath, isKitRoot } from './util.mjs';

const json = (p) => { try { return JSON.parse(readFileSync(p, 'utf8').replace(/^﻿/, '')); } catch { return null; } };
const git = (root, ...a) => { const r = spawnSync('git', ['-C', root, '-c', 'core.quotePath=false', ...a], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }); return r.status === 0 ? r.stdout : ''; };
const GENERIC = new Set(['mockups', 'temp', 'keel', 'app', 'web', 'api', 'test', 'demo']);
const BINARY = /\.(png|jpe?g|gif|ico|webp|pdf|zip|woff2?|ttf|lock)$/i;
// Türkçe harfleri tek harfe indirir; uzunluk değişmez, satır yeri korunur.
const fold = (s) => s.replace(/[ığüşöçİĞÜŞÖÇ]/g, (c) => 'igusocigusoc'['ığüşöçİĞÜŞÖÇ'.indexOf(c)]).toLowerCase();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const isShared = (root) => { const c = json(path.join(root, 'agent.config.json')); return c?.paylasim === 'public' || (c?.kind ? c.kind === 'kit' : isKitRoot(root)); }; // full projede de kit dosyaları vardır; künyenin türü belirler

export function privateNames(root, { env = process.env, config } = {}) {
  const g = (config ?? json(configPath({ env })) ?? {}).gizli ?? {};
  const haric = new Set((g.haric ?? []).map(fold));
  const names = new Set(g.adlar ?? []);
  // Çalışma ağacından çağrılınca ana deponun kardeşlerine bakılır.
  const common = git(root, 'rev-parse', '--path-format=absolute', '--git-common-dir').trim();
  const home = common && path.basename(common) === '.git' ? path.dirname(common) : root;
  try {
    for (const e of readdirSync(path.dirname(home), { withFileTypes: true })) {
      if (!e.isDirectory() || path.join(path.dirname(home), e.name) === path.normalize(home)) continue;
      const card = json(path.join(path.dirname(home), e.name, 'agent.config.json'));
      if (card ? card.kind !== 'kit' : existsSync(path.join(path.dirname(home), e.name, '.git'))) names.add(e.name);
    }
  } catch { /* üst klasör okunamıyor */ }
  return [...names].filter((n) => n.length >= 3 && !GENERIC.has(fold(n)) && !haric.has(fold(n)));
}

const SAFE_MAIL = /@(?:[^@\s]*\.)?(?:example\.(?:com|org|net|invalid)|ornek\.com|(?:[\w-]+\.)*(?:invalid|test|local|localhost|example)|users\.noreply\.github\.com|x\.com|b\.c)$|^(?:noreply|no-reply|git|copilot)@/i;
const SAFE_USER = /^(user|users|you|name|username|kullanici|kullanıcı|ornek|ad|public|default|runner|me|<.*|\$.*|%.*|\*|\.\.\.|…)$/i;

// Metindeki bulgular: [{ satir, tur, deger }]
export function scanText(text, names = []) {
  const out = [];
  const rx = names.length ? new RegExp(`(?<![\\w])(${names.map((n) => esc(fold(n))).sort((a, b) => b.length - a.length).join('|')})(?![\\w])`, 'g') : null;
  const lines = String(text).split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const add = (tur, deger) => out.push({ satir: i + 1, tur, deger });
    if (rx) for (const m of fold(l).matchAll(rx)) add('proje adı', l.slice(m.index, m.index + m[0].length));
    for (const m of l.matchAll(/[\w.+-]+@[A-Za-z][\w-]*(?:\.[\w-]+)*\.[A-Za-z]{2,}/g)) if (!SAFE_MAIL.test(m[0])) add('e-posta', m[0]);
    for (const m of l.matchAll(/(?:[A-Za-z]:[\\/]+Users|\/home|\/Users)[\\/]+([^\\/\s"'`)|,;:]+)/g)) if (!SAFE_USER.test(m[1])) add('kullanıcı klasörü', m[0]);
    for (const m of l.matchAll(/(?<![\d.])(?:192\.168|10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}(?![\d.])/g)) add('iç ağ adresi', m[0]);
  }
  return out;
}

const fmt = (file, f) => `${file}:${f.satir} ${f.tur}: ${f.deger}`;

// Bütün depo (izlenen + yok sayılmayan yeni dosyalar).
export function scanRepo(root, opts = {}) {
  if (!isShared(root)) return [];
  const names = privateNames(root, opts);
  const files = git(root, 'ls-files', '-co', '--exclude-standard', '--', '.').split('\n').filter((f) => f && !BINARY.test(f));
  return files.flatMap((f) => {
    const p = path.join(root, f);
    if (!existsSync(p)) return [];
    const hit = scanText(f, names).map((x) => `${f} (dosya adı) ${x.tur}: ${x.deger}`);
    try { return [...hit, ...scanText(readFileSync(p, 'utf8'), names).map((x) => fmt(f, x))]; } catch { return hit; }
  });
}

// Commit'e giren satırlar (pre-commit hook'u).
export function scanStaged(root, opts = {}) {
  if (!isShared(root)) return [];
  const names = privateNames(root, opts);
  const out = [];
  let file = '', no = 0;
  for (const l of git(root, 'diff', '--cached', '--no-color', '--no-ext-diff', '-U0', '--diff-filter=ACMR').split('\n')) {
    if (l.startsWith('+++ ')) { file = l.slice(6).trim(); continue; }
    const h = /^@@ -\S+ \+(\d+)/.exec(l);
    if (h) { no = Number(h[1]) - 1; continue; }
    if (l.startsWith('+')) { no++; for (const f of scanText(l.slice(1), names)) out.push(fmt(file, { ...f, satir: no })); }
  }
  return out;
}

// Geçmiş: bütün dallardaki dosya içerikleri ve commit mesajları. Aynı değer bir kez sayılır.
export function scanHistory(root, opts = {}) {
  const names = privateNames(root, opts);
  const seen = new Map();
  const note = (where, f) => { const k = `${f.tur}: ${f.deger}`; if (!seen.has(k)) seen.set(k, new Set()); seen.get(k).add(where); };
  let sha = '', file = '';
  for (const l of git(root, 'log', '--all', '-p', '-U0', '--no-color', '--no-ext-diff', '--format=%x1e%h%n%B').split('\n')) {
    if (l.startsWith('\x1e')) { sha = l.slice(1); file = 'commit mesajı'; continue; }
    if (l.startsWith('+++ ')) { file = l.slice(6).trim(); continue; }
    if (file === 'commit mesajı' ? !/^(diff --git|index |--- )/.test(l) : l.startsWith('+')) for (const f of scanText(l, names)) note(`${sha} ${file}`, f);
  }
  return [...seen].map(([k, v]) => ({ bulgu: k, yer: [...v] }));
}

export function runGizliCli({ root, _ = [], json: asJson = false, log = console.log }) {
  if (!isShared(root)) { log('gizli: bu depo paylaşılan olarak işaretli değil (künyede paylasim: "public")'); return 0; }
  if (String(_[0] ?? '') === 'gecmis') {
    const h = scanHistory(root);
    if (asJson) log(JSON.stringify(h, null, 2));
    else for (const x of h) log(`  ${x.bulgu} — ${x.yer.length} yerde (${x.yer.slice(0, 2).join('; ')})`);
    log(`gizli gecmis: ${h.length ? `${h.length} değer` : 'TEMİZ'}`);
    return h.length ? 2 : 0;
  }
  const p = scanRepo(root);
  for (const x of p) log(`  ${x}`);
  log(p.length ? `gizli: ${p.length} bulgu` : 'gizli: TEMİZ');
  return p.length ? 2 : 0;
}
