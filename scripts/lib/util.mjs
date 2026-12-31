// util.mjs — Node araçlarının paylaştığı küçük yardımcılar (projeye de taşınır).
import { createHash, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Git commit tarihi saniyeye yuvarlıdır, kayıtlı an milisaniyelidir: aynı saniyede atılan commit önce sayılmaz.
export const beforeSince = (at, since) => Date.parse(at) < Math.floor(Date.parse(since) / 1000) * 1000;
export const readText = (p) => readFileSync(p, 'utf8').replace(/^﻿/, '');
const pad = (n, w = 2) => String(n).padStart(w, '0');
// Yerel saat: PowerShell (Get-Date).ToString('yyyy-MM-dd') ve ToString('s') ile aynı biçim.
export const today = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const isoLocal = (d = new Date()) => `${today(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
export const stamp = (d = new Date()) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;

// Eski _lib.ps1 → ConvertTo-Slug ile aynı kural.
export function slugify(text) {
  const map = { 'ı': 'i', 'İ': 'i', 'ş': 's', 'Ş': 's', 'ğ': 'g', 'Ğ': 'g', 'ü': 'u', 'Ü': 'u', 'ö': 'o', 'Ö': 'o', 'ç': 'c', 'Ç': 'c' };
  const t = String(text).replace(/[ıİşŞğĞüÜöÖçÇ]/g, (c) => map[c]);
  // .NET ToCharArray UTF-16 birimi gezer: BMP dışı karakter iki tire üretir, sonra tek tireye iner.
  let out = '';
  for (const ch of t.split('')) out += /[A-Za-z0-9]/.test(ch) ? ch.toLowerCase() : '-';
  return out.replace(/-{2,}/g, '-').replace(/^-+|-+$/g, '').toLowerCase();
}

// Dosyayı yarım bırakmadan yazar (önce geçici dosya, sonra yer değiştirme; rename mevcut dosyayı değiştirir).
export function writeAtomic(file, text) {
  const temp = `${file}.${randomUUID().replace(/-/g, '')}.tmp`;
  try { writeFileSync(temp, text); renameSync(temp, file); }
  finally { rmSync(temp, { force: true }); }
}

export const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

// Proje başına makine çapında kilit (oturum kaydı ve checkpoint aynı anda yazmasın).
// PowerShell'deki adlandırılmış Mutex'in karşılığı: geçici klasörde tek bir dizin.
// Aynı süreç içinde iç içe çağrı kilidi yeniden almaz (araçlar eşzamanlıdır; iç içe çağrı güvenlidir).
const heldLocks = new Set();
export function withProjectLock(root, fn, { timeoutMs = 30000, staleMs = 120000 } = {}) {
  let key = path.resolve(root);
  if (path.sep === '\\') key = key.toUpperCase();
  if (heldLocks.has(key)) return fn();
  const dir = path.join(os.tmpdir(), 'agent-keel-' + createHash('sha256').update(key).digest('hex').slice(0, 32) + '.lock');
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try { mkdirSync(dir); break; }
    catch (e) {
      if (e.code !== 'EEXIST') throw e;
      try { if (Date.now() - statSync(dir).mtimeMs > staleMs) { rmSync(dir, { recursive: true, force: true }); continue; } } catch { continue; }
      if (Date.now() > deadline) throw new Error('Oturum kaydı meşgul. İşlemi yeniden deneyin.');
      sleep(50);
    }
  }
  heldLocks.add(key);
  try { return fn(); } finally { heldLocks.delete(key); rmSync(dir, { recursive: true, force: true }); }
}


// Keel araçlarının yeri: üretilen projede .agents/bin (ADR 0016), keel deposunda ve eski düzendeki projede scripts.
export const BIN_DIRS = ['.agents/bin', 'scripts'];
export function toolRel(root, name) {
  for (const dir of BIN_DIRS) if (existsSync(path.join(root, dir, name))) return `${dir}/${name}`;
  return null;
}
export const hasTool = (root, ...names) => names.some((n) => toolRel(root, n) !== null);
// Komut örneklerinde gösterilecek klasör: projede .agents/bin varsa o, yoksa scripts.
export const binRel = (root) => (existsSync(path.join(root, '.agents/bin/keel.mjs')) ? '.agents/bin' : 'scripts');
// keel.mjs'in bulunduğu klasörden kök: <kök>/.agents/bin veya <kök>/scripts.
// Projeyi yükseltecek Keel’i bulur (ADR 0016, 0021): aşağıdaki findKeel.
// Keel = scripts/keel.mjs ve payload/payload.json taşıyan klasör; bulunamazsa null.
export const isKeelRoot = (dir) => Boolean(dir) && existsSync(path.join(dir, 'scripts/keel.mjs')) && existsSync(path.join(dir, 'payload/payload.json'));

// Künye kartı: eski ad alanları (kitVersion, sourceKit) eşlemesi kaldırıldı; kart sığ kopyayla geçer.
export function normalizeCard(c) {
  return c && typeof c === 'object' ? { ...c } : c;
}
// Keel’in adı Keel (ADR 0032).
export const KEEL_NAME = 'keel';
// Kurulum yalnız KEEL_HOME yazar ve okur.
export const KEEL_ENV_VARS = ['KEEL_HOME'];
export const KEEL_ENV_WRITE = ['KEEL_HOME'];
export const KEEL_ENV_CLEAR = ['KEEL_KIT_DIR', 'AGENT_KIT_DIR', ...KEEL_ENV_WRITE];

// Makine kurulumunun yapılandırması (ADR 0021, keel.mjs install): keelDir burada kayıtlıdır.
function configIn(name, { env, home, platform }) {
  if (platform === 'win32') return path.join(env.APPDATA || path.join(home, 'AppData/Roaming'), name, 'config.json');
  return path.join(env.XDG_CONFIG_HOME || path.join(home, '.config'), name, 'config.json');
}
export function configPath({ env = process.env, home = env.USERPROFILE || env.HOME || os.homedir(), platform = process.platform } = {}) {
  const override = env.KEEL_CONFIG;
  if (override) return path.resolve(override);
  return configIn(KEEL_NAME, { env, home, platform });
}
export function readConfig(opts = {}) {
  try { return JSON.parse(readFileSync(configPath(opts), 'utf8').replace(/^\uFEFF/, '')); } catch { return null; }
}

// Keel klasörü sırası: künyedeki sourceKeel, sourceKeels (diğer makinelerin yolları), KEEL_HOME, makine kurulumunun yapılandırması, ~/.keel.
export function findKeel(root, env = process.env) {
  let card = {};
  try { card = normalizeCard(JSON.parse(readText(path.join(root, 'agent.config.json')))) ?? {}; } catch { /* künyesiz */ }
  const home = env.USERPROFILE || env.HOME;
  const cfg = readConfig({ env, ...(home ? { home } : {}) });
  const known = Array.isArray(card.sourceKeels) ? card.sourceKeels : [];
  for (const c of [card.sourceKeel, ...known, env.KEEL_HOME, cfg?.keelDir, ...(home ? [path.join(home, `.${KEEL_NAME}`)] : [])]) {
    const d = String(c ?? '').trim();
    if (d && !d.startsWith('$') && isKeelRoot(path.resolve(d))) return path.resolve(d);
  }
  return null;
}
export function keelVersionAt(dir) {
  try { return readText(path.join(dir, '.agents/VERSION')).trim(); } catch { return ''; }
}
// a, b'den yeni mi (SemVer çekirdeği; ön sürüm eki yok sayılır).
export function versionNewer(a, b) {
  const n = (v) => String(v || '0').split('-')[0].split('.').map((x) => Number.parseInt(x, 10) || 0);
  const [x, y] = [n(a), n(b)];
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}

export const rootFromBin = (binDir) => (path.basename(binDir) === 'bin' && path.basename(path.dirname(binDir)) === '.agents'
  ? path.resolve(binDir, '..', '..') : path.resolve(binDir, '..'));

// Git hook'ları çalıştırılabilir olmalı, yoksa git onları sessizce atlar. İki yerde: dosya sistemi izni (Linux/macOS)
// ve git dizinindeki kip (Windows'ta core.fileMode=false iken `git add` 100644 yazar; o depo Linux/macOS'ta
// klonlanınca hook yine atlanır). Dizinde 100644 duran hook +x yapılır (sahnelenir). Düzeltilen (dryRun: düzeltilecek)
// yolları döner.
export function makeHooksExecutable(root, { dryRun = false } = {}) {
  const dir = path.join(root, '.githooks');
  if (!existsSync(dir)) return [];
  const fixed = [];
  // Öbür hook'lar izleniyorsa yeni gelen de izinle sahnelenir; Windows'ta düz `git add` onu izinsiz yazardı.
  // Yalnız Keel’in hook'ları: klasördeki öbür dosyalar projenindir.
  const KEEL_HOOKS = ['pre-commit', 'commit-msg', 'pre-push'];
  const modes = new Map((spawnSync('git', ['-C', root, 'ls-files', '-s', '-z', '--', '.githooks'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).stdout ?? '')
    .split('\0').filter(Boolean).map((l) => [l.slice(l.indexOf('\t') + 1), l.slice(0, 6)]));
  const anyTracked = modes.size > 0;
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (!statSync(p).isFile() || name.endsWith('.sample')) continue;
    const rel = `.githooks/${name}`;
    let need = false;
    if (process.platform !== 'win32' && (statSync(p).mode & 0o111) !== 0o111) {
      need = true;
      if (!dryRun) try { chmodSync(p, 0o755); } catch { /* izin verilemedi */ }
    }
    const mode = modes.get(rel);
    if (mode === '100644') {
      need = true;
      if (!dryRun) spawnSync('git', ['-C', root, 'update-index', '--chmod=+x', '--', rel]);
    }
    else if (anyTracked && KEEL_HOOKS.includes(name) && mode === undefined && process.platform === 'win32'
      && spawnSync('git', ['-C', root, 'check-ignore', '-q', '--', rel]).status !== 0) {
      need = true;
      if (!dryRun) spawnSync('git', ['-C', root, 'add', '--chmod=+x', '--', rel]);
    }
    if (need) fixed.push(rel);
  }
  return fixed;
}

// Oturum kaydı olmayan commit'lerde ajan adayı: generic env'ler (AI_AGENT, AGENT_NAME, AGENT,
// AI_CODING_AGENT) ham değeriyle okunur — değer bilinen öneke indirgenir, öneksizse olduğu gibi yazılır
// (ajan herşey olabilir; bilinenler listesi kapatıcı değildir). Sonra platform işaret env'leri.
// Hiçbiri yoksa '' (Agent trailer'ı yazılmaz).
const AGENT_PREFIX = /^(devin|claude|codex|kiro|gemini|copilot|cursor|windsurf|antigravity|qoder|trae|codebuddy|autoclaw|opencode|aider|cline|cody|junie|amp)(?![a-z])/i;
const AGENT_ENV_VALUE = ['AI_AGENT', 'AGENT_NAME', 'AGENT', 'AI_CODING_AGENT'];
const AGENT_ENV_MARK = [
  ['CLAUDECODE', 'claude-code'], ['CURSOR_TRACE_ID', 'cursor'], ['CURSOR_AGENT', 'cursor'],
  ['WINDSURF_CSRF_TOKEN', 'windsurf'], ['GEMINI_CLI', 'gemini'], ['CODEX_CI', 'codex'],
  ['CODEX_THREAD_ID', 'codex'], ['COPILOT_AGENT', 'copilot'], ['AIDER', 'aider'],
  ['OPENCODE', 'opencode'], ['KIRO_AGENT', 'kiro'], ['ANTIGRAVITY_AGENT', 'antigravity'],
];
const agentName = (raw) => {
  const m = String(raw).trim().match(AGENT_PREFIX);
  if (m) return m[1].toLowerCase() === 'claude' ? 'claude-code' : m[1].toLowerCase();
  return String(raw).trim();
};
export function detectAgent(env = process.env) {
  for (const k of AGENT_ENV_VALUE) {
    const raw = String(env[k] ?? '').trim();
    if (raw) return agentName(raw);
  }
  for (const [k, name] of AGENT_ENV_MARK) {
    const v = String(env[k] ?? '').trim();
    if (v && v !== '0' && v.toLowerCase() !== 'false') return name;
  }
  return '';
}

// SKILL.md açıklaması: tek satır, tırnaklı ya da katlanmış (`>`, `|`) YAML. Yoksa ''.
export function skillDescription(text) {
  const head = /^---\n([\s\S]*?)\n---/.exec(String(text).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n'))?.[1] ?? '';
  const m = /^description:[ \t]*(.*)((?:\n(?:[ \t]+.*|(?=\n)))*)/m.exec(head);
  if (!m) return '';
  const first = /^[>|][+-]?\d*$/.test(m[1].trim()) ? '' : m[1].trim();
  return [first, ...m[2].split('\n').map((l) => l.trim())].filter(Boolean).join(' ').replace(/^(["'])([\s\S]*)\1$/, '$2');
}

// Windows'ta ajan host'ları hook komutlarını görünür konsolla spawn eder; node/cmd.exe
// konsol uygulaması olduğu için her hook ateşlemesinde bir cmd penceresi belirir.
// İki penceresiz sarmalayıcı var: wscript.exe + keel-hidden.js (JScript; WSH her
// Windows'ta bulunur, Python gerekmez — birincil) ve pythonw.exe + keel-hidden.py
// (yedek). İkisi de stdin/stdout'u iletir; ikisi de yoksa hook'lar node'a/`keel`e düşer.
let pythonwCache, wscriptCache;
export function pythonwAvailable(env = process.env) {
  if (pythonwCache === undefined) {
    pythonwCache = process.platform === 'win32'
      && spawnSync('where.exe', ['pythonw'], { encoding: 'utf8', windowsHide: true }).status === 0;
  }
  return pythonwCache;
}
export function wscriptAvailable(env = process.env) {
  if (wscriptCache === undefined) {
    wscriptCache = process.platform === 'win32'
      // Windows'un kendi dosyasıdır: önce yerine bakılır, bulunmazsa PATH'te aranır (süreç açmak pahalı).
      && (existsSync(path.join(env.SystemRoot || env.windir || 'C:\\Windows', 'System32', 'wscript.exe')) || spawnSync('where.exe', ['wscript'], { encoding: 'utf8', windowsHide: true }).status === 0);
  }
  return wscriptCache;
}

// Verilen adlardan (dal, etiket, HEAD, MERGE_HEAD…) çözülenlerin kümesi. Her ad için ayrı git süreci açmaz (Q-125);
// bütün ref saklama biçimlerinde çalışır.
export function existingRefs(root, names) {
  const r = spawnSync('git', ['-C', root, 'cat-file', '--batch-check=%(objecttype)'], { input: names.join('\n') + '\n', encoding: 'utf8', windowsHide: true });
  const got = (r.stdout ?? '').split(/\r?\n/);
  return new Set(r.status === 0 ? names.filter((n, i) => /^(commit|tag|tree|blob)$/.test(got[i] ?? '')) : []);
}
