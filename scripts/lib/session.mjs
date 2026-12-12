// session.mjs — paralel ve sıralı ajan oturumlarının kaydı, kapsam kilidi ve devir (ADR 0015).
//
//   node scripts/kit.mjs session start --agent <ad> (--scope "a/,b.rs" | --scope-from <dosya> | --from-handoff <kimlik>)
//                                      [--stage plan|build|verify|review|release] [--force]
//   node scripts/kit.mjs session heartbeat --id <kimlik> [--stage ...]
//   node scripts/kit.mjs session end --id <kimlik> [--summary ".."] [--next ".."] [--to-agent <ad>] [--verification ".."]
//   node scripts/kit.mjs session release --id <kimlik> [--reason ".."]
//   node scripts/kit.mjs session list [--stale-hours 4] | show --id <kimlik> | redact
//
// Kayıt: .agents/sessions.json (aktif ve son oturumlar), .agents/logs/sessions.jsonl (kapanan her oturum).
// scripts/session.ps1 aynı komutları bu modüle devreden ince sarmalayıcıdır.
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isoLocal, readText, stamp, withProjectLock, writeAtomic } from './util.mjs';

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
const files = (root) => ({
  state: path.join(root, '.agents/sessions.json'),
  log: path.join(root, '.agents/logs/sessions.jsonl'),
});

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

export function sessionCommand(root, action, o = {}, log = console.log) {
  action = String(action ?? '').toLowerCase();
  if (!ACTIONS.includes(action)) throw fail(`session: işlem şunlardan biri olmalı: ${ACTIONS.join(', ')}`, 2);
  if (o.stage && !STAGES.includes(o.stage)) throw fail(`session: --stage şunlardan biri olmalı: ${STAGES.join(', ')}`, 2);
  if (!existsSync(root)) throw fail(`Proje klasörü yok: ${root}`);
  mkdirSync(path.join(root, '.agents/logs'), { recursive: true });

  return withProjectLock(root, () => {
    const sessions = readSessions(root);
    const now = isoLocal();
    const active = (id) => sessions.find((s) => s.id === id && s.status === 'active');

    switch (action) {
      case 'start': {
        const agent = String(o.agent ?? '').trim();
        if (!agent) throw fail('Start icin --agent zorunludur.');
        if (o.scope && o.scopeFrom) throw fail('--scope ile --scope-from birlikte kullanılamaz.');
        let scope = o.scopeFrom ? readPathList(o.scopeFrom) : (o.scope ? String(o.scope).split(',') : []);
        let stage = o.stage || 'plan';
        if (o.fromHandoff) {
          const source = findClosed(root, sessions, o.fromHandoff);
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

        let branch = '-';
        if (existsSync(path.join(root, '.git'))) {
          const b = git(root, ['symbolic-ref', '--quiet', '--short', 'HEAD']);
          if (b.status === 0 && b.stdout.trim()) branch = b.stdout.trim();
        }
        const id = `${stamp()}-${randomUUID().replace(/-/g, '')}`;
        sessions.push({
          id, agent, scope: list, branch, stage, fromHandoff: o.fromHandoff || '',
          startedAt: now, heartbeatAt: now, status: 'active', summary: '', next: '', endedAt: '',
        });
        writeSessions(root, sessions);
        log(`[session] baslatildi: ${id} (agent=${agent}, kapsam=${list.join(', ')})`);
        log(id);
        return 0;
      }

      case 'heartbeat': {
        if (!o.id) throw fail('Heartbeat icin --id zorunludur.');
        const s = active(o.id);
        if (!s) throw fail(`Aktif oturum bulunamadi: ${o.id}`);
        s.heartbeatAt = now;
        if (o.stage) s.stage = o.stage;
        writeSessions(root, sessions);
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
        let changed = 0, revision = '';
        if (existsSync(path.join(root, '.git'))) {
          revision = git(root, ['rev-parse', '--verify', '--quiet', 'HEAD']).stdout.trim();
          changed = git(root, ['status', '--porcelain']).stdout.split(/\r?\n/).filter(Boolean).length;
        }
        s.changedFilesCount = changed;
        s.revision = revision;
        writeSessions(root, sessions);
        appendLog(root, s);
        log(`[session] kapatildi: ${o.id}`);
        return 0;
      }

      case 'release': {
        if (!o.id) throw fail('Release icin --id zorunludur.');
        const s = active(o.id);
        if (!s) throw fail(`Aktif oturum bulunamadi: ${o.id}`);
        Object.assign(s, { status: 'released', endedAt: now, summary: o.reason || 'manual release' });
        writeSessions(root, sessions);
        appendLog(root, s);
        log(`[session] serbest birakildi: ${o.id}`);
        return 0;
      }

      case 'redact': {
        let stateChanged = false;
        for (const r of sessions) if (protectRecord(r)) stateChanged = true;
        let logChanged = false;
        const logFile = files(root).log;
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
        if (stateChanged) writeSessions(root, sessions);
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
          log(`  - ${s.id} | ${s.agent}${st} | kapsam: ${[].concat(s.scope ?? []).join(', ')} | son: ${s.heartbeatAt}${stale}`);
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
        const e = findClosed(root, sessions, o.id);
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
    });
  } catch (e) {
    console.error(`session: ${e.message}`);
    return e.exitCode ?? 1;
  }
}
