// gizli.mjs — paylaşılan depoda (keel ya da künyede `paylasim: "public"`) dışarı sızmaması gereken içerik:
// aynı makinedeki diğer projelerin adları, gerçek e-posta, kullanıcı klasörü ve iç ağ adresi.
// Adlar depoya YAZILMAZ: kardeş klasörlerdeki (ve proje olmayan kapsayıcıların bir seviye altındaki) künyeli ya da git'li projelerden okunur; ek ad ve istisna makine
// yapılandırmasındadır (keel/config.json → gizli: { adlar: [], haric: [] }). CI'da yalnız genel kalıplar çalışır.
// Ayrıca bilinen anahtar biçimleri (R7): bu tarama paylaşıma bakmaz, her projede commit'e giren satırlarda çalışır.
// Yalnız biçimi belli anahtarları tanır; düz parola ve bağlantı dizesi için gitleaks gerekir.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { configPath, isKeelRoot } from './util.mjs';
import { normalizeCard } from './card.mjs';
import { canonWord } from './aliases.mjs';
import { cardFor } from './harness.mjs';

const json = (p) => { try { return JSON.parse(readFileSync(p, 'utf8').replace(/^﻿/, '')); } catch { return null; } };
const git = (root, ...a) => { const r = spawnSync('git', ['-C', root, '-c', 'core.quotePath=false', ...a], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }); return r.status === 0 ? r.stdout : ''; };
const GENERIC = new Set(['mockups', 'temp', 'keel', 'app', 'web', 'api', 'test', 'demo']);
const BINARY = /\.(png|jpe?g|gif|ico|webp|pdf|zip|woff2?|ttf|lock)$/i;
// Türkçe harfleri tek harfe indirir; uzunluk değişmez, satır yeri korunur.
const fold = (s) => s.replace(/[ığüşöçİĞÜŞÖÇ]/g, (c) => 'igusocigusoc'['ığüşöçİĞÜŞÖÇ'.indexOf(c)]).toLowerCase();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const isShared = (root) => { const c = cardFor(root); return c?.paylasim === 'public' || (c?.kind ? c.kind === 'keel' : isKeelRoot(root)); }; // full projede de keel dosyaları vardır; künyenin türü belirler

export function privateNames(root, { env = process.env, config } = {}) {
  const g = (config ?? json(configPath({ env })) ?? {}).gizli ?? {};
  const haric = new Set((g.haric ?? []).map(fold));
  const names = new Set(g.adlar ?? []);
  // Çalışma ağacından çağrılınca ana deponun kardeşlerine bakılır.
  const common = git(root, 'rev-parse', '--path-format=absolute', '--git-common-dir').trim();
  const home = common && path.basename(common) === '.git' ? path.dirname(common) : root;
  const projeMi = (d) => {
    const card = json(path.join(d, 'agent.config.json'));
    return card ? normalizeCard(card).kind !== 'keel' : existsSync(path.join(d, '.git'));
  };
  try {
    for (const e of readdirSync(path.dirname(home), { withFileTypes: true })) {
      if (!e.isDirectory() || e.name === 'node_modules' || e.name.startsWith('.') || path.join(path.dirname(home), e.name) === path.normalize(home)) continue;
      const dir = path.join(path.dirname(home), e.name);
      if (projeMi(dir)) { names.add(e.name); continue; }
      // Proje olmayan kapsayıcı klasörün bir seviye altına bak: iç içe projeler (ör. worktrees, araştırma depoları).
      try {
        for (const c of readdirSync(dir, { withFileTypes: true })) {
          if (c.isDirectory() && !c.isSymbolicLink() && c.name !== 'node_modules' && !c.name.startsWith('.') && projeMi(path.join(dir, c.name))) names.add(c.name);
        }
      } catch { /* alt klasör okunamıyor */ }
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

// ── Sır ──
// Önünde harf ya da rakam olan metin anahtar değildir; "\n" kaçışı ve %20 gibi kodlar bitişik yazılmış sayılır.
const EDGE = String.raw`(?:(?<![A-Za-z0-9])|(?<=\\[nrt])|(?<=%[0-9A-Fa-f]{2})|(?<=\\u[0-9A-Fa-f]{4}))`;
export const TOKEN_PATTERN = new RegExp(EDGE + '(?:' + [
  String.raw`sk-[A-Za-z0-9_-]{16,}`, // OpenAI, Anthropic ve uyumlu servisler
  String.raw`gh[pousr]_[A-Za-z0-9]{20,}`, String.raw`ghs_[\w-]{0,40}eyJ[\w.-]{20,}`, String.raw`github_pat_\w{20,}`,
  String.raw`(?:AKIA|ASIA)[0-9A-Z]{16}(?![0-9A-Za-z])`,
  String.raw`AIza[\w-]{30,}`, String.raw`GOCSPX-[\w-]{20,}`, String.raw`ya29\.[\w-]{20,}`, String.raw`AQ\.Ab[\w-]{30,}`,
  String.raw`gl(?:pat|dt|rt|cbt|ptt|ft|oas|soat|agent|imt)-[\w.-]{16,}`,
  String.raw`npm_[A-Za-z0-9]{30,}`,
  String.raw`xox[a-z](?:\.xox[a-z])?-[\w-]{10,}`, String.raw`xapp-\d-[\w-]{10,}`, String.raw`hooks\.slack\.com/(?:services|workflows|triggers)/T\w{6,}/[\w/]{16,}`,
  String.raw`[rs]k_(?:org_)?(?:live|test)_[A-Za-z0-9]{16,}`, String.raw`whsec_[A-Za-z0-9+/=]{20,}`,
  String.raw`eyJ[\w-]{20,4000}\.[\w-]+(?:\.[\w-]+)?`, // JWT; üst sınır tekrarlı satırda süreyi doğrusal tutar
  String.raw`SUA[A-Z0-9]{40,}`, String.raw`S[UAONCX][A-Z2-7]{56}(?![A-Z0-9])`, // NATS seed
].join('|') + ')', 'g');
const KEY_HEADER = /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?-----/g;
// Örnek değer (xxxx, AWS'nin EXAMPLE anahtarı), sk- ile başlayan CSS sınıfı ve "xoxb-your-token" sır değildir.
const WORD = /^(?:[A-Za-z][a-z]*(?:[A-Z][a-z]+)*\d*[a-z]?|[A-Z]+|\d+|)$/;
function looksReal(v) {
  if (/^A[KS]IA/.test(v) && v.endsWith('EXAMPLE')) return false;
  if (new Set(v.replace(/^[A-Za-z]+[-_.]?/, (p) => (/[-_.]$/.test(p) ? '' : p.slice(4)))).size < 8) return false;
  if (/your|goes.?here|placeholder/i.test(v)) return false;
  if (v.startsWith('sk-')) return /^sk-(?:ant|proj|admin|svcacct|or)-/.test(v) ? /\d/.test(v) : /(?=[A-Za-z]*\d)[A-Za-z0-9]{20}/.test(v) || (/\d/.test(v) && /[A-Z]/.test(v) && !v.slice(3).split(/[-_]/).every((w) => WORD.test(w)));
  if (v.startsWith('xox')) return /[A-Za-z0-9]{16}/.test(v);
  return /[\dA-Z]/.test(v.slice(5));
}

// Döner: gizlenmiş değerler. Satırda `gitleaks:allow` varsa atlanır (gitleaks ile aynı işaret).
export function findSecrets(line) {
  const s = String(line);
  if (s.includes('gitleaks:allow')) return [];
  return [...[...s.matchAll(TOKEN_PATTERN)].map((m) => m[0]).filter(looksReal).map((v) => `${v.slice(0, 4)}… (${v.length} karakter)`),
    ...[...s.matchAll(KEY_HEADER)].map(() => 'özel anahtar (PRIVATE KEY)')];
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

// git farkında eklenen satırlar: fn({ file, no, text, sha }) döndürdüğü bulgular toplanır. Git okunamazsa boş liste "temiz" demek olurdu: durur.
// all: git'in ikili saydığı (UTF-16, -diff özniteliği) ve yeniden adlandırılan dosyanın içeriği de okunur.
function addedLines(root, cmd, all, fn, onBinary = () => {}) {
  const r = spawnSync('git', ['-C', root, '-c', 'core.quotePath=false', '-c', 'diff.relative=false', '-c', 'log.showRoot=true', ...cmd, '--no-color', '--no-ext-diff', '--no-textconv',
    '--src-prefix=a/', '--dst-prefix=b/', '-U0', ...(all ? ['--text', '--no-renames', '--diff-filter=ACMRT'] : ['--diff-filter=ACMR'])], { maxBuffer: 1024 ** 3, env: { ...process.env, GIT_NO_REPLACE_OBJECTS: '1' } });
  if (r.error || r.status !== 0) {
    const big = r.error?.code === 'ENOBUFS';
    const why = big ? 'fark 1 GB sınırını aşıyor; commit\'i böl' : String(r.stderr ?? r.error?.message ?? '').trim().split('\n')[0];
    throw Object.assign(new Error(`commit içeriği taranamadı: ${why || `git ${cmd[0]} başarısız`}`), { big });
  }
  const out = [];
  let sha = '', file = '', no = 0, header = true, cols = 1;
  for (let at = 0; at < r.stdout.length;) {
    let end = r.stdout.indexOf(10, at);
    if (end < 0) end = r.stdout.length;
    const c = r.stdout[at];
    // Tek ebeveynde silinen ve bağlam satırları metne çevrilmez. Birleştirmede (@@@) her ebeveyn için bir sütun vardır.
    if (header || cols > 1 || c === 43 || c === 64 || c === 100 || c === 30) {
      const l = r.stdout.toString('utf8', at, end);
      const h = /^(@@+) -.*? \+(\d+)(?:,\d+)? @@/.exec(l);
      if (c === 30) { sha = l.slice(1).trim(); header = true; }
      else if (l.startsWith('diff --')) header = true;
      else if (header && l.startsWith('Binary files ')) onBinary(sha);
      // "++ " ile başlayan içerik satırı da "+++ " görünür: dosya adı yalnız başlıkta aranır.
      else if (header && l.startsWith('+++ ')) file = l.slice(6).trim();
      else if (h) { header = false; cols = h[1].length - 1; no = Number(h[2]) - 1; }
      else if (!header && !l.slice(0, cols).includes('-') && c !== 92) {
        no++;
        // Birleştirmede yalnız hiçbir ebeveynde olmayan satır yenidir; öbürleri kendi commit'inde okunur.
        if (l.slice(0, cols) === '+'.repeat(cols)) for (const f of fn({ file, no, sha, text: l.slice(cols).replaceAll('\0', '') })) out.push(f);
      }
    }
    at = end + 1;
  }
  return out;
}
const STAGED = ['diff', '--cached'];

export function scanStaged(root, opts = {}) {
  if (!isShared(root)) return [];
  const names = privateNames(root, opts);
  return addedLines(root, STAGED, false, (x) => scanText(x.text, names).map((f) => fmt(x.file, { ...f, satir: x.no })));
}

// Sır her projede aranır; örnek dosyalar (.env.example) hook'taki gibi dışarıda kalır.
const secretsIn = (x) => (x.file.endsWith('.example') ? [] : findSecrets(x.text).map((v) => `${x.sha ? `${x.sha} ` : ''}${x.file}:${x.no} ${v}`));
export const stagedSecrets = (root) => addedLines(root, STAGED, true, secretsIn);

// Birleşik fark (--cc) ikili sayılan dosyayı --text ile bile göstermez: her ebeveyne göre ayrı okunur.
// Yalnız bütün ebeveynlerde yeni olan satır birleştirmenindir; öbürü kendi commit'inde okunur.
function mergeSecrets(root, sha) {
  const parents = git(root, 'rev-list', '--parents', '-n', '1', sha).trim().split(' ').slice(1);
  if (!parents.length) throw new Error(`commit içeriği taranamadı: ${sha} ebeveynleri okunamadı`);
  const sets = parents.map((p) => new Set(addedLines(root, ['diff', p, sha], true, secretsIn)));
  return [...sets[0]].filter((x) => sets.every((s) => s.has(x))).map((x) => `${sha} ${x}`);
}

// Commit'lerin kendi farkları; sonradan silinen anahtar da geçmişte kalır. Komut satırı ve bellek için parça parça okunur.
export function commitSecrets(root, shas) {
  if (!shas.length) return [];
  if (shas.length > 200) return [...commitSecrets(root, shas.slice(0, 200)), ...commitSecrets(root, shas.slice(200))];
  try {
    const binary = new Set();
    const out = addedLines(root, ['show', ...shas, '--cc', '--format=%x1e%h'], true, secretsIn, (sha) => binary.add(sha));
    return [...out, ...[...binary].flatMap((sha) => mergeSecrets(root, sha))];
  }
  catch (e) {
    if (!e.big || shas.length === 1) throw e;
    const half = shas.length >> 1;
    return [...commitSecrets(root, shas.slice(0, half)), ...commitSecrets(root, shas.slice(half))];
  }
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
  // Yanlış yazılan sözcük yalnız ağacı tarayıp "temiz" dememeli.
  if (_.length && canonWord('step', 'secrets', _[0]) !== 'history') { log(`step secrets: bilinmeyen sözcük: ${_[0]} (secrets | secrets history) — taranmadı`); return 2; }
  if (!isShared(root)) { log('gizli: bu depo paylaşılan olarak işaretli değil (künyede paylasim: "public")'); return 0; }
  if (_.length) {
    const h = scanHistory(root);
    if (asJson) log(JSON.stringify(h, null, 2));
    else for (const x of h) log(`  ${x.bulgu} — ${x.yer.length} yerde (${x.yer.slice(0, 2).join('; ')})`);
    log(`step secrets history: ${h.length ? `${h.length} değer` : 'TEMİZ'}`);
    return h.length ? 2 : 0;
  }
  const p = scanRepo(root);
  for (const x of p) log(`  ${x}`);
  log(p.length ? `gizli: ${p.length} bulgu` : 'gizli: TEMİZ');
  return p.length ? 2 : 0;
}
