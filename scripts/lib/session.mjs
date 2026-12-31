// session.mjs — paralel ve sıralı ajan oturumlarının kaydı, kapsam kilidi ve devir (ADR 0015, ADR 0025).
//
//   node scripts/keel.mjs session start --agent <ad> (--scope "a/,b.rs" | --scope-from <dosya> | --from-handoff <kimlik>)
//                                      [--stage plan|build|verify|review|release] [--force] [--isolate | --no-isolate]
//   node scripts/keel.mjs session heartbeat --id <kimlik> [--stage ...] [--scope <eklenecek yollar>]   (resume: bayat oturumu sürdürme takma adı)
//   node scripts/keel.mjs session end --id <kimlik> [--merge [--skip-gates]] [--summary ".."] [--next ".."] [--to-agent <ad>] --verification "<komut ve sonuç>" [--allow-unverified "<neden>"]
//   node scripts/keel.mjs session release --id <kimlik> [--reason ".."] [--to <yeni-oturum>]
//   node scripts/keel.mjs session send|ask --id <kimlik|ajan> --to <kimlik|ajan|agent:<ad>|*> [--wait <sn>] "<metin>"
//   node scripts/keel.mjs session inbox --id <kimlik|ajan> [--all] [--ack <m-id>] | reply --to-msg <m-id> "<cevap>"
//   node scripts/keel.mjs session list [--stale-hours 4] | show --id <kimlik> | redact
//   node scripts/keel.mjs session merge (--id <kimlik> | --all) [--skip-gates]      (uzak dal modu)
//   node scripts/keel.mjs session remote on [--remote origin] | off | status
//
// Kayıt: .agents/sessions.json (aktif ve son oturumlar), .agents/logs/sessions.jsonl (kapanan her oturum).
// Paralel oturum (başka aktif oturum varken ya da --isolate) kendi git worktree'sinde ve kısa ömürlü dalında
// çalışır; `end --merge` dalı stratejinin iş dalına birleştirir (worktree.mjs). Kayıt hep ana çalışma ağacındadır.
// Oturum kimliği okunabilir kod adıdır: `<sıfat>-<isim>-<4hex>`; GUID yerine
// konuşulabilir/deftere yazılabilir ad. Çakışma durumunda yeniden çekilir, sonra sayaç eklenir.
const KOD_ADJ = 'amber astral balmy brisk calm cedar crisp delta eager ember factual gentle golden hale ivory jade jovial keen lucid maple mellow noble onyx opal prime quartz quick rapid royal sable solar stern tidal timber urbane vivid warm western yarrow zealous'.split(' ');
const KOD_NOUN = 'anchor badger beacon birch comet cove cypress delta ember falcon fern fjord garnet harbor heron holly indigo iris juniper kestrel lagoon larch laurel lotus lumen maple meadow mist nova nimbus oak orchid otter pebble pine plume prairie quartz raven reed ridge river robin sable sage sorrel spruce summit terra thistle timber triton tulip urchin velvet vine vista willow wren yarrow'.split(' ');
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export function codeNameId(sessions = []) {
  const taken = new Set(sessions.map((s) => s.id));
  for (let i = 0; i < 30; i++) {
    const id = `${pick(KOD_ADJ)}-${pick(KOD_NOUN)}-${randomUUID().replace(/-/g, '').slice(0, 4)}`;
    if (!taken.has(id)) return id;
  }
  let n = 2;
  while (taken.has(`oturum-${n}`)) n++;
  return `oturum-${n}`;
}

// Uzak dal modunda (ADR 0026, session-remote.mjs) kayıt uzaktaki refs/keel/sessions başvurusunda paylaşılır,
// her oturum izole açılır, `end --merge` dalı uzağa teslim eder, `session merge` iş dalının olduğu klonda birleştirir.
// scripts/session.ps1 aynı komutları bu modüle devreden ince sarmalayıcıdır.
import { loadLedger, openEntries, unrecordedWork } from './instruction.mjs';
import { closeProblems } from './step.mjs';
import { identity, situation } from './identity.mjs';
import { sdlcSettings } from './sdlc.mjs';
import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readStrategy, STRATEGIES, DEFAULT_STRATEGY } from './branch.mjs';
import { hasTool, isoLocal, readText, sleep, toolRel, withProjectLock, writeAtomic } from './util.mjs';
import {
  addWorktree, branchSlug, coordRoot, currentBranch, dirtyFiles, gitIn, hasHead, hasLocalBranch, isAncestor,
  mergeInto, removeWorktree, repoInfo, samePath, worktreeOf, worktreeTop,
} from './worktree.mjs';
import {
  assertSessionBranch, cloneId, deleteRemoteBranch, fetchBranch, fetchRegistry, freshestBase, pushBranch, pushRegistry,
  readRemoteSetting, REGISTRY_REF, remoteOf,
} from './session-remote.mjs';
import {
  appendMail, mailTo, normalizeMail, pendingAsks, readMail, unreadMail, waitForAnswer, writeMail,
} from './mail.mjs';
import { cardFileFor, stateRootFor } from './harness.mjs';

export const STAGES = ['plan', 'build', 'verify', 'review', 'release'];
const ACTIONS = ['start', 'heartbeat', 'resume', 'end', 'release', 'list', 'show', 'redact', 'merge', 'remote', 'send', 'inbox', 'reply', 'ask'];
const fail = (message, exitCode = 1) => Object.assign(new Error(message), { exitCode });

// ── Gizli bilgi temizliği: özet, sıradaki adım ve doğrulama metninde parola / anahtar kalmaz ──
// .NET \b Unicode harflerini tanır; JS \b tanımaz, bu yüzden sınır elle yazılır.
const B = '(?<![\\p{L}\\p{N}_])';
const VALUE = '(?<value>\\\\"(?:(?!\\\\").)+\\\\"|"[^"\\r\\n]+"|\'[^\'\\r\\n]+\'|[^\\s,;()]+)';
const FLAG = '--[a-z0-9-]{0,30}(?:password|passwd|token|secret|api-?key)';
const SECRET_PATTERNS = [
  // Ön ek (DB_PASSWORD, clientSecret), son ek (secret_key) ve tırnaklı JSON anahtarı da tanınır.
  B + '[a-z0-9_.-]{0,40}(?:password|passwd|passphrase|pwd|secret|token|api[ _-]?key|access[_-]?key|private[_-]?key|parola|şifre|sifre|parolası|şifresi|sifresi)(?:[_-]?key)?(?:_base)?\\\\?["\']?\\s*[:=]\\s*' + VALUE,
  B + '(?:parolası|şifresi|sifresi)\\s+' + VALUE,
  B + 'Authorization\\s*:\\s*(?:Bearer|Basic)\\s+' + VALUE,
  B + 'Bearer\\s+(?=\\S*\\d)(?<value>[a-z0-9._~+/=-]{16,})',
  B + '[a-z][a-z0-9+.-]*://[^\\s:/@]*:(?<value>[^\\s/]+)@',
  // `first_pass: 1 hata` ya da `x_pass=true` parola değildir. Bakışlar sınırlıdır: uzun ve boşluksuz satırda süre patlamasın.
  B + '[a-z0-9_]{1,40}_pass\\\\?["\']?(?:\\s*=\\s*|\\s*:\\s*(?=["\']|\\p{N}{4}|(?=\\S{0,200}\\p{L})\\S{0,200}[\\p{N}!@#$%^&*]))(?!["\']?(?:\\p{N}{1,3}|true|false|yes|no|ok|evet|hayır)["\']?(?![^\\s.,;)}\\]]))' + VALUE,
  // Komut satırı: --password=X, --password X, curl -u ad:parola. Boşluklu biçimde düz sözcük ("--token ile") sır sayılmaz.
  FLAG + '=' + VALUE,
  FLAG + '(?:[ \\t]+|[ \\t]*\\\\\\r?\\n[ \\t]*)(?!-)(?=["\']|\\S{0,200}(?:[\\p{N}_$!@#%^&*+=~]|[./:-]\\p{L}))' + VALUE,
  B + 'curl(?:\\.exe)?(?=\\s)[^\\r\\n]{0,400}?\\s(?:-[a-z]{0,5}u\\s*|--user(?:\\s+|=))["\']?[^\\s:"\']{0,200}:(?<value>[^\\s"\']+)',
  B + 'WIFI:[^\\r\\n]*?;P:(?<value>[^;\\r\\n]+);',
].map((p) => new RegExp(p, 'giu'));
const PLACEHOLDER = /^(?:\[gizlendi\]|\*+|\$env:\w+|\$\{\w+\}|<[^>]*>)$/i;
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Değer kalıbın hep sonundadır; aynı metin adres ya da kullanıcı adında da geçebilir, ilk geçene bakılmaz.
const maskAt = (m, v) => { const i = m.lastIndexOf(v); return m.slice(0, i) + '[gizlendi]' + m.slice(i + v.length); };

// Serbest metin için aynı maskeleme (posta kutusu gövdesi gibi protectRecord alanı olmayan metinler).
// prose: sohbet gibi düz yazıda "parolası değişmeli" cümlesi sır sayılmaz; ayraçsız kalıpta değer rakam ya da simge taşımalı.
export function maskSecrets(text, { prose = false } = {}) {
  let out = String(text ?? '');
  for (const re of SECRET_PATTERNS) {
    out = out.replace(re, (m, ...rest) => {
      const g = rest.find((a) => a && typeof a === 'object');
      const v = g?.value;
      if (prose && v && re === SECRET_PATTERNS[1] && /^\p{L}*[.!?]*$/u.test(v)) return m;
      return v && !PLACEHOLDER.test(String(v).replace(/^["']+|["']+$/g, '')) ? maskAt(m, v) : m;
    });
  }
  return out;
}

export function protectRecord(record) {
  const fields = ['summary', 'next', 'verification'].filter((f) => record && Object.hasOwn(record, f));
  const secrets = [];
  for (const f of fields) {
    for (const re of SECRET_PATTERNS) {
      for (const m of String(record[f] ?? '').matchAll(re)) {
        const secret = m.groups.value.replace(/^["']+|["']+$/g, '');
        if (secret.trim() && !PLACEHOLDER.test(secret)) secrets.push(secret);
      }
    }
  }
  if (!secrets.length) return false;
  const unique = [...new Set(secrets)].sort((a, b) => b.length - a.length);
  // Aynı değer öbür alanlarda da gizlenir. Sözcüğe benzeyen ya da kısa değer yalnız tek başına geçtiği yerde: başka sözcüğün içi bozulmaz.
  const alt = new RegExp('\\[gizlendi\\]|' + unique.map((x) => (x.length >= 6 && /[^\p{L}]/u.test(x) ? escapeRe(x) : `(?<![\\p{L}\\p{N}])${escapeRe(x)}(?![\\p{L}\\p{N}])`)).join('|'), 'gu');
  let changed = false;
  for (const f of fields) {
    const before = String(record[f] ?? '');
    const after = before.replace(alt, '[gizlendi]');
    if (after !== before) { record[f] = after; changed = true; }
  }
  return changed;
}

// ── Kapsam ──
export function normalizeScope(s) {
  const n = String(s).trim().replace(/\\/g, '/').replace(/^\.\//, '');
  if (n === '*') return n;
  if (/(^\/|:|\*|\?|(^|\/)\.{1,2}(\/|$))/.test(n)) throw fail(`Kapsam göreli bir dosya veya dizin olmalıdır: ${s}`);
  return n.replace(/\/+$/, '');
}

// Yol kapsamın içinde mi: aynı yol, alt yol veya '*' (Windows'ta büyük/küçük harf duyarsız).
export function pathWithin(p, scope) {
  const norm = (x) => (path.sep === '\\' ? String(x).toLowerCase() : String(x));
  const a = norm(p), s = norm(scope);
  return scope === '*' || a === s || a.startsWith(s + '/');
}

const overlaps = (a, b) => a.some((x) => x && b.some((y) => y && (pathWithin(x, y) || pathWithin(y, x))));

export function readPathList(file) {
  const abs = path.resolve(file);
  if (!existsSync(abs)) throw fail(`Yol listesi bulunamadı: ${file}`);
  const paths = readText(abs).split(/\r?\n/).filter((l) => l.trim());
  if (!paths.length) throw fail('Yol listesi boş. UTF-8 dosyasına her satırda bir yol yazın.');
  return paths;
}

// ── Kayıt ──
// Bağlı worktree'den çağrılsa da kayıt ana çalışma ağacındaki projededir (tüm oturumlar aynı kaydı görür).
// Uzak dal modunda (ADR 0026) asıl kayıt uzaktaki refs/keel/sessions başvurusudur; .agents/sessions.json onun yerel kopyasıdır.
export function sessionFiles(root) {
  const base = coordRoot(root);
  const stateBase = stateRootFor(base);
  return {
    root: base,
    state: path.join(stateBase, '.agents/sessions.json'),
    log: path.join(stateBase, '.agents/logs/sessions.jsonl'),
  };
}
const files = sessionFiles;

// Kayıt bu klonda mı açıldı (uzak dal modunda başka klonların oturumları da kayıttadır).
export const localSession = (s, root) => !s?.clone || s.clone === cloneId(root);

// Oturumun çalıştığı ağaçtaki proje kökü: izole oturumda kendi worktree'si, değilse kaydın bulunduğu proje.
// Başka bir klonda çalışan oturumun bu klonda ağacı yoktur (null).
export const sessionTree = (s, root) => (s?.worktree ? s.worktree : (localSession(s, root) ? coordRoot(root) : null));

export function readSessions(root) {
  const file = files(root).state;
  if (!existsSync(file)) return [];
  let state;
  try { state = JSON.parse(readText(file)); } catch { state = null; }
  if (!state || state.schema !== 1 || !Object.hasOwn(state, 'sessions')) throw fail(`Oturum kaydı okunamadı: ${file}`);
  return (Array.isArray(state.sessions) ? state.sessions : [state.sessions]).filter(Boolean);
}

function writeSessions(root, sessions) {
  for (const r of sessions) protectRecord(r);
  mkdirSync(path.dirname(files(root).state), { recursive: true });
  writeAtomic(files(root).state, JSON.stringify({ schema: 1, sessions }, null, 2) + os.EOL);
}

// Kayıt işlemi: body(ctx) kaydı ctx.sessions üzerinde değiştirir, kalıcı olsun diye ctx.save(neden) çağırır,
// yan etkileri (çalışma ağacı, push, log) ctx.after(fn) ile kayıttan sonraya bırakır. Yerelde proje kilidi
// altında bir kez koşar; uzak dal modunda kayıt uzaktan okunur ve push reddedilirse (başka klon araya
// girdi) body güncel kayıtla yeniden koşar. Bu yüzden body yan etkisiz olmalıdır.
export function transact(root, body, log = console.log) {
  const coord = coordRoot(root);
  const remote = remoteOf(coord);
  let result, after = [];
  withProjectLock(coord, () => {
    for (let attempt = 1; ; attempt++) {
      const reg = remote ? fetchRegistry(remote) : { sha: null, sessions: readSessions(coord) };
      const lines = []; let reason = '';
      after = [];
      const ctx = {
        sessions: reg.sessions, now: isoLocal(), remote,
        log: (m) => lines.push(m), save: (why = 'update') => { reason = why; }, after: (fn) => after.push(fn),
      };
      try { result = body(ctx); }
      catch (e) { lines.forEach((m) => log(m)); throw e; }
      if (reason && remote && !pushRegistry(remote, reg.sha, ctx.sessions, reason)) {
        if (attempt >= 6) throw fail('Uzak oturum kaydı sürekli değişiyor (başka klonlar yazıyor); işlemi yeniden deneyin.');
        sleep(80 * attempt + Math.floor(Math.random() * 120));
        continue;
      }
      if (reason || remote) writeSessions(coord, ctx.sessions);
      lines.forEach((m) => log(m));
      return;
    }
  });
  for (const fn of after) {
    const r = fn();
    if (typeof r === 'number' && r !== 0) result = r;
  }
  return result;
}

// Güncel oturumlar: uzak dal modunda uzaktaki kayıt (yerel kopya da tazelenir); uzağa ulaşılamazsa yerel kopya.
export function loadSessions(root, warn = (m) => console.error(m)) {
  const coord = coordRoot(root);
  let remote = null;
  try { remote = remoteOf(coord); } catch (e) { warn(`UYARI: ${e.message}`); }
  if (!remote) return readSessions(coord);
  try { return transact(coord, (ctx) => ctx.sessions); }
  catch (e) { warn(`UYARI: uzak oturum kaydı okunamadı, yerel kopya kullanılıyor: ${e.message}`); return readSessions(coord); }
}

function appendLog(root, entry) {
  entry = { ...entry };
  protectRecord(entry);
  try { mkdirSync(path.dirname(files(root).log), { recursive: true }); appendFileSync(files(root).log, JSON.stringify(entry) + os.EOL); }
  catch (e) { console.error(`UYARI: Oturum geçmişi güncellenemedi: ${e.message}`); }
}

function readLog(root) {
  const file = files(root).log;
  if (!existsSync(file)) return [];
  return readText(file).split(/\r?\n/);
}

export function findClosed(root, sessions, id) {
  const hit = sessions.find((s) => s.id === id && s.status === 'closed');
  if (hit) return hit;
  for (const line of readLog(root)) {
    let r; try { r = JSON.parse(line); } catch { continue; }
    if (r && r.id === id && r.status === 'closed') return r;
  }
  return null;
}

const git = (root, args) => spawnSync('git', ['-C', root, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const hoursSince = (iso) => { const t = Date.parse(iso); return Number.isNaN(t) ? NaN : (Date.now() - t) / 3600000; };
const worktreeName = (branch) => String(branch).replace(/^feature\//, '');

// ── Paralel oturum için çalışma ağacı (ADR 0025, 0026) ──
// Plan kayıttan önce yan etkisiz hesaplanır; ağaç kayıt yazıldıktan sonra açılır (applyIsolation).
// isolate: true zorla, false hiç, undefined: başka aktif oturum varsa. Devir kaynağının dalı sürüyorsa o devralınır.
function planIsolation(coord, { id, agent, sessions, others, source, isolate, remote }) {
  const info = repoInfo(coord);
  if (source?.isolated && source.branch && !source.merge && isolate !== false) {
    const busy = sessions.find((x) => x.status === 'active' && x.branch === source.branch);
    if (busy) throw fail(`Devrin dalını başka bir aktif oturum kullanıyor: ${busy.id}`);
    if (source.worktree && existsSync(source.worktree)) {
      if (!info || !hasLocalBranch(info.mainTop, source.branch)) throw fail(`Devrin dalı yok: ${source.branch}. --no-isolate ile ana ağaçta başlayın.`);
      return { project: source.worktree, branch: source.branch, base: source.base, reused: true };
    }
    if (remote && info) {
      const name = worktreeName(source.branch);
      return { project: path.join(worktreeTop(info, name), info.rel), branch: source.branch, base: source.base, reused: true, fromRemote: true, name, info };
    }
  }
  if (isolate === false) return null;
  const want = isolate === true || others.length > 0;
  if (!want) return null;
  if (!info || !hasHead(info.mainTop)) {
    if (isolate === true) throw fail('--isolate bir git deposu ve en az bir commit ister.');
    return null;
  }
  const st = readStrategy(coord);
  const base = STRATEGIES[st.name ?? DEFAULT_STRATEGY].work;
  if (!remote && !hasLocalBranch(info.mainTop, base)) {
    throw fail(`Paralel oturum dalı '${base}' iş dalından açılır, dal yok (${st.name ?? DEFAULT_STRATEGY}). Önce dalları kurun (align --apply --normalize-branches) ya da --no-isolate.`);
  }
  // Oturum kimliği kod adı (<sıfat>-<isim>-<4hex>); dal adı için kimlikten kararlı 8-hex özet (UUID dönemiyle aynı biçim).
  const name = `${branchSlug(agent)}-${createHash('sha1').update(id).digest('hex').slice(0, 8)}`;
  if (existsSync(worktreeTop(info, name))) throw fail(`Çalışma ağacı klasörü zaten var: ${worktreeTop(info, name)}`);
  return { project: path.join(worktreeTop(info, name), info.rel), branch: `feature/${name}`, base, reused: false, name, info };
}

// Yerel oturum dalını uzaktakiyle eşitler (yoksa açar, gerideyse ileri alır, ayrışmışsa durur).
function syncLocalBranch(remote, info, branch) {
  const ref = fetchBranch(remote, branch);
  const local = hasLocalBranch(info.mainTop, branch);
  if (!ref) {
    if (!local) throw fail(`Oturum dalı ne bu klonda ne ${remote.name} uzağında var: ${branch}`);
    return;
  }
  if (!local) {
    const b = gitIn(info.mainTop, ['branch', '--no-track', branch, ref]);
    if (b.status !== 0) throw fail(`Yerel dal açılamadı: ${branch}: ${(b.stderr || '').trim()}`);
    return;
  }
  if (isAncestor(info.mainTop, `refs/heads/${branch}`, ref)) {
    if (!worktreeOf(info.mainTop, branch)) gitIn(info.mainTop, ['branch', '-f', branch, ref]);
    return;
  }
  if (isAncestor(info.mainTop, ref, `refs/heads/${branch}`)) return;
  throw fail(`Oturum dalı bu klonda ve ${remote.name} uzağında ayrışmış: ${branch}. Önce elle birleştirin.`);
}

function applyIsolation(iso, remote) {
  if (iso.reused && !iso.fromRemote) return;
  if (iso.fromRemote) {
    syncLocalBranch(remote, iso.info, iso.branch);
    addWorktree(iso.info, { name: iso.name, branch: '', base: iso.branch });
    return;
  }
  const start = remote ? freshestBase(remote, iso.base) : iso.base;
  if (!start) throw fail(`Paralel oturum dalı '${iso.base}' iş dalından açılır; dal ne bu klonda ne ${remote.name} uzağında var.`);
  addWorktree(iso.info, { name: iso.name, branch: iso.branch, base: start });
}

// Kapı: oturum ağacında verify --strict. Ağaçta keel aracı yoksa bu modülün yanındaki keel.mjs kullanılır.
function runGates(project, log) {
  const own = fileURLToPath(new URL('../keel.mjs', import.meta.url));
  const cli = hasTool(project, 'keel.mjs') ? path.join(project, toolRel(project, 'keel.mjs')) : own;
  if (!existsSync(cli)) return 0;
  const r = spawnSync(process.execPath, [cli, 'verify', '--root', project, '--strict'], { stdio: 'inherit', cwd: project });
  if ((r.status ?? 1) !== 0) log('[session] verify kirmizi: birlestirme yapilmadi, oturum acik kaldi.');
  return r.status ?? 1;
}

// INDEX.md'yi ağaçta yeniden üretir; değiştiyse yalnız onu commit eder. Aynı ağaçta başka aktif oturum varsa
// onların kaydedilmemiş dosyaları dizine girmesin diye bekler: son oturum kapanırken tazelenir.
function refreshIndex(project, { sharing = false, log }) {
  const info = repoInfo(project);
  if (!info || !existsSync(path.join(project, 'INDEX.md')) || !hasTool(project, 'keel.mjs')) return;
  const rel = [info.rel.split(path.sep).join('/'), 'INDEX.md'].filter(Boolean).join('/');
  if (gitIn(info.top, ['status', '--porcelain', '--', rel]).stdout.trim()) { log('[UYARI] INDEX.md kaydedilmemis degisiklik tasiyor; tazelenmedi.'); return; }
  const cli = path.join(project, toolRel(project, 'keel.mjs'));
  if (spawnSync(process.execPath, [cli, 'index', '--root', project, '--check'], { encoding: 'utf8', cwd: project }).status === 0) return;
  if (sharing) { log('[session] INDEX.md bayat; ayni agactaki son oturum kapanirken tazelenecek.'); return; }
  spawnSync(process.execPath, [cli, 'index', '--root', project], { encoding: 'utf8', cwd: project });
  if (!gitIn(info.top, ['status', '--porcelain', '--', rel]).stdout.trim()) return;
  const c = gitIn(info.top, ['commit', '-q', '--only', '-m', 'chore: refresh INDEX after sessions', '--', rel]);
  log(c.status === 0 ? '[session] INDEX.md tazelendi ve commit edildi' : '[UYARI] INDEX.md tazelendi, commit edilemedi; elle kaydet.');
}

const isolatedActive = (list, id) => {
  const s = list.find((x) => x.id === id && x.status === 'active');
  if (!s) throw fail(`Aktif oturum bulunamadi: ${id}`);
  if (!s.isolated || !s.branch || !s.base) throw fail('--merge yalnız kendi çalışma ağacı ve dalı olan (izole) oturumda kullanılır; bu oturum ana ağaçta, kapanış için --merge olmadan end.');
  return s;
};

function markConflict(coord, id, log) {
  transact(coord, (ctx) => {
    const s = ctx.sessions.find((x) => x.id === id);
    if (s && s.mergeState !== 'conflict') { s.mergeState = 'conflict'; ctx.save(`conflict ${id}`); }
  }, log);
}

// Oturum dalını (wtInfo ağacında) iş dalına birleştirir: iş dalını al → kapılar → --no-ff birleştir →
// INDEX → ağacı ve yerel dalı sil → kaydı kapat. Uzun süren kapılar kilit dışında koşar.
// afterClose, kayıt kapandıktan sonra çağrılır (uzak dal modunda uzaktaki oturum dalını siler).
function mergeCore(coord, rec, wtInfo, o, log, { afterClose } = {}) {
  const wt = wtInfo.top;
  const dirty = dirtyFiles(wt);
  if (dirty.length) {
    log(`[ENGEL] Calisma agacinda kaydedilmemis degisiklik var (${dirty.length}); once checkpoint --session-id ${rec.id} ile kaydet ya da sil:`);
    for (const l of dirty.slice(0, 15)) log('  ' + l);
    return 2;
  }
  const conflict = (c) => {
    log(`[ENGEL] ${rec.base} dalindaki yeni isler bu oturumun daliyla cakisiyor; birlestirme yapilmadi, oturum acik:`);
    for (const f of c.conflicts.length ? c.conflicts : [c.error]) log('  ' + f);
    log(`  Coz: calisma agacinda (${wt}) git merge ${rec.base}, cakismayi duzelt, commit at; sonra ayni komutu yeniden calistir.`);
    markConflict(coord, rec.id, log);
    return 2;
  };

  // 1) Güncel iş dalını oturum dalına al: kapılar birleşmiş hâli sınar.
  let m = mergeInto(wt, rec.base);
  if (!m.ok) return conflict(m);
  // 2) Kapılar (kilit dışında).
  if (!o.skipGates && runGates(path.join(wt, wtInfo.rel), log) !== 0) return 1;

  // 3) Birleştirme (kilit altında).
  let closed = null;
  const code = withProjectLock(coord, () => {
    const sessions = loadSessions(coord, log);
    const s = isolatedActive(sessions, rec.id);
    if (!isAncestor(wt, s.base, 'HEAD')) {
      m = mergeInto(wt, s.base); // kapılardan sonra iş dalı ilerlediyse
      if (!m.ok) return conflict(m);
    }
    const mainTop = wtInfo.mainTop;
    let target = worktreeOf(mainTop, s.base), temp = null;
    if (!target) {
      temp = addWorktree(repoInfo(mainTop), { name: `merge-${s.id.slice(-8)}`, branch: '', base: s.base });
      target = temp.top;
    }
    const before = gitIn(target, ['rev-parse', 'HEAD']).stdout.trim();
    const msg = `Merge session ${s.agent} (${s.id.slice(-8)}) into ${s.base}`;
    const done = mergeInto(target, s.branch, { noFf: true, message: msg });
    if (!done.ok) {
      if (temp) removeWorktree(mainTop, temp.top);
      log(`[ENGEL] ${s.base} dalina birlestirilemedi (${target}): ${done.error || done.conflicts.join(', ')}`);
      log('  Ana agacta bu dosyalarda kaydedilmemis degisiklik olabilir; kaydet ya da kenara al, sonra yeniden dene. Oturum acik.');
      return 1;
    }
    const mergeSha = gitIn(target, ['rev-parse', 'HEAD']).stdout.trim();
    log(mergeSha === before ? `[session] ${s.branch} dalinda yeni is yoktu; ${s.base} degismedi` : `[session] birlesti: ${s.branch} → ${s.base} (${mergeSha.slice(0, 7)})`);

    // 4) Ortak üretilen dosya: INDEX.md oturum dallarında yazılmaz, birleştirmeden sonra iş dalında tazelenir.
    const project = path.join(target, wtInfo.rel);
    const sharing = sessions.some((x) => x.id !== s.id && x.status === 'active' && samePath(sessionTree(x, coord), project));
    refreshIndex(project, { sharing, log });
    const finalSha = gitIn(target, ['rev-parse', 'HEAD']).stdout.trim();

    // 5) Temizlik: ağaç ve birleşmiş yerel dal.
    const removed = removeWorktree(mainTop, wt);
    const deleted = gitIn(target, ['branch', '-q', '-d', s.branch]).status === 0;
    if (temp) removeWorktree(mainTop, temp.top);
    if (!removed) log(`[UYARI] Calisma agaci silinemedi: ${wt} (git worktree remove)`);
    if (!deleted) log(`[UYARI] Dal silinemedi: ${s.branch}`);

    // 6) Kayıt.
    transact(coord, (ctx) => {
      const t = ctx.sessions.find((x) => x.id === rec.id);
      if (!t) return;
      Object.assign(t, {
        status: 'closed', endedAt: ctx.now, heartbeatAt: ctx.now,
        summary: o.summary ?? t.summary ?? '', next: o.next ?? t.next ?? '', toAgent: o.toAgent ?? t.toAgent ?? '', verification: o.verification ?? t.verification ?? '',
        merge: { into: s.base, commit: mergeSha, worktreeRemoved: removed, branchDeleted: deleted },
      });
      delete t.mergeState;
      t.stage = o.stage || (t.stage ? String(t.stage) : (t.verification ? 'verify' : 'build'));
      const started = Date.parse(t.startedAt);
      t.durationSec = Number.isNaN(started) ? 0 : Math.max(0, Math.floor((Date.now() - started) / 1000));
      t.changedFilesCount = 0;
      t.revision = finalSha;
      ctx.save(`merged ${rec.id}`);
      closed = t;
    }, log);
    if (closed) appendLog(coord, closed);
    log(`[session] kapatildi: ${rec.id}`);
    return 0;
  });
  if (code === 0 && afterClose) afterClose(closed);
  return code;
}

// Kapanış kapısı (ADR 0027, 0037): normal, --merge ve uzak teslim yolunun üçünde de çalışır.
function endGuard(coord, s, o, log) {
  // Q-111: --merge/uzak teslim yolları da doğrulama kanıtı ister; --allow-unverified kaçışı ortak.
  const verification = String(o.verification ?? s.verification ?? '').trim();
  if (!verification && !o.allowUnverified) throw fail('End için --verification "<komut ve sonuç>" zorunludur (ör. "npm test → 404 PASS"); kanıt yoksa --allow-unverified "<neden>"', 2);
  if (o.allowOpen) return;
  const tree = sessionTree(s, coord);
  const root = tree && existsSync(tree) ? tree : coord;
  // İzole oturumda defter kendi ağacında da yazılmış olabilir.
  const openT = [...new Set([coord, root].flatMap((r) => openEntries(loadLedger(r), s.id)).map((e) => e.id))];
  if (openT.length) throw fail(`Bu oturumun açık talimatı var: ${openT.join(', ')} — instruction done <kimlik> --result --evidence, instruction drop <kimlik> --note ya da --allow-open "<neden>"`, 2);
  const work = unrecordedWork(root, { since: s.startedAt, session: s.id });
  if (!sdlcSettings(root).enforce) { if (work) log(`[UYARI] ${work}`); return; }
  const missing = [...(work ? [`talimat: ${work}`] : []), ...closeProblems(root, { ignore: ['kapat', 'acilis', 'talimat'] })];
  if (missing.length) throw fail(`Atlanan adım var:\n  ${missing.join('\n  ')}\n  Düzelt ya da --allow-open "<neden>"`, 2);
}

// session end --merge (bu klonda): izole oturumun dalını iş dalına birleştirir.
function mergeAndEnd(coord, o, log) {
  if (!o.id) throw fail('End icin --id zorunludur.');
  if (o.toAgent && (!String(o.summary ?? '').trim() || !String(o.next ?? '').trim())) throw fail('Hedef ajana devir için --summary ve --next zorunludur.');
  const rec = withProjectLock(coord, () => isolatedActive(readSessions(coord), o.id));
  endGuard(coord, rec, o, log);
  const wtInfo = rec.worktree ? repoInfo(rec.worktree) : null;
  if (!wtInfo) throw fail(`Oturumun çalışma ağacı bulunamadı: ${rec.worktree ?? '-'}`);
  return mergeCore(coord, rec, wtInfo, o, log);
}

// Uzak dal modunda session end --merge: oturum dalını uzağa teslim eder (iş dalının güncelini alır, kapılar,
// push), kaydı "teslim edildi" yapar, bu klondaki ağacı kaldırır. İş dalına birleştirme `session merge` ile.
function handIn(coord, remote, o, log) {
  if (!o.id) throw fail('End icin --id zorunludur.');
  if (o.toAgent && (!String(o.summary ?? '').trim() || !String(o.next ?? '').trim())) throw fail('Hedef ajana devir için --summary ve --next zorunludur.');
  const rec = isolatedActive(transact(coord, (ctx) => ctx.sessions, log), o.id);
  if (rec.mergeState === 'ready') { log(`[session] ${o.id} zaten teslim edildi; birlestirme: session merge --id ${o.id}`); return 0; }
  if (!rec.worktree || !existsSync(rec.worktree)) throw fail(`Bu oturumun çalışma ağacı bu klonda yok; teslim, oturumun çalıştığı klondan yapılır (ya da --from-handoff ile devralın).`);
  endGuard(coord, rec, o, log);
  const wtInfo = repoInfo(rec.worktree);
  const wt = wtInfo.top;
  const dirty = dirtyFiles(wt);
  if (dirty.length) {
    log(`[ENGEL] Calisma agacinda kaydedilmemis degisiklik var (${dirty.length}); once checkpoint --session-id ${o.id} ile kaydet ya da sil:`);
    for (const l of dirty.slice(0, 15)) log('  ' + l);
    return 2;
  }
  const fresh = freshestBase(remote, rec.base);
  if (fresh) {
    const m = mergeInto(wt, fresh);
    if (!m.ok) {
      log(`[ENGEL] ${rec.base} dalindaki yeni isler bu oturumun daliyla cakisiyor; teslim edilmedi, oturum acik:`);
      for (const f of m.conflicts.length ? m.conflicts : [m.error]) log('  ' + f);
      log(`  Coz: calisma agacinda (${wt}) git merge ${fresh.replace(/^refs\/(heads|remotes)\//, '')}, cakismayi duzelt, commit at; sonra yeniden session end --id ${o.id} --merge.`);
      markConflict(coord, o.id, log);
      return 2;
    }
  }
  if (!o.skipGates && runGates(rec.worktree, log) !== 0) return 1;
  const p = pushBranch(remote, rec.branch, rec.base);
  if (!p.ok) { log(`[ENGEL] Oturum dali uzaga gonderilemedi (${remote.name}/${rec.branch}): ${p.error}. Oturum acik.`); return 1; }
  const sha = gitIn(wt, ['rev-parse', 'HEAD']).stdout.trim();
  transact(coord, (ctx) => {
    const s = isolatedActive(ctx.sessions, o.id);
    Object.assign(s, {
      mergeState: 'ready', handedInAt: ctx.now, heartbeatAt: ctx.now, revision: sha,
      summary: o.summary ?? s.summary ?? '', next: o.next ?? s.next ?? '', toAgent: o.toAgent ?? s.toAgent ?? '', verification: o.verification ?? s.verification ?? '',
    });
    if (o.stage) s.stage = o.stage;
    ctx.save(`ready ${o.id}`);
  }, log);
  // Dal uzakta güvende: bu klondaki ağaç ve yerel dal kalkar.
  const removed = removeWorktree(wtInfo.mainTop, wt);
  const remoteSha = gitIn(wtInfo.mainTop, ['rev-parse', '--verify', '--quiet', `refs/remotes/${remote.name}/${rec.branch}`]).stdout.trim();
  if (removed && remoteSha === sha) gitIn(wtInfo.mainTop, ['branch', '-q', '-D', rec.branch]);
  else log(`[UYARI] Calisma agaci ya da yerel dal kaldirilamadi: ${wt}`);
  log(`[session] teslim edildi: ${remote.name}/${rec.branch} (${sha.slice(0, 7)})`);
  log(`[session] birlestirme ${rec.base} dalinin bulundugu klonda: session merge --id ${o.id} (ya da --all)`);
  return 0;
}

// session merge --id <kimlik> | --all: teslim edilen oturum dallarını bu klondaki iş dalına birleştirir,
// uzaktaki oturum dalını siler. İş dalını uzağa göndermek kullanıcının adımıdır (keel iş dalına push etmez).
function integrate(coord, remote, o, log) {
  if (!remote) throw fail('session merge uzak dal modunda (session remote on) teslim edilen oturumlar içindir; bu klondaki izole oturum için session end --id <kimlik> --merge.');
  if (!o.id && !o.all) throw fail('session merge için --id <kimlik> ya da --all.');
  const sessions = transact(coord, (ctx) => ctx.sessions, log);
  const ready = (s) => s.status === 'active' && (s.mergeState === 'ready' || s.mergeState === 'conflict');
  const ids = o.all ? sessions.filter(ready).map((s) => s.id) : [o.id];
  if (!ids.length) { log('[session] teslim edilmis oturum yok.'); return 0; }
  let code = 0;
  const bases = new Set();
  for (const id of ids) {
    const rec = isolatedActive(sessions, id);
    if (!ready(rec)) throw fail(`Oturum henüz teslim edilmedi: ${id} (oturumun klonunda session end --id ${id} --merge).`);
    // Q-115: teslimden önceki kayıtlarda kanıt olmayabilir; birleştirme de kapıdan geçer.
    if (!String(o.verification ?? rec.verification ?? '').trim() && !o.allowUnverified) throw fail(`Oturumun doğrulama kanıtı yok: ${id} — session merge --id ${id} --verification "<komut ve sonuç>" ya da --allow-unverified "<neden>"`, 2);
    assertSessionBranch(rec.branch, rec.base);
    const info = repoInfo(coord);
    if (!hasLocalBranch(info.mainTop, rec.base)) throw fail(`İş dalı '${rec.base}' bu klonda yok; birleştirme iş dalının bulunduğu klonda yapılır.`);
    let top = worktreeOf(info.mainTop, rec.branch);
    if (!top) {
      syncLocalBranch(remote, info, rec.branch);
      top = addWorktree(info, { name: worktreeName(rec.branch), branch: '', base: rec.branch }).top;
    }
    const wtInfo = repoInfo(path.join(top, info.rel));
    const c = mergeCore(coord, rec, wtInfo, o, log, {
      afterClose: () => {
        bases.add(rec.base);
        let ref = null;
        try { ref = fetchBranch(remote, rec.branch); } catch (e) { log(`[UYARI] ${e.message}`); }
        if (!ref) return;
        if (isAncestor(info.mainTop, ref, `refs/heads/${rec.base}`)) {
          log(deleteRemoteBranch(remote, rec.branch, rec.base) ? `[session] uzak dal silindi: ${remote.name}/${rec.branch}` : `[UYARI] Uzak dal silinemedi: ${remote.name}/${rec.branch}`);
        } else log(`[UYARI] ${remote.name}/${rec.branch} birlestirmeden sonra ilerlemis; silinmedi.`);
        gitIn(info.mainTop, ['update-ref', '-d', ref]);
      },
    });
    code = Math.max(code, c);
  }
  for (const b of bases) log(`[session] ${b} bu klonda ilerledi; uzaga gondermek senin adimin: git push ${remote.name} ${b}`);
  return code;
}

// session remote on [--remote origin] | off | status: proje için uzak dal modunu açar/kapatır (künyede sessionRemote).
function remoteCommand(coord, o, log) {
  const mode = String(o.mode || 'status').toLowerCase();
  const card = cardFileFor(coord);
  const current = readRemoteSetting(coord);
  const writeCard = (value) => {
    if (!existsSync(card)) throw fail(`Proje künyesi yok (${cardFileFor(coord)}); önce init/attach/upgrade.`);
    const text = readText(card);
    const data = JSON.parse(text);
    if (value) data.sessionRemote = value; else delete data.sessionRemote;
    const eol = text.includes('\r\n') ? '\r\n' : '\n';
    writeAtomic(card, JSON.stringify(data, null, 2).replace(/\n/g, eol) + (/\r?\n$/.test(text) ? eol : ''));
  };
  if (mode === 'status') {
    if (!current) { log('[session] uzak dal modu kapali (yalniz bu klon).'); return 0; }
    const remote = remoteOf(coord);
    const reg = fetchRegistry(remote);
    const active = reg.sessions.filter((s) => s.status === 'active');
    log(`[session] uzak dal modu acik: ${remote.name} (${REGISTRY_REF}); aktif oturum: ${active.length}, teslim edilen: ${active.filter((s) => s.mergeState === 'ready').length}`);
    return 0;
  }
  if (mode === 'on') {
    const name = String(o.remote || current || 'origin').trim();
    const info = repoInfo(coord);
    if (!info || !hasHead(info.mainTop)) throw fail('Uzak dal modu bir git deposu ve en az bir commit ister.');
    if (gitIn(info.mainTop, ['remote', 'get-url', name]).status !== 0) throw fail(`Böyle bir uzak yok: ${name} (git remote -v).`);
    if (!current) {
      const localActive = readSessions(coord).filter((s) => s.status === 'active');
      if (localActive.length) throw fail(`Önce bu klondaki aktif oturumları kapatın (${localActive.map((s) => s.id).join(', ')}).`);
    }
    const remote = { name, top: info.mainTop, rel: info.rel };
    const reg = fetchRegistry(remote);
    if (!reg.sha && !pushRegistry(remote, null, [], 'init')) throw fail('Uzak oturum kaydı oluşturulurken başka bir klon araya girdi; yeniden deneyin.');
    writeCard(name);
    writeSessions(coord, fetchRegistry(remote).sessions);
    log(`[session] uzak dal modu acik: ${name}. Oturum kaydi ${REGISTRY_REF} basvurusunda; oturum dallari feature/... olarak gonderilir.`);
    log('[session] künye değişti: commit edip gönderin ki diğer klonlar da bu modda çalışsın.');
    return 0;
  }
  if (mode === 'off') {
    if (!current) { log('[session] uzak dal modu zaten kapali.'); return 0; }
    const mine = readSessions(coord).filter((s) => s.status === 'active' && localSession(s, coord));
    if (mine.length) throw fail(`Bu klonda aktif oturum var (${mine.map((s) => s.id).join(', ')}); önce kapatın ya da teslim edin.`);
    writeCard('');
    log('[session] uzak dal modu kapandı. Uzaktaki kayıt ve dallar silinmedi; künye değişikliğini commit edin.');
    return 0;
  }
  throw fail('session remote: on [--remote <ad>] | off | status', 2);
}

// ── Q-009 posta kutusu komutları: oturum kaydına dokunmaz; çözümleme için loadSessions okur,
// yazmalar withProjectLock altında mail.jsonl'e gider. Uzak dal modunda kutu yereldir.
function resolveWho(sessions, token, agentHint = '') {
  const t = String(token ?? '').trim();
  if (!t) return { id: '', agent: String(agentHint).trim() };
  const byId = sessions.find((s) => s.id === t);
  if (byId) return { id: byId.id, agent: byId.agent || '' };
  const bare = t.replace(/^agent:/, '');
  const byAgent = sessions.filter((s) => s.agent === bare);
  if (byAgent.length === 1) return { id: byAgent[0].id, agent: byAgent[0].agent || '' };
  if (byAgent.length > 1) throw fail(`Birden çok oturum aynı ajan adı taşıyor: ${t} — oturum kimliği ver`, 2);
  return { id: t, agent: agentHint || bare };
}

const mailLine = (m) => `  [${m.id}] ${m.kind} ← ${m.from}${m.paths?.length ? ` | ${m.paths.join(',')}` : ''} | ${m.status} | ${m.body.slice(0, 100)}`;

function mailCommand(coord, action, o, log) {
  const sessions = loadSessions(coord, () => {});
  const me = resolveWho(sessions, o.id, o.agent);
  const who = { id: me.id, agent: me.agent };
  const needId = () => { if (!who.id && !who.agent) throw fail(`${action} için --id (oturum kimliği ya da ajan adı) zorunludur.`); };

  if (action === 'send' || action === 'ask') {
    needId();
    const to = String(o.to ?? '').trim();
    if (!to) throw fail(`${action} için --to zorunludur (oturum kimliği | ajan adı | agent:<ad> | *).`);
    const body = maskSecrets(String(o.body ?? o._?.join(' ') ?? '').trim());
    if (!body) throw fail(`${action} için mesaj metni zorunludur.`);
    const msg = normalizeMail({
      from: who.id || who.agent, to, kind: action === 'ask' ? 'ask' : (o.kind || 'note'),
      ref: String(o.ref ?? ''), paths: String(o.paths ?? '').split(',').map((s) => s.trim()).filter(Boolean),
      body, ttl: o.ttl === true ? 72 : Number(o.ttl ?? 72) || 72,
    });
    withProjectLock(coord, () => appendMail(coord, msg));
    log(`[mail] gönderildi: ${msg.id} → ${to} (${msg.kind})`);
    if (action !== 'ask') return 0;
    const wait = Number(o.wait ?? 0) || 0;
    if (!wait) { log('Cevap için: session inbox --id <ben> ya da session ask --wait <sn>'); return 0; }
    const ans = waitForAnswer(coord, { id: who.id, agent: who.agent, askId: msg.id, seconds: wait, sleepFn: sleep });
    if (!ans) { log(`[mail] ${wait} sn beklendi — cevap yok; varsayılan: dokunma`); return 0; }
    withProjectLock(coord, () => { const all = readMail(coord); const a = all.find((m) => m.id === ans.id); if (a) a.status = 'read'; writeMail(coord, all); });
    log(`[mail] cevap: ${ans.from} — ${ans.body}`);
    return 0;
  }

  if (action === 'inbox') {
    needId();
    const all = readMail(coord).filter((m) => mailTo(m, who));
    const shown = o.all ? all : all.filter((m) => m.status === 'new');
    if (!shown.length) { log(`[mail] ${who.id || who.agent}: mesaj yok`); return 0; }
    for (const m of shown.slice(-20)) log(mailLine(m));
    if (o.ack) {
      const ids = new Set(String(o.ack).split(',').map((s) => s.trim()));
      withProjectLock(coord, () => {
        const cur = readMail(coord);
        for (const m of cur) if (ids.has(m.id) && mailTo(m, who)) m.status = 'read';
        writeMail(coord, cur);
      });
      log(`[mail] okundu işaretlendi: ${[...ids].join(', ')}`);
    }
    return 0;
  }

  if (action === 'reply') {
    needId();
    const origId = String(o['to-msg'] ?? o.msg ?? '').trim();
    if (!origId) throw fail('reply için --to-msg <mesaj kimliği> zorunludur.');
    const body = maskSecrets(String(o.body ?? o._?.join(' ') ?? '').trim());
    if (!body) throw fail('reply için cevap metni zorunludur.');
    const all = readMail(coord);
    const orig = all.find((m) => m.id === origId && mailTo(m, who));
    if (!orig) throw fail(`Mesaj bulunamadı ya da size ait değil: ${origId}`);
    const ans = normalizeMail({ from: who.id || who.agent, to: orig.from, kind: 'answer', ref: orig.id, body });
    withProjectLock(coord, () => {
      const cur = readMail(coord);
      const o2 = cur.find((m) => m.id === orig.id);
      if (o2) o2.status = 'answered';
      cur.push(ans);
      writeMail(coord, cur);
    });
    log(`[mail] cevap gönderildi: ${ans.id} → ${orig.from} (soru ${orig.id} yanıtlandı)`);
    return 0;
  }
  return 2;
}

export function sessionCommand(root, action, o = {}, log = console.log) {
  action = String(action ?? '').toLowerCase();
  if (!ACTIONS.includes(action)) throw fail(`session: işlem şunlardan biri olmalı: ${ACTIONS.join(', ')}`, 2);
  if (o.stage && !STAGES.includes(o.stage)) throw fail(`session: --stage şunlardan biri olmalı: ${STAGES.join(', ')}`, 2);
  if (!existsSync(root)) throw fail(`Proje klasörü yok: ${root}`);
  const coord = coordRoot(root);
  mkdirSync(path.join(stateRootFor(coord), '.agents/logs'), { recursive: true });
  if (action === 'remote') return remoteCommand(coord, o, log);
  if (['send', 'inbox', 'reply', 'ask'].includes(action)) return mailCommand(coord, action, o, log);
  const remote = remoteOf(coord);
  if (action === 'merge') return integrate(coord, remote, o, log);
  if (action === 'end' && o.merge) return remote ? handIn(coord, remote, o, log) : mergeAndEnd(coord, o, log);

  return transact(coord, (ctx) => {
    const { sessions, now } = ctx;
    const active = (id) => sessions.find((s) => s.id === id && s.status === 'active');
    const L = ctx.log;

    // Kapsam başka aktif oturumla çakışıyorsa false; --force uyarıyla geçer.
    const scopeFree = (list, self = '') => {
      for (const s of sessions.filter((x) => x.status === 'active' && x.id !== self)) {
        const other = [].concat(s.scope ?? []).map(normalizeScope);
        if (!overlaps(list, other)) continue;
        const msg = `Kapsam cakismasi! Aktif oturum: ${s.id} (${s.agent}) -> kapsam: ${other.join(', ')}`;
        if (!o.force) { L(`[ENGEL] ${msg}`); return false; }
        L(`[UYARI] --force ile gecildi: ${msg}`);
      }
      return true;
    };

    switch (action) {
      case 'start': {
        const agent = String(o.agent ?? '').trim();
        if (!agent) throw fail('Start icin --agent zorunludur.');
        if (o.scope && o.scopeFrom) throw fail('--scope ile --scope-from birlikte kullanılamaz.');
        let scope = o.scopeFrom ? readPathList(o.scopeFrom) : (o.scope ? String(o.scope).split(',') : []);
        let stage = o.stage || 'plan';
        let handoffSource = null;
        if (o.fromHandoff) {
          const source = findClosed(coord, sessions, o.fromHandoff);
          handoffSource = source;
          if (!source) throw fail(`Devir bulunamadı: ${o.fromHandoff}`);
          if (source.toAgent && source.toAgent !== agent) throw fail(`Devir ${source.toAgent} için ayrılmış.`);
          if (sessions.some((s) => s.fromHandoff === o.fromHandoff)) throw fail(`Devir daha önce alındı: ${o.fromHandoff}`);
          if (!scope.length) scope = [].concat(source.scope ?? []);
          if (!o.stage && source.stage) stage = String(source.stage);
        }
        if (!scope.length) throw fail('Start için --scope, --scope-from veya --from-handoff zorunludur.');
        const list = scope.map(normalizeScope).filter(Boolean);
        if (!list.length) throw fail('Gecerli en az bir kapsam belirtilmelidir.');

        if (!scopeFree(list)) return 1;

        const id = codeNameId(sessions);
        const others = sessions.filter((x) => x.status === 'active');
        const isolate = o.isolate ?? (ctx.remote ? true : undefined);
        const iso = planIsolation(coord, { id, agent, sessions, others, source: handoffSource, isolate, remote: ctx.remote });
        let branch = iso?.branch ?? '-';
        if (!iso) {
          const b = currentBranch(root);
          if (b) branch = b;
        }
        sessions.push({
          id, agent, scope: list, branch, stage, fromHandoff: o.fromHandoff || '',
          ...(iso ? { worktree: iso.project, base: iso.base, isolated: true } : {}),
          ...(ctx.remote ? { clone: cloneId(coord) } : {}),
          // Kayıt sonradan okununca hangi sürümde ve hangi durumda çalışıldığı bilinsin (ADR 0044).
          kimlik: { tur: identity(root).tur, durum: situation(root), keel: identity(root).surum },
          startedAt: now, heartbeatAt: now, status: 'active', summary: '', next: '', endedAt: '',
        });
        ctx.save(`start ${id}`);
        ctx.after(() => {
          if (iso) {
            try { applyIsolation(iso, ctx.remote); }
            catch (e) {
              transact(coord, (c) => {
                const i = c.sessions.findIndex((x) => x.id === id);
                if (i >= 0) { c.sessions.splice(i, 1); c.save(`start geri alindi ${id}`); }
              }, log);
              throw fail(`${e.message} Oturum kaydı geri alındı.`);
            }
          }
          log(`[session] baslatildi: ${id} (agent=${agent}, kapsam=${list.join(', ')})`);
          if (iso) {
            log(`[session] calisma agaci: ${iso.project}`);
            log(`[session] dal: ${iso.branch} (taban ${iso.base}${iso.reused ? ', devirden devralindi' : ''}). Bu oturumun tum duzenlemeleri, checkpoint'leri ve kapilari bu agacta;`);
            log(ctx.remote
              ? `[session] bitince: session end --id ${id} --merge (dali ${ctx.remote.name} uzagina teslim eder); ${iso.base} dalina birlestirme: session merge --id ${id}.`
              : `[session] bitince: session end --id ${id} --merge (dali ${iso.base} dalina --no-ff birlestirir, agaci siler).`);
          }
          // Q-009: yeni oturum ajan adına/adrese gelen okunmamış postayı görür.
          const un = unreadMail(coord, { id, agent });
          if (un.length) {
            log(`  [mail] ${un.length} okunmamis mesaj — session inbox --id ${id}`);
            log(`    ilk: [${un[0].id}] ${un[0].kind} ← ${un[0].from}: ${un[0].body.slice(0, 90)}`);
          }
          log(id);
        });
        return 0;
      }

      case 'heartbeat': case 'resume': {
        // resume: bayat oturumu sürdürme takma adı (ADR 0033, Q-007) — heartbeat ile aynı kayıt.
        if (!o.id) throw fail(`${action} için --id zorunludur.`);
        const s = active(o.id);
        if (!s) throw fail(`Aktif oturum bulunamadi: ${o.id}`);
        // İş büyüyünce kapsam genişler: oturumu kapatıp açmak kaydı ikiye böler (ADR 0054). Yalnız ekler, çıkarmaz.
        if (o.scope !== undefined || o.scopeFrom) {
          if (o.scope && o.scopeFrom) throw fail('--scope ile --scope-from birlikte kullanılamaz.');
          const extra = (o.scopeFrom ? readPathList(o.scopeFrom) : String(o.scope).split(',')).map(normalizeScope).filter(Boolean);
          if (!extra.length) throw fail('Gecerli en az bir kapsam belirtilmelidir.');
          if (!scopeFree(extra, s.id)) return 1;
          s.scope = [...new Set([...[].concat(s.scope ?? []), ...extra])];
          L(`[session] kapsam: ${s.scope.join(', ')}`);
        }
        s.heartbeatAt = now;
        if (o.stage) s.stage = o.stage;
        // Ara not: oturum yarıda kalırsa devralan son özeti ve sıradaki adımı görür.
        if (o.summary) s.summary = o.summary;
        if (o.next) s.next = o.next;
        ctx.save(`${action} ${o.id}`);
        L(`[session] ${action === 'resume' ? 'surduruldu' : 'heartbeat guncellendi'}: ${o.id}`);
        // Q-009: okunmamış posta — ajan bir sonraki komutunda görür.
        const un = unreadMail(coord, { id: o.id, agent: s.agent });
        if (un.length) {
          const asks = un.filter((m) => m.kind === 'ask').length;
          L(`  [mail] ${un.length} okunmamis mesaj${asks ? ` (${asks} soru)` : ''} — session inbox --id ${o.id}`);
          L(`    ilk: [${un[0].id}] ${un[0].kind} ← ${un[0].from}: ${un[0].body.slice(0, 90)}`);
        }
        return 0;
      }

      case 'end': {
        if (!o.id) throw fail('End icin --id zorunludur.');
        const summary = o.summary ?? '', next = o.next ?? '', verification = o.verification ?? '';
        if (o.toAgent && (!summary.trim() || !next.trim())) throw fail('Hedef ajana devir için --summary ve --next zorunludur.');
        if (!verification.trim() && !o.allowUnverified) throw fail('End için --verification "<komut ve sonuç>" zorunludur (ör. "npm test → 404 PASS"); kanıt yoksa --allow-unverified "<neden>"', 2);
        const s = active(o.id);
        if (!s) throw fail(`Aktif oturum bulunamadi: ${o.id}`);
        endGuard(coord, s, o, L);
        // Q-009: kapanırken yanıtlanmamış soru varsa uyar (bloklamaz — devir notuna düşer).
        const asks = pendingAsks(coord, { id: o.id, agent: s.agent });
        if (asks.length) L(`[UYARI] ${asks.length} yanıtsız soru var — session inbox --id ${o.id} ile bak; devir notuna eklenebilir`);
        Object.assign(s, { status: 'closed', endedAt: now, heartbeatAt: now, summary, next, toAgent: o.toAgent ?? '', verification });
        s.stage = o.stage || (s.stage ? String(s.stage) : (verification ? 'verify' : 'build'));
        const started = Date.parse(s.startedAt);
        s.durationSec = Number.isNaN(started) ? 0 : Math.max(0, Math.floor((Date.now() - started) / 1000));
        const tree = sessionTree(s, coord);
        let changed = 0, revision = '';
        if (tree && existsSync(tree) && repoInfo(tree)) {
          revision = git(tree, ['rev-parse', '--verify', '--quiet', 'HEAD']).stdout.trim();
          changed = git(tree, ['status', '--porcelain']).stdout.split(/\r?\n/).filter(Boolean).length;
        }
        s.changedFilesCount = changed;
        s.revision = revision;
        ctx.save(`end ${o.id}`);
        const sharing = sessions.some((x) => x.status === 'active' && samePath(sessionTree(x, coord), coord));
        const rec = { ...s };
        ctx.after(() => {
          appendLog(coord, rec);
          log(`[session] kapatildi: ${o.id}`);
          if (!rec.isolated) { refreshIndex(coord, { sharing, log }); return; }
          if (ctx.remote && rec.worktree) {
            const p = pushBranch(ctx.remote, rec.branch, rec.base);
            log(p.ok ? `[session] dal ${ctx.remote.name}/${rec.branch} guncellendi (devralan baska klonda da surer)` : `[UYARI] Dal uzaga gonderilemedi: ${p.error}`);
          }
          log(`[session] dal ${rec.branch} ve calisma agaci duruyor${rec.worktree ? `: ${rec.worktree}` : ''}`);
          log(`[session] devralan ayni dalda surer: session start --agent <ad> --from-handoff ${o.id}; birlestirme: devralip session end --id <yeni> --merge`);
        });
        return 0;
      }

      case 'release': {
        if (!o.id) throw fail('Release icin --id zorunludur.');
        const s = active(o.id);
        if (!s) throw fail(`Aktif oturum bulunamadi: ${o.id}`);
        Object.assign(s, { status: 'released', endedAt: now, summary: o.reason || o.summary || 'manual release', ...(o.next ? { next: o.next } : {}) });
        // Q-009: --to <yeni oturum> verilirse okunmamış mesajlar ve kapsam devredilir, eskiye handover kaydı düşer.
        if (o.to) {
          const target = sessions.find((x) => x.id === o.to && x.status === 'active');
          if (!target) throw fail(`Devralacak aktif oturum yok: ${o.to}`);
          withProjectLock(coord, () => {
            const all = readMail(coord);
            let moved = 0;
            for (const m of all) if (m.status === 'new' && m.to === o.id) { m.to = o.to; moved++; }
            all.push(normalizeMail({
              from: o.id, to: o.to, kind: 'handover', ref: o.id,
              paths: [].concat(s.scope ?? []), body: maskSecrets(`Kapsam devri: ${[].concat(s.scope ?? []).join(', ') || '*'} — ${o.reason || 'release'}`),
            }));
            writeMail(coord, all);
            if (moved) log(`[mail] ${moved} okunmamış mesaj ${o.to} oturumuna devredildi`);
          });
        }
        ctx.save(`release ${o.id}`);
        const rec = { ...s };
        ctx.after(() => {
          appendLog(coord, rec);
          log(`[session] serbest birakildi: ${o.id}`);
          if (rec.isolated) log(`[session] dal ${rec.branch} ve calisma agaci korundu${rec.worktree ? ` (${rec.worktree})` : ''}; is gerekmiyorsa: git worktree remove <agac> ve git branch -D ${rec.branch}${ctx.remote ? `; uzakta: git push ${ctx.remote.name} --delete ${rec.branch}` : ''}`);
        });
        return 0;
      }

      case 'redact': {
        let stateChanged = false;
        for (const r of sessions) if (protectRecord(r)) stateChanged = true;
        if (stateChanged) ctx.save('redact');
        ctx.after(() => {
          let logChanged = false;
          const logFile = files(coord).log;
          let lines = [];
          if (existsSync(logFile)) {
            lines = readFileSync(logFile, 'utf8').replace(/^﻿/, '').split(/\r?\n/);
            if (lines.at(-1) === '') lines.pop();
            lines = lines.map((line) => {
              if (!line.trim()) return line;
              let r; try { r = JSON.parse(line); } catch { throw fail('Oturum geçmişinde geçersiz JSON satırı var. Geçmiş değiştirilmedi.'); }
              if (protectRecord(r)) { logChanged = true; return JSON.stringify(r); }
              return line;
            });
          }
          if (logChanged) writeAtomic(logFile, lines.join(os.EOL) + os.EOL);
          log(`Devir kayıtları denetlendi. Oturum dosyası güncellendi: ${stateChanged ? 'True' : 'False'}. Geçmiş güncellendi: ${logChanged ? 'True' : 'False'}.`);
        });
        return 0;
      }

      case 'list': {
        const staleHours = Number(o.staleHours ?? 4);
        L(ctx.remote ? `--- Aktif Oturumlar (uzak kayit: ${ctx.remote.name}) ---` : '--- Aktif Oturumlar ---');
        const act = sessions.filter((s) => s.status === 'active');
        if (!act.length) L('  (yok)');
        for (const s of act) {
          const ready = s.mergeState === 'ready' ? ' [TESLIM EDILDI]' : (s.mergeState === 'conflict' ? ' [CAKISMA]' : '');
          const stale = !ready && hoursSince(s.heartbeatAt) >= staleHours ? ' [BAYAT]' : '';
          const st = s.stage ? ` [${s.stage}]` : '';
          const where = ctx.remote && !localSession(s, coord) ? ' | baska klonda' : '';
          const wt = s.isolated ? ` | dal: ${s.branch} → ${s.base}${s.worktree ? ` | agac: ${s.worktree}` : ''}` : '';
          L(`  - ${s.id} | ${s.agent}${st}${ready} | kapsam: ${[].concat(s.scope ?? []).join(', ')}${wt}${where} | son: ${s.heartbeatAt}${stale}`);
        }
        const recent = sessions.filter((s) => s.status === 'closed').sort((a, b) => String(b.endedAt).localeCompare(String(a.endedAt))).slice(0, 5);
        for (const e of recent) {
          const c = { ...e };
          protectRecord(c);
          L(`  devir: ${c.id} | ${c.agent} → ${c.toAgent ?? ''} | ${c.summary ?? ''}`);
        }
        return 0;
      }

      case 'show': {
        if (!o.id) throw fail('Show için --id zorunludur.');
        // Kimlik önce aktif/kayıtlı oturumlarda, sonra kapanan devirlerde aranır (Q-007: yalnız devir aramak yetmiyordu).
        const e = sessions.find((x) => x.id === o.id) ?? findClosed(coord, sessions, o.id);
        if (!e) throw fail(`Oturum bulunamadı: ${o.id}`);
        const c = { ...e };
        protectRecord(c);
        L(JSON.stringify(c, null, 2));
        return 0;
      }
    }
    return 2;
  }, log);
}

export function runSessionCli(o) {
  const root = path.resolve(o.path ? String(o.path) : '.');
  try {
    const str = (v) => (v === undefined ? undefined : v === true ? '' : String(v));
    return sessionCommand(root, o._[0], {
      id: str(o.id), agent: str(o.agent), scope: str(o.scope), scopeFrom: str(o['scope-from']), fromHandoff: str(o['from-handoff']),
      toAgent: str(o['to-agent']), stage: str(o.stage)?.toLowerCase(), summary: str(o.summary), next: str(o.next), verification: str(o.verification),
      reason: str(o.reason), staleHours: str(o['stale-hours']), force: !!o.force,
      isolate: o['no-isolate'] ? false : (o.isolate ? true : undefined), merge: !!o.merge, skipGates: !!o['skip-gates'],
      all: !!o.all, remote: str(o.remote), mode: str(o._[1]), allowOpen: str(o['allow-open']), allowUnverified: str(o['allow-unverified']),
      _: o._?.slice(1) ?? [],
      // Q-009 posta kutusu
      to: str(o.to), kind: str(o.kind), paths: str(o.paths), ref: str(o.ref), ttl: str(o.ttl),
      wait: str(o.wait), ack: str(o.ack), 'to-msg': str(o['to-msg']), msg: str(o.msg), body: str(o.body),
    });
  } catch (e) {
    console.error(`session: ${e.message}`);
    return e.exitCode ?? 1;
  }
}
