// session.mjs — paralel ve sıralı ajan oturumlarının kaydı, kapsam kilidi ve devir (ADR 0015, ADR 0025).
//
//   node scripts/kit.mjs session start --agent <ad> (--scope "a/,b.rs" | --scope-from <dosya> | --from-handoff <kimlik>)
//                                      [--stage plan|build|verify|review|release] [--force] [--isolate | --no-isolate]
//   node scripts/kit.mjs session heartbeat --id <kimlik> [--stage ...]
//   node scripts/kit.mjs session end --id <kimlik> [--merge [--skip-gates]] [--summary ".."] [--next ".."] [--to-agent <ad>] [--verification ".."]
//   node scripts/kit.mjs session release --id <kimlik> [--reason ".."]
//   node scripts/kit.mjs session list [--stale-hours 4] | show --id <kimlik> | redact
//
// Kayıt: .agents/sessions.json (aktif ve son oturumlar), .agents/logs/sessions.jsonl (kapanan her oturum).
// Paralel oturum (başka aktif oturum varken ya da --isolate) kendi git worktree'sinde ve kısa ömürlü dalında
// çalışır; `end --merge` dalı stratejinin iş dalına birleştirir (worktree.mjs). Kayıt hep ana çalışma ağacındadır.
// scripts/session.ps1 aynı komutları bu modüle devreden ince sarmalayıcıdır.
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readStrategy, STRATEGIES, DEFAULT_STRATEGY } from './branch.mjs';
import { hasTool, isoLocal, readText, stamp, toolRel, withProjectLock, writeAtomic } from './util.mjs';
import {
  addWorktree, branchSlug, coordRoot, currentBranch, dirtyFiles, gitIn, hasHead, hasLocalBranch, isAncestor,
  mergeInto, removeWorktree, repoInfo, samePath, worktreeOf,
} from './worktree.mjs';

export const STAGES = ['plan', 'build', 'verify', 'review', 'release'];
const ACTIONS = ['start', 'heartbeat', 'end', 'release', 'list', 'show', 'redact'];
const fail = (message, exitCode = 1) => Object.assign(new Error(message), { exitCode });

// ── Gizli bilgi temizliği: özet, sıradaki adım ve doğrulama metninde parola / anahtar kalmaz ──
// .NET \b Unicode harflerini tanır; JS \b tanımaz, bu yüzden sınır elle yazılır.
const B = '(?<![\\p{L}\\p{N}_])';
const VALUE = '(?<value>"[^"\\r\\n]+"|\'[^\'\\r\\n]+\'|[^\\s,;()]+)';
const SECRET_PATTERNS = [
  B + '(?:password|passwd|passphrase|pwd|secret|token|api[ _-]?key|parola|şifre|sifre|parolası|şifresi|sifresi)\\s*[:=]\\s*' + VALUE,
  B + '(?:parolası|şifresi|sifresi)\\s+' + VALUE,
  B + 'Authorization\\s*:\\s*(?:Bearer|Basic)\\s+' + VALUE,
  B + '[a-z][a-z0-9+.-]*://[^\\s:/@]+:(?<value>[^\\s/@]+)@',
  B + 'WIFI:[^\\r\\n]*?;P:(?<value>[^;\\r\\n]+);',
].map((p) => new RegExp(p, 'giu'));
const PLACEHOLDER = /^(?:\[gizlendi\]|\*+|\$env:\w+|\$\{\w+\}|<[^>]*>)$/i;
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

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
  const alt = new RegExp('\\[gizlendi\\]|' + unique.map(escapeRe).join('|'), 'g');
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
export function sessionFiles(root) {
  const base = coordRoot(root);
  return {
    root: base,
    state: path.join(base, '.agents/sessions.json'),
    log: path.join(base, '.agents/logs/sessions.jsonl'),
  };
}
const files = sessionFiles;

// Oturumun çalıştığı ağaçtaki proje kökü: izole oturumda kendi worktree'si, değilse kaydın bulunduğu proje.
export const sessionTree = (s, root) => (s?.worktree ? s.worktree : coordRoot(root));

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
  writeAtomic(files(root).state, JSON.stringify({ schema: 1, sessions }, null, 2) + os.EOL);
}

function appendLog(root, entry) {
  try { appendFileSync(files(root).log, JSON.stringify(entry) + os.EOL); }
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

const git = (root, args) => spawnSync('git', ['-C', root, ...args], { encoding: 'utf8' });
const hoursSince = (iso) => { const t = Date.parse(iso); return Number.isNaN(t) ? NaN : (Date.now() - t) / 3600000; };

// ── Paralel oturum için çalışma ağacı (ADR 0025) ──
// isolate: true zorla, false hiç, undefined: başka aktif oturum varsa. Devir kaynağının ağacı hâlâ duruyorsa o devralınır.
function isolation(root, coord, { id, agent, sessions, others, source, isolate }) {
  const info = repoInfo(coord);
  if (source?.isolated && source.worktree && existsSync(source.worktree) && isolate !== false) {
    if (!info || !hasLocalBranch(info.mainTop, source.branch)) throw fail(`Devrin dalı yok: ${source.branch}. --no-isolate ile ana ağaçta başlayın.`);
    const busy = sessions.find((x) => x.status === 'active' && x.worktree && samePath(x.worktree, source.worktree));
    if (busy) throw fail(`Devrin çalışma ağacını başka bir aktif oturum kullanıyor: ${busy.id}`);
    return { project: source.worktree, branch: source.branch, base: source.base, reused: true };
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
  if (!hasLocalBranch(info.mainTop, base)) {
    throw fail(`Paralel oturum dalı '${base}' iş dalından açılır, dal yok (${st.name ?? DEFAULT_STRATEGY}). Önce dalları kurun (align --apply --normalize-branches) ya da --no-isolate.`);
  }
  const name = `${branchSlug(agent)}-${id.slice(-8)}`;
  const branch = `feature/${name}`;
  const wt = addWorktree(info, { name, branch, base });
  return { project: wt.project, branch, base, reused: false };
}

// Kapı: oturum ağacında verify --strict. Ağaçta kit aracı yoksa bu modülün yanındaki kit.mjs kullanılır.
function runGates(project, log) {
  const own = fileURLToPath(new URL('../kit.mjs', import.meta.url));
  const cli = hasTool(project, 'kit.mjs') ? path.join(project, toolRel(project, 'kit.mjs')) : own;
  if (!existsSync(cli)) return 0;
  const r = spawnSync(process.execPath, [cli, 'verify', '--root', project, '--strict'], { stdio: 'inherit', cwd: project });
  if ((r.status ?? 1) !== 0) log('[session] verify kirmizi: birlestirme yapilmadi, oturum acik kaldi.');
  return r.status ?? 1;
}

// INDEX.md'yi ağaçta yeniden üretir; değiştiyse yalnız onu commit eder. Aynı ağaçta başka aktif oturum varsa
// onların kaydedilmemiş dosyaları dizine girmesin diye bekler: son oturum kapanırken tazelenir.
function refreshIndex(project, { sharing = false, log }) {
  const info = repoInfo(project);
  if (!info || !existsSync(path.join(project, 'INDEX.md')) || !hasTool(project, 'kit.mjs')) return;
  const rel = [info.rel.split(path.sep).join('/'), 'INDEX.md'].filter(Boolean).join('/');
  if (gitIn(info.top, ['status', '--porcelain', '--', rel]).stdout.trim()) { log('[UYARI] INDEX.md kaydedilmemis degisiklik tasiyor; tazelenmedi.'); return; }
  const cli = path.join(project, toolRel(project, 'kit.mjs'));
  if (spawnSync(process.execPath, [cli, 'index', '--root', project, '--check'], { encoding: 'utf8', cwd: project }).status === 0) return;
  if (sharing) { log('[session] INDEX.md bayat; ayni agactaki son oturum kapanirken tazelenecek.'); return; }
  spawnSync(process.execPath, [cli, 'index', '--root', project], { encoding: 'utf8', cwd: project });
  if (!gitIn(info.top, ['status', '--porcelain', '--', rel]).stdout.trim()) return;
  const c = gitIn(info.top, ['commit', '-q', '--only', '-m', 'chore: refresh INDEX after sessions', '--', rel]);
  log(c.status === 0 ? '[session] INDEX.md tazelendi ve commit edildi' : '[UYARI] INDEX.md tazelendi, commit edilemedi; elle kaydet.');
}

// session end --merge: iş dalını oturum dalına al → kapılar → iş dalına --no-ff birleştir → ağacı ve dalı sil → kapat.
// Uzun süren kapılar kilit dışında koşar; birleştirme ve kayıt kısa bir kilit altında yapılır.
function mergeAndEnd(root, coord, o, log) {
  if (!o.id) throw fail('End icin --id zorunludur.');
  const summary = o.summary ?? '', next = o.next ?? '', verification = o.verification ?? '';
  if (o.toAgent && (!summary.trim() || !next.trim())) throw fail('Hedef ajana devir için --summary ve --next zorunludur.');
  const pick = (list) => {
    const s = list.find((x) => x.id === o.id && x.status === 'active');
    if (!s) throw fail(`Aktif oturum bulunamadi: ${o.id}`);
    if (!s.isolated || !s.worktree || !s.branch || !s.base) throw fail('--merge yalnız kendi çalışma ağacı ve dalı olan (izole) oturumda kullanılır; bu oturum ana ağaçta, kapanış için --merge olmadan end.');
    return s;
  };
  const first = withProjectLock(coord, () => pick(readSessions(coord)));
  const wtInfo = repoInfo(first.worktree);
  if (!wtInfo) throw fail(`Oturumun çalışma ağacı bulunamadı: ${first.worktree}`);
  const wt = wtInfo.top;

  const dirty = dirtyFiles(wt);
  if (dirty.length) {
    log(`[ENGEL] Calisma agacinda kaydedilmemis degisiklik var (${dirty.length}); once checkpoint --session-id ${o.id} ile kaydet ya da sil:`);
    for (const l of dirty.slice(0, 15)) log('  ' + l);
    return 2;
  }
  const conflict = (c) => {
    log(`[ENGEL] ${first.base} dalindaki yeni isler bu oturumun daliyla cakisiyor; birlestirme yapilmadi, oturum acik:`);
    for (const f of c.conflicts.length ? c.conflicts : [c.error]) log('  ' + f);
    log(`  Coz: calisma agacinda (${wt}) git merge ${first.base}, cakismayi duzelt, commit at; sonra yeniden session end --id ${o.id} --merge.`);
    withProjectLock(coord, () => {
      const list = readSessions(coord);
      const s = list.find((x) => x.id === o.id);
      if (s) { s.mergeState = 'conflict'; writeSessions(coord, list); }
    });
    return 2;
  };

  // 1) Güncel iş dalını oturum dalına al: kapılar birleşmiş hâli sınar.
  let m = mergeInto(wt, first.base);
  if (!m.ok) return conflict(m);
  // 2) Kapılar (kilit dışında).
  if (!o.skipGates && runGates(first.worktree, log) !== 0) return 1;

  // 3) Birleştirme ve kayıt (kilit altında).
  return withProjectLock(coord, () => {
    const sessions = readSessions(coord);
    const s = pick(sessions);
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

    // 5) Temizlik: ağaç ve birleşmiş dal.
    const removed = removeWorktree(mainTop, wt);
    const deleted = gitIn(target, ['branch', '-q', '-d', s.branch]).status === 0;
    if (temp) removeWorktree(mainTop, temp.top);
    if (!removed) log(`[UYARI] Calisma agaci silinemedi: ${wt} (git worktree remove)`);
    if (!deleted) log(`[UYARI] Dal silinemedi: ${s.branch}`);

    const now = isoLocal();
    Object.assign(s, {
      status: 'closed', endedAt: now, heartbeatAt: now, summary, next, toAgent: o.toAgent ?? '', verification,
      merge: { into: s.base, commit: mergeSha, worktreeRemoved: removed, branchDeleted: deleted },
    });
    delete s.mergeState;
    s.stage = o.stage || (s.stage ? String(s.stage) : (verification ? 'verify' : 'build'));
    const started = Date.parse(s.startedAt);
    s.durationSec = Number.isNaN(started) ? 0 : Math.max(0, Math.floor((Date.now() - started) / 1000));
    s.changedFilesCount = 0;
    s.revision = mergeSha;
    writeSessions(coord, sessions);
    appendLog(coord, s);
    log(`[session] kapatildi: ${o.id}`);
    return 0;
  });
}

export function sessionCommand(root, action, o = {}, log = console.log) {
  action = String(action ?? '').toLowerCase();
  if (!ACTIONS.includes(action)) throw fail(`session: işlem şunlardan biri olmalı: ${ACTIONS.join(', ')}`, 2);
  if (o.stage && !STAGES.includes(o.stage)) throw fail(`session: --stage şunlardan biri olmalı: ${STAGES.join(', ')}`, 2);
  if (!existsSync(root)) throw fail(`Proje klasörü yok: ${root}`);
  const coord = coordRoot(root);
  mkdirSync(path.join(coord, '.agents/logs'), { recursive: true });
  if (action === 'end' && o.merge) return mergeAndEnd(root, coord, o, log);

  return withProjectLock(coord, () => {
    const sessions = readSessions(coord);
    const now = isoLocal();
    const active = (id) => sessions.find((s) => s.id === id && s.status === 'active');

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

        for (const s of sessions.filter((x) => x.status === 'active')) {
          const other = [].concat(s.scope ?? []).map(normalizeScope);
          if (!overlaps(list, other)) continue;
          const msg = `Kapsam cakismasi! Aktif oturum: ${s.id} (${s.agent}) -> kapsam: ${other.join(', ')}`;
          if (!o.force) { log(`[ENGEL] ${msg}`); return 1; }
          log(`[UYARI] --force ile gecildi: ${msg}`);
        }

        const id = `${stamp()}-${randomUUID().replace(/-/g, '')}`;
        const others = sessions.filter((x) => x.status === 'active');
        const iso = isolation(root, coord, { id, agent, sessions, others, source: handoffSource, isolate: o.isolate });
        let branch = iso?.branch ?? '-';
        if (!iso) {
          const b = currentBranch(root);
          if (b) branch = b;
        }
        sessions.push({
          id, agent, scope: list, branch, stage, fromHandoff: o.fromHandoff || '',
          ...(iso ? { worktree: iso.project, base: iso.base, isolated: true } : {}),
          startedAt: now, heartbeatAt: now, status: 'active', summary: '', next: '', endedAt: '',
        });
        writeSessions(coord, sessions);
        log(`[session] baslatildi: ${id} (agent=${agent}, kapsam=${list.join(', ')})`);
        if (iso) {
          log(`[session] calisma agaci: ${iso.project}`);
          log(`[session] dal: ${iso.branch} (taban ${iso.base}${iso.reused ? ', devirden devralindi' : ''}). Bu oturumun tum duzenlemeleri, checkpoint'leri ve kapilari bu agacta;`);
          log(`[session] bitince: session end --id ${id} --merge (dali ${iso.base} dalina --no-ff birlestirir, agaci siler).`);
        }
        log(id);
        return 0;
      }

      case 'heartbeat': {
        if (!o.id) throw fail('Heartbeat icin --id zorunludur.');
        const s = active(o.id);
        if (!s) throw fail(`Aktif oturum bulunamadi: ${o.id}`);
        s.heartbeatAt = now;
        if (o.stage) s.stage = o.stage;
        writeSessions(coord, sessions);
        log(`[session] heartbeat guncellendi: ${o.id}`);
        return 0;
      }

      case 'end': {
        if (!o.id) throw fail('End icin --id zorunludur.');
        const summary = o.summary ?? '', next = o.next ?? '', verification = o.verification ?? '';
        if (o.toAgent && (!summary.trim() || !next.trim())) throw fail('Hedef ajana devir için --summary ve --next zorunludur.');
        const s = active(o.id);
        if (!s) throw fail(`Aktif oturum bulunamadi: ${o.id}`);
        Object.assign(s, { status: 'closed', endedAt: now, heartbeatAt: now, summary, next, toAgent: o.toAgent ?? '', verification });
        s.stage = o.stage || (s.stage ? String(s.stage) : (verification ? 'verify' : 'build'));
        const started = Date.parse(s.startedAt);
        s.durationSec = Number.isNaN(started) ? 0 : Math.max(0, Math.floor((Date.now() - started) / 1000));
        const tree = sessionTree(s, coord);
        let changed = 0, revision = '';
        if (existsSync(tree) && repoInfo(tree)) {
          revision = git(tree, ['rev-parse', '--verify', '--quiet', 'HEAD']).stdout.trim();
          changed = git(tree, ['status', '--porcelain']).stdout.split(/\r?\n/).filter(Boolean).length;
        }
        s.changedFilesCount = changed;
        s.revision = revision;
        writeSessions(coord, sessions);
        appendLog(coord, s);
        log(`[session] kapatildi: ${o.id}`);
        if (!s.isolated) {
          const sharing = sessions.some((x) => x.status === 'active' && samePath(sessionTree(x, coord), coord));
          refreshIndex(coord, { sharing, log });
        }
        if (s.isolated) {
          log(`[session] dal ${s.branch} ve calisma agaci duruyor: ${s.worktree}`);
          log(`[session] devralan ayni agacta surer: session start --agent <ad> --from-handoff ${o.id}; birlestirme: devralip session end --id <yeni> --merge`);
        }
        return 0;
      }

      case 'release': {
        if (!o.id) throw fail('Release icin --id zorunludur.');
        const s = active(o.id);
        if (!s) throw fail(`Aktif oturum bulunamadi: ${o.id}`);
        Object.assign(s, { status: 'released', endedAt: now, summary: o.reason || 'manual release' });
        writeSessions(coord, sessions);
        appendLog(coord, s);
        log(`[session] serbest birakildi: ${o.id}`);
        if (s.isolated) log(`[session] dal ${s.branch} ve calisma agaci korundu (${s.worktree}); is gerekmiyorsa: git worktree remove <agac> ve git branch -D ${s.branch}`);
        return 0;
      }

      case 'redact': {
        let stateChanged = false;
        for (const r of sessions) if (protectRecord(r)) stateChanged = true;
        let logChanged = false;
        const logFile = files(coord).log;
        let lines = [];
        if (existsSync(logFile)) {
          lines = readFileSync(logFile, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/);
          if (lines.at(-1) === '') lines.pop();
          lines = lines.map((line) => {
            if (!line.trim()) return line;
            let r; try { r = JSON.parse(line); } catch { throw fail('Oturum geçmişinde geçersiz JSON satırı var. Geçmiş değiştirilmedi.'); }
            if (protectRecord(r)) { logChanged = true; return JSON.stringify(r); }
            return line;
          });
        }
        if (stateChanged) writeSessions(coord, sessions);
        if (logChanged) writeAtomic(logFile, lines.join(os.EOL) + os.EOL);
        log(`Devir kayıtları denetlendi. Oturum dosyası güncellendi: ${stateChanged ? 'True' : 'False'}. Geçmiş güncellendi: ${logChanged ? 'True' : 'False'}.`);
        return 0;
      }

      case 'list': {
        const staleHours = Number(o.staleHours ?? 4);
        log('--- Aktif Oturumlar ---');
        const act = sessions.filter((s) => s.status === 'active');
        if (!act.length) log('  (yok)');
        for (const s of act) {
          const stale = hoursSince(s.heartbeatAt) >= staleHours ? ' [BAYAT]' : '';
          const st = s.stage ? ` [${s.stage}]` : '';
          const wt = s.isolated ? ` | dal: ${s.branch} → ${s.base} | agac: ${s.worktree}` : '';
          log(`  - ${s.id} | ${s.agent}${st} | kapsam: ${[].concat(s.scope ?? []).join(', ')}${wt} | son: ${s.heartbeatAt}${stale}`);
        }
        const recent = sessions.filter((s) => s.status === 'closed').sort((a, b) => String(b.endedAt).localeCompare(String(a.endedAt))).slice(0, 5);
        for (const e of recent) {
          protectRecord(e);
          log(`  devir: ${e.id} | ${e.agent} → ${e.toAgent ?? ''} | ${e.summary ?? ''}`);
        }
        return 0;
      }

      case 'show': {
        if (!o.id) throw fail('Show için --id zorunludur.');
        const e = findClosed(coord, sessions, o.id);
        if (!e) throw fail(`Devir bulunamadı: ${o.id}`);
        protectRecord(e);
        log(JSON.stringify(e, null, 2));
        return 0;
      }
    }
    return 2;
  });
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
    });
  } catch (e) {
    console.error(`session: ${e.message}`);
    return e.exitCode ?? 1;
  }
}
