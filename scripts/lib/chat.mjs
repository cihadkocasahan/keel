// sohbet.mjs — sohbet kaydı (ADR 0036): ajan aracının tuttuğu ham kayıttan okunur döküm çıkarır, özet iskeleti açar.
//
//   node <bin>/keel.mjs chat save [--name <kisa-ad>] [--source <kayit.jsonl>] [--tz Europe/Istanbul]
//   node <bin>/keel.mjs chat list | check      (0 temiz, 2 bulgu)
//   node <bin>/keel.mjs chat new              özete işlenmemiş kullanıcı mesajları
//   node <bin>/keel.mjs chat processed [--reason "<özet neden değişmedi>"]   özet buraya kadar işlendi
//   node <bin>/keel.mjs chat hook              araç hook'u (Stop, PreCompact, SessionEnd): stdin JSON, çıktı yok, çıkış hep 0
//
// Özet  : docs/chats/<tarih>-<ad>-ozet.md — git'te, ajan yazar (skills/sohbet-kaydi/SKILL.md);
//         thin/attached projelerde state'e (.agentwork/chats) yazılır. Hook asla özet açmaz;
//         iskelet `chat save`/`close` sırasında oluşur. Var olan özet ezilmez.
// Döküm : .agentwork/chats/<tarih>-<ad>-dokum.md — yalnız bu bilgisayarda. Künyede `sohbet.dokum: "git"` ise
//         docs/chats/ altına yazılır.
// Aynı sohbet ikinci kez kaydedilince `<!-- sohbet:<kimlik> -->` işaretiyle bulunup aynı dosya yenilenir.
// Ara adım: her checkpoint dökümü yeniler (ADR 0038); oturum yarım kalsa da son commit'e kadar kayıtlıdır.
// KEEL_SOHBET=0 ham kaydı okumayı kapatır.
// Dökümde komut çıktısı, okunan dosya içeriği, iç not ve sistem iletisi yoktur; sır, e-posta, IP ve kullanıcı
// klasörü maskelenir. Desteklenen ham kayıt: Claude Code, Codex ve Devin (history_*.md). Diğer araçlarda yalnız özet iskeleti açılır.
// Hangi aracın hangi düzeyde kayıt tuttuğu: tools.mjs → TOOLS.chat ve .agents/adapters/<araç>.md
import { createHash, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOKEN_PATTERN } from './secrets.mjs';
import { maskSecrets, readSessions, sessionTree } from './session.mjs';
import { samePath } from './worktree.mjs';
import { loadLedger } from './instruction.mjs';
import { writeAtomic } from './util.mjs';
import { workPath, workRel } from './workspace.mjs';
import { cardFor } from './harness.mjs';
import { canonSub } from './aliases.mjs';
import { untrackedFiles } from './branch.mjs';

export const SUMMARY_DIR = 'docs/chats';
export const TODO = '(doldurulacak)';
const MARK = /<!--\s*sohbet:([\w-]+)\s*-->/;
const SECTIONS = [
  ['KONU', 'Konu ve akış', 'fikir nasıl başladı, nasıl değişti'],
  ['KARAR', 'Kararlar', 'yalnız kullanıcının verdiği ya da açıkça onayladığı'],
  ['ONERI', 'Öneriler', 'ajanın önerdiği, onaylanmamış'],
  ['VAZGECILEN', 'Vazgeçilenler', 'neden bırakıldığıyla'],
  ['ACIK', 'Açık sorular', 'cevabı kimde'],
  ['KALDIGIMIZ', 'Kaldığımız yer', 'sıradaki tek adım'],
];
const read = (p) => readFileSync(p, 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
const isDir = (p) => { try { return statSync(p).isDirectory(); } catch { return false; } };
const mdFiles = (dir) => (isDir(dir) ? readdirSync(dir).filter((f) => f.endsWith('.md')).sort().map((f) => path.join(dir, f)) : []);

const json = (p) => { try { return JSON.parse(read(p)); } catch { return null; } };
const hookFile = (root, name) => workPath(root, 'chats', name);

// ── Ham kaydı bulma ──
const projectsDir = (env) => path.join(env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'projects');
const slugOf = (dir) => path.resolve(dir).replace(/[^A-Za-z0-9]/g, '-');

// Oturum kimliği ortamdaysa kesin eşleşme aranır; yoksa yalnız bu klasörde açılmış en yeni kayıt kullanılır.
// Üst klasörde açılmış sohbet kimliksiz tahmin edilmez: başka projenin sohbetini kaydetme riski var.
export function findTranscript(root, env = process.env) {
  const base = projectsDir(env);
  if (env.KEEL_SOHBET === '0') return '';
  const id = String(env.CLAUDE_CODE_SESSION_ID ?? '').trim();
  if (/^[\w-]+$/.test(id)) {
    for (const d of isDir(base) ? readdirSync(base) : []) {
      const f = path.join(base, d, `${id}.jsonl`);
      if (existsSync(f)) return f;
    }
    return '';
  }
  const dir = isDir(base) ? readdirSync(base).find((d) => d.toLowerCase() === slugOf(root).toLowerCase()) : '';
  // Hook'un en son yazdığı kayıt: Codex gibi kimliğini ortama yazmayan araçta sohbet böyle bulunur.
  const last = json(hookFile(root, 'son-kayit.json'))?.path;
  const known = last && existsSync(last) ? [last] : [];
  if (!dir) return known[0] ?? findDevinTranscript(root, { env });
  return known.concat(readdirSync(path.join(base, dir)).filter((f) => f.endsWith('.jsonl')).map((f) => path.join(base, dir, f)))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0] ?? findDevinTranscript(root, { env });
}

// ── Ham kaydı okuma ──
const cleanUser = (t) => String(t ?? '')
  .replace(/<(system-reminder|artifact-view-context|local-command-stdout|local-command-caveat)\b[^>]*>[\s\S]*?<\/\1>/g, '')
  .replace(/<!-- attach -->/g, '').trim()
  .replace(/^(?:\[SYSTEM NOTIFICATION[\s\S]*|<task-notification>[\s\S]*)$/, '');
// Alt ajan raporu ham kayıtta kullanıcı satırı olarak durur; kullanıcının sözü sayılmaz.
const AGENT_MSG = /<agent-message\b[^>]*>([\s\S]*?)(?:<\/agent-message>|$)/g;
const textOf = (c) => (typeof c === 'string' ? c : (c ?? []).filter((b) => b?.type === 'text').map((b) => b.text).join('\n'));
const HIDDEN_TOOLS = new Set(['update_plan', 'wrap_up', 'ToolSearch', 'TodoWrite']);
const INTERIM = /has read this reply of yours: "([\s\S]*?)"\s*Treat/;

function* jsonLines(file) {
  // Kayıt yüzlerce MB olabilir; tek dizgeye alınmaz.
  const fd = openSync(file, 'r');
  try {
    const buf = Buffer.alloc(1 << 20);
    let rest = Buffer.alloc(0);
    for (let n; (n = readSync(fd, buf, 0, buf.length, null)) > 0;) {
      let cur = Buffer.concat([rest, buf.subarray(0, n)]);
      for (let i; (i = cur.indexOf(10)) >= 0;) { yield cur.subarray(0, i).toString('utf8'); cur = cur.subarray(i + 1); }
      rest = cur;
    }
    if (rest.length) yield rest.toString('utf8');
  } finally { closeSync(fd); }
}

// Aracı dosyanın ilk satırı söyler: Codex kaydı session_meta ile başlar.
export function readTranscript(file) {
  for (const l of jsonLines(file)) {
    if (!l.trim()) continue;
    let d = null;
    try { d = JSON.parse(l); } catch { /* ilk satır bozuksa Claude Code okuyucusu sayar */ }
    return d?.type === 'session_meta' ? readCodexTranscript(file) : readClaudeTranscript(file);
  }
  return { id: '', items: [], broken: 0 };
}

// Codex kaydı kararlı arayüz sayılmaz (resmî belge): mesaj çıkmazsa saveChat hata verir, sessiz geçmez.
export function readCodexTranscript(file) {
  const items = [];
  let acts = [];
  let broken = 0;
  let id = '';
  const flush = () => { if (acts.length) items.push({ who: 'işlem', acts }); acts = []; };
  for (const line of jsonLines(file)) {
    if (!line.trim()) continue;
    let d;
    try { d = JSON.parse(line); } catch { broken++; continue; }
    const p = d.payload ?? {};
    if (d.type === 'session_meta') id ||= String(p.session_id ?? p.id ?? '');
    if (d.type !== 'response_item') continue;
    if (/tool_call$|function_call$|shell_call$/.test(p.type ?? '')) { acts.push(String(p.name ?? p.type)); continue; }
    if (p.type !== 'message' || !['user', 'assistant'].includes(p.role)) continue;
    const kinds = p.internal_chat_message_metadata_passthrough?.content_item_kinds ?? [];
    // Aracın eklediği bağlam (AGENTS.md, ortam bilgisi) kullanıcı mesajı değildir.
    const own = (c, i) => p.role === 'assistant' || (kinds[i] ? kinds[i] === 'user.text' : !/^\s*(?:<[a-z_]+>|# AGENTS\.md)/.test(c.text ?? ''));
    const text = (p.content ?? []).filter((c, i) => c?.text && own(c, i)).map((c) => c.text).join('\n').trim();
    if (text) { flush(); items.push({ who: p.role === 'user' ? 'Kullanıcı' : 'Ajan', at: d.timestamp, text }); }
  }
  flush();
  return { id: id || path.basename(file, '.jsonl'), items, broken };
}

// ── Devin dökümü (history_*.md) ──
// Devin transcript_path vermez; kendi tam dökümünü %APPDATA%/devin/cli/summaries/history_<id>.md
// olarak "=== MESSAGE N - Rol ===" biçiminde yazar. Zaman damgası yok: dosyanın oluşturma anı + sıra
// numarasıyla kararlı sentetik damga üretilir (yeni mesajlar her zaman daha büyük `at` alır).
const devinSummariesDir = (env) => path.join(env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'devin', 'cli', 'summaries');
const DEVIN_DONE = 'devin-islenen.json';
const DEVIN_MAP = 'devin-oturum.json';
const DEVIN_WHO = { User: 'Kullanıcı', Assistant: 'Ajan' }; // System ve Tool (komut çıktısı) döküme girmez

// İstemci oturum kimliği (Devin session_id) yalnız eşleşme ipucudur; kanonik anahtar Keel oturumudur —
// istemci değişebilir, `.agents/sessions.json` kalıcıdır. Kayıt: { <istemci kimliği>: { file, root, keel, at } }.
const devinMap = (root) => json(hookFile(root, DEVIN_MAP)) ?? {};
function recordDevinSession(root, sessionId, file, keel) {
  if (!sessionId || !file) return;
  const map = devinMap(root);
  const prev = map[sessionId];
  map[sessionId] = { file, root: path.resolve(root), keel: keel || prev?.keel || '', at: new Date().toISOString() };
  const keys = Object.keys(map);
  for (const k of keys.slice(0, Math.max(0, keys.length - 100))) delete map[k];
  mkdirSync(path.dirname(hookFile(root, DEVIN_MAP)), { recursive: true });
  writeAtomic(hookFile(root, DEVIN_MAP), JSON.stringify(map, null, 2) + '\n');
}

// Bu ağaçta çalışan tek aktif Keel oturumu; birden çok ya da hiç yoksa '' (belirsiz — tahmin edilmez).
export function activeKeelSession(root) {
  let sessions = [];
  try { sessions = readSessions(root); } catch { return ''; }
  const active = sessions.filter((s) => s.status === 'active');
  const here = active.filter((s) => { const t = sessionTree(s, root); return t && samePath(t, root); });
  const pick = here.length === 1 ? here[0] : active.length === 1 ? active[0] : null;
  return pick?.id ?? '';
}

export function findDevinTranscript(root, { env = process.env, sessionId = '' } = {}) {
  const dir = devinSummariesDir(env);
  if (env.KEEL_SOHBET === '0' || !isDir(dir)) return '';
  const files = readdirSync(dir).filter((f) => /^history_[0-9a-f]+\.md$/i.test(f)).map((f) => path.join(dir, f))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  if (!files.length) return '';
  const done = new Set(json(hookFile(root, DEVIN_DONE)) ?? []);
  const last = json(hookFile(root, 'son-kayit.json'))?.path;
  if (last) done.add(last);
  // Doğrulanmış eşleşme haritası: hook'un önceki turlarında yazıldı. Ajan çalıştırdığı chat save'de
  // istemci kimliği yok; kanonik seçim aktif Keel oturumudur, o da yoksa en taze eşleşme.
  const map = devinMap(root);
  const mapped = Object.values(map).filter((e) => e?.file && existsSync(e.file) && samePath(e.root, root));
  if (sessionId) {
    const hit = map[sessionId];
    if (hit?.file && existsSync(hit.file)) return hit.file;
  } else if (mapped.length) {
    const keel = activeKeelSession(root);
    const own = keel ? mapped.filter((e) => e.keel === keel) : [];
    return (own.length ? own : mapped).sort((a, b) => statSync(b.file).mtimeMs - statSync(a.file).mtimeMs)[0].file;
  }
  // session_id UUID biçiminde gelir ("3f8d1c2a-…"); dosya adı 16 hex'tir — tireleri atıp ilk 16'ya bakılır.
  const hex = String(sessionId).replace(/[^0-9a-f]/gi, '').toLowerCase();
  if (hex.length >= 16) {
    const exact = path.join(dir, `history_${hex.slice(0, 16)}.md`);
    if (existsSync(exact) && !done.has(exact)) return exact;
  }
  // Dosya adı oturum kimliğiyle eşleşmeyebilir: proje yolunu anan en yeni işlenmemiş kayıt seçilir.
  const parts = path.resolve(root).split(/[\\/]/).filter(Boolean).slice(-2);
  if (parts.length < 2) return '';
  const needles = [`${parts[0]}/${parts[1]}`, `${parts[0]}\\${parts[1]}`];
  for (const f of files.slice(0, 15)) {
    if (done.has(f)) continue;
    let head = '';
    try { head = readFileSync(f, 'utf8').slice(0, 400 * 1024); } catch { continue; }
    if (needles.some((n) => head.includes(n))) return f;
  }
  return '';
}

const DEVIN_HEAD = /^=== MESSAGE \d+ - (\w+) ===\s*$/;
export function readDevinTranscript(file) {
  const st = statSync(file);
  const base = st.birthtimeMs || st.mtimeMs;
  const items = [];
  let role = '', buf = [], broken = 0, seq = 0;
  const flush = () => {
    const text = buf.join('\n').trim();
    buf = [];
    if (text && DEVIN_WHO[role]) items.push({ who: DEVIN_WHO[role], at: new Date(base + seq++ * 1000).toISOString(), text });
  };
  for (const line of readFileSync(file, 'utf8').replace(/\r\n/g, '\n').split('\n')) {
    const m = DEVIN_HEAD.exec(line);
    if (m) { flush(); role = m[1]; continue; }
    if (role) buf.push(line);
  }
  flush();
  return { id: `devin-${path.basename(file, '.md').replace(/^history_/, '')}`, items, broken };
}

// Kaynak dosyanın ilk satırı biçimi söyler: Devin dökümü '===' ile başlar, jsonl değil.
export function readChatSource(file) {
  const fd = openSync(file, 'r');
  try {
    const buf = Buffer.alloc(64);
    const n = readSync(fd, buf, 0, buf.length, 0);
    return buf.subarray(0, n).toString('utf8').startsWith('===') ? readDevinTranscript(file) : readTranscript(file);
  } finally { closeSync(fd); }
}

// Döner: { id, items: [{ who, at, text } | { who: 'işlem', acts }], broken }. broken: okunamayan satır sayısı.
export function readClaudeTranscript(file) {
  const items = [];
  const seen = new Set();
  let acts = [];
  let broken = 0;
  let id = path.basename(file, '.jsonl');
  const flush = () => { if (acts.length) items.push({ who: 'işlem', acts }); acts = []; };
  const say = (who, at, text) => { if (text) { flush(); items.push({ who, at, text }); } };
  const sayUser = (who, at, raw) => {
    const t = cleanUser(raw);
    say(who, at, t.replace(AGENT_MSG, '').trim());
    for (const m of t.matchAll(AGENT_MSG)) say('Alt ajan', at, m[1].trim());
  };
  for (const line of jsonLines(file)) {
    if (!line.trim()) continue;
    let d;
    try { d = JSON.parse(line); } catch { broken++; continue; }
    if (d.sessionId) id = String(d.sessionId);
    if (d.isCompactSummary) { flush(); items.push({ who: 'not', text: 'Sohbet uzadığı için araç önceki bölümü burada kendi içinde özetledi; konuşma kesintisiz sürdü.' }); continue; }
    if (d.isSidechain || d.isMeta) continue;
    const at = d.timestamp;
    if (d.type === 'user') sayUser('Kullanıcı', at, textOf(d.message?.content));
    else if (d.type === 'attachment') {
      const k = d.attachment ?? {};
      if (k.type === 'queued_command') sayUser('Kullanıcı (iş sürerken)', at, textOf(k.prompt));
      else if (k.type === 'hook_additional_context') {
        const c = typeof k.content === 'string' ? k.content : (k.content ?? []).map((x) => (typeof x === 'string' ? x : x?.text ?? '')).join('\n');
        const m = INTERIM.exec(c);
        if (m) say('Ajan (ara yanıt)', at, m[1].replace(/\\"/g, '"').trim());
      }
    } else if (d.type === 'assistant') {
      for (const b of Array.isArray(d.message?.content) ? d.message.content : []) {
        const key = `${d.message.id}|${b.id ?? ''}|${b.type}|${b.text ?? ''}`;
        if (seen.has(key)) continue;
        seen.add(key);
        if (b.type === 'text') say('Ajan', at, String(b.text).trim());
        else if (b.type === 'tool_use') {
          const name = String(b.name).split('__').at(-1);
          if (HIDDEN_TOOLS.has(name)) continue;
          const i = b.input ?? {};
          acts.push([name, String(i.description ?? i.caption ?? i.file_path ?? i.pattern ?? i.title ?? i.skill ?? '').split('\n')[0]].filter(Boolean).join(': '));
        }
      }
    }
  }
  flush();
  return { id, items, broken };
}

// ── Gizleme ──
const PEM = /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g;
export function maskChat(text) {
  return maskSecrets(String(text).replace(PEM, '[gizlendi]').replace(TOKEN_PATTERN, '[gizlendi]'), { prose: true })
    .replace(/(?<![\w.+-])[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[e-posta]')
    .replace(/(?<![\d.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\d.])/g, (ip) => (/^(127\.0\.0\.1|0\.0\.0\.0)$/.test(ip) ? ip : '[ip]'))
    .replace(/([A-Za-z]:[\\/]+Users[\\/]+|\/(?:home|Users)\/)[^\\/\s"'`)]+/g, '$1[kullanıcı]');
}

// ── Yazma ──
const stamp = (at, tz) => {
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return '';
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
};
// Göreli bağlantı döküm klasöründen kırık görünür (verify R09): düz yazıya çevrilir. Kod bloğuna dokunulmaz.
const plainLinks = (t) => t.split(/(```[\s\S]*?(?:```|$))/).map((s, i) => (i % 2 ? s : s.replace(/\[([^\]\n]+)\]\((?!https?:|mailto:)([^)\n]+)\)/g, '$1 (`$2`)'))).join('');
export const renderItem = (x, tz) => {
  if (x.who === 'not') return `*(${x.text})*`;
  if (x.who === 'işlem') return `<details><summary>Yapılan işlemler (${x.acts.length})</summary>\n\n${x.acts.map((a) => `- ${maskChat(a)}`).join('\n')}\n\n</details>`;
  return `## ${x.who} · ${stamp(x.at, tz)}\n\n${plainLinks(maskChat(x.text))}`;
};

export function renderTranscript({ id, items, oturum = '' }, tz) {
  return `<!-- sohbet:${id} -->
# Sohbetin tam dökümü

Bütün mesajlar, sırasıyla. Saat dilimi: ${tz}. Dökümde olmayanlar: komut çıktıları, okunan dosyaların içeriği,
ajanın iç notları ve sistem iletileri. Sır, e-posta, IP ve kullanıcı klasörü maskelendi.${oturum ? `\n\nKeel oturumu: ${oturum}` : ''}

${items.map((x) => renderItem(x, tz)).join('\n\n')}
`;
}

// Özet daima docs/chats'e (git'te commit'lenen kayıt) gider; tek istisna thin/attached
// projelerdir — repo ayak izi sıfır kalır, özet state'e (.agentwork/chats) yazılır.
// `sohbet.dokum` bayrağı yalnız ham dökümü ilgilendirir, özet konumunu belirlemez.
const summaryDirs = (root) => [...new Set([path.join(root, SUMMARY_DIR), workPath(root, 'chats')])];
const allSummaries = (root) => summaryDirs(root).flatMap(mdFiles);
const summaryDirFor = (root) => ['thin', 'attached'].includes(String(card(root)?.profile ?? '')) ? workPath(root, 'chats') : path.join(root, SUMMARY_DIR);

function summarySkeleton({ id, title, dumpRel, tids, oturum = '' }) {
  return `<!-- sohbet:${id} -->
# Sohbet özeti — ${title}

- **Tam döküm:** ${dumpRel ? `\`${dumpRel}\`` : 'yok (bu aracın ham kaydı okunamıyor)'}
- **Talimatlar:** ${tids.length ? tids.join(', ') : 'yok'}${oturum ? `\n- **Keel oturumu:** ${oturum}` : ''}

${SECTIONS.map(([k, h, hint], i) => `## ${i + 1}. ${h}\n<!-- @id:${k} @required:true -->\n${TODO} — ${hint}\n<!-- @end -->`).join('\n\n')}
`;
}

const card = (root) => cardFor(root) || {};
const markOf = (file) => MARK.exec(read(file).slice(0, 400))?.[1] ?? '';
const isDump = (file) => /^# Sohbetin tam dökümü/m.test(read(file).slice(0, 600));
const slug = (s) => String(s).toLocaleLowerCase('tr-TR').replace(/[çğıöşü]/g, (c) => 'cgiosu'['çğıöşü'.indexOf(c)]).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);

export function saveChat(root, { name = '', source = '', tz = 'Europe/Istanbul', env = process.env, summary = true, local = false } = {}) {
  const file = source ? path.resolve(source) : findTranscript(root, env);
  if (source && !existsSync(file)) return { error: `ham kayıt yok: ${file}` };
  const chat = file ? readChatSource(file) : null;
  const talk = chat?.items.filter((x) => x.at) ?? [];
  if (file && !talk.length) return { error: `ham kayıtta mesaj bulunamadı: ${path.basename(file)}` };
  const date = (talk.length ? stamp(talk[0].at, tz) : stamp(Date.now(), tz)).slice(0, 10);
  const id = chat?.id ?? `${date}-${slug(name) || 'sohbet'}`;
  const base = `${date}-${slug(name) || id.slice(0, 8)}`;
  const toGit = !local && card(root)?.sohbet?.dokum === 'git';
  const oturum = chat ? activeKeelSession(root) : '';
  const out = { id, users: talk.filter((x) => x.who.startsWith('Kullanıcı')).length, agents: talk.filter((x) => x.who.startsWith('Ajan')).length, broken: chat?.broken ?? 0, dump: '', summary: '', created: false };

  if (chat) {
    const dir = toGit ? path.join(root, SUMMARY_DIR) : workPath(root, 'chats');
    const old = mdFiles(dir).find((f) => isDump(f) && markOf(f) === id);
    const target = old ?? path.join(dir, `${base}-dokum.md`);
    mkdirSync(dir, { recursive: true });
    writeAtomic(target, renderTranscript({ ...chat, oturum }, tz));
    out.dump = path.relative(root, target).split(path.sep).join('/');
    // Yazılan dosya geri okunur: her mesaj sırasıyla yerinde mi?
    const back = read(target);
    let pos = 0;
    out.missing = talk.filter((x) => { const i = back.indexOf(renderItem(x, tz).replace(/\r\n/g, '\n'), pos); if (i < 0) return true; pos = i; return false; }).length;
  }
  if (!summary) return out;
  const dir = summaryDirFor(root);
  // Tekilleştirme hedef klasör içinde: eski konumda kalan aynı-işaretli özet varsa ona dokunulur.
  const old = mdFiles(dir).find((f) => !isDump(f) && markOf(f) === id);
  const target = old ?? path.join(dir, `${base}-ozet.md`);
  if (!old && !existsSync(target)) {
    mkdirSync(dir, { recursive: true });
    const tids = loadLedger(root).filter((e) => e.date >= date).map((e) => e.id);
    writeFileSync(target, summarySkeleton({ id, title: name || date, dumpRel: out.dump, tids, oturum }));
    out.created = true;
  }
  out.summary = path.relative(root, target).split(path.sep).join('/');
  return out;
}

export function chatProblems(root) {
  const problems = [];
  // Sahibi henüz doldurmamış iskeletler (git'te izlenmeyen -ozet.md) taslaktır; başka
  // oturumların close/verify kapısını bloke etmesin diye sayılmaz. Commit'lenip TODO
  // kalan özet gerçek bulgudur.
  const drafts = untrackedFiles(root, SUMMARY_DIR);
  for (const f of mdFiles(path.join(root, SUMMARY_DIR))) {
    if (isDump(f) || !markOf(f)) continue;
    if (drafts.has(f) && f.endsWith('-ozet.md')) continue;
    const text = read(f);
    const rel = path.relative(root, f).split(path.sep).join('/');
    const n = text.split(TODO).length - 1;
    if (n) problems.push(`${rel}: ${n} bölüm yazılmamış (${TODO})`);
  }
  return problems;
}

// ── Özet güncel mi? ──
// Özetteki `<!-- islendi:<zaman> <iz> -->` son işlenen kullanıcı mesajını ve o andaki metnin izini tutar.
const DONE = /\n?<!--\s*islendi:(\S+)\s+(\w+)\s*-->/;
const bodyHash = (t) => createHash('sha256').update(t.replace(DONE, '').trim()).digest('hex').slice(0, 12);

// Bu sohbetin özeti varsa { file, rel, pending, last }; ham kayıt ya da özet yoksa null.
export function pendingMessages(root, { env = process.env, source = '' } = {}) {
  const src = source || findTranscript(root, env);
  if (!src || !existsSync(src)) return null;
  const chat = readChatSource(src);
  const file = allSummaries(root).find((f) => !isDump(f) && markOf(f) === chat.id);
  // Araç komutu (/compact) ve kesme bildirimi konuşma değildir. Dosya sırası zaman sırası olmayabilir.
  const users = chat.items.filter((x) => x.at && x.who.startsWith('Kullanıcı') && !/^\s*(<(command-|local-command)|\[Request interrupted)/.test(x.text));
  if (!file) return users.length ? { file: null, rel: '(özet yok)', pending: users, last: users.at(-1)?.at ?? '' } : null;
  const after = DONE.exec(read(file))?.[1] ?? '';
  return { file, rel: path.relative(root, file).split(path.sep).join('/'), pending: users.filter((x) => x.at > after), last: users.reduce((m, x) => (x.at > m ? x.at : m), after) };
}

export function staleSummary(root, opts = {}) {
  const p = pendingMessages(root, opts);
  return p?.pending.length ? [`${p.rel}: ${p.pending.length} kullanıcı mesajı özete işlenmemiş (keel.mjs chat new; özeti güncelle, sonra chat processed)`] : [];
}

function markProcessed(root, { env, source, neden }) {
  const p = pendingMessages(root, { env, source });
  if (!p?.file) return { error: 'bu sohbetin özeti ya da ham kaydı yok (önce chat save)' };
  const text = read(p.file);
  if (text.includes(TODO)) return { error: `${p.rel}: yazılmamış bölüm var` };
  const old = DONE.exec(text);
  if (p.pending.length && old && old[2] === bodyHash(text) && !neden) return { error: `${p.pending.length} yeni mesaj var ama özet değişmedi; özeti güncelle ya da --reason "<neden>"` };
  const body = text.replace(DONE, '');
  writeAtomic(p.file, body.replace(MARK, (m) => `${m}\n<!-- islendi:${p.last} ${bodyHash(body)} -->`));
  return { rel: p.rel, count: p.pending.length };
}

// ── Araç hook'u ──
// Konuşmayı hiçbir koşulda durdurmaz: çıktı yazmaz, hatayı dosyaya bırakır, açılış raporu gösterir.
const BIG = 50 * 1024 * 1024;
export function chatHook(root, input, env = process.env) {
  if (env.KEEL_SOHBET === '0') return;
  let src = String(input?.transcript_path ?? '');
  const devin = !src;
  const event = String(input?.hook_event_name ?? input?.hookEventName ?? '');
  const sid = String(input?.session_id ?? input?.sessionId ?? '');
  // Devin hook'u transcript_path vermez; payload'daki session_id ve proje yolu history_*.md'de aranır.
  if (devin) {
    src = findDevinTranscript(root, { env, sessionId: sid });
    if (sid && src) recordDevinSession(root, sid, src, activeKeelSession(root));
    // Devin dosyası her turda yeniden yazılır: Stop'ta yalnız eşleşme tazelenir, döküm oturum sonunda alınır.
    if (event && event !== 'SessionEnd' && event !== 'PreCompact') return;
  }
  if (!src) return;
  const last = hookFile(root, 'son-kayit.json');
  const failed = hookFile(root, 'son-hata.json');
  try {
    // Çok büyük kayıt her yanıtta baştan okunmaz; oturum sonu ve sıkıştırma öncesi yine yazılır.
    if (input?.hook_event_name === 'Stop' && existsSync(src) && existsSync(last) && statSync(src).size > BIG && Date.now() - statSync(last).mtimeMs < 300000) return;
    // Hook yalnız döküm yazar; özet iskeletini close/chat save açar — sahibi doldurmadan
    // docs/chats'te TODO'lu taslak birikip başka oturumların kapılarını bloklamasın (Q-097).
    const r = saveChat(root, { source: src, env, summary: false, local: true });
    if (r.error || r.missing) throw new Error(r.error ?? `${r.missing} mesaj dökümde yok`);
    writeAtomic(last, JSON.stringify({ id: r.id, path: src }) + '\n');
    if (devin) {
      const done = new Set(json(hookFile(root, DEVIN_DONE)) ?? []);
      done.add(src);
      writeAtomic(hookFile(root, DEVIN_DONE), JSON.stringify([...done].slice(-50)) + '\n');
    }
    rmSync(failed, { force: true });
  } catch (e) {
    try { mkdirSync(path.dirname(failed), { recursive: true }); writeFileSync(failed, JSON.stringify({ at: new Date().toISOString(), error: e.message }) + '\n'); } catch { /* yazılamayan klasör */ }
  }
}
export const chatHookError = (root) => json(hookFile(root, 'son-hata.json'))?.error ?? '';

// Açılış raporu: devralan ajanın okuyacağı son özet (ada göre değil, sohbet tarihine göre: ad tarihle başlar).
export function latestSummary(root) {
  const all = allSummaries(root).filter((f) => !isDump(f) && markOf(f));
  const last = all.sort((a, b) => statSync(a).mtimeMs - statSync(b).mtimeMs).at(-1);
  return last ? path.relative(root, last).split(path.sep).join('/') : '';
}

export function runSohbetCli({ root, _ = [], ad = '', kaynak = '', tz = '', neden = '', input, bg = false, payload = '', json = false, env = process.env, log = console.log, err = console.error, name, source, reason } = {}) {
  // Kanonik adlar İngilizce; Türkçe adlar takma ad (Q-057).
  const cmd = canonSub('chat', _[0] ?? 'list');
  if (name !== undefined && ad === '') ad = name;
  if (source !== undefined && kaynak === '') kaynak = source;
  if (reason !== undefined && neden === '') neden = reason;
  if (cmd === 'save') {
    let r;
    try { r = saveChat(root, { name: ad, source: kaynak, tz: tz || 'Europe/Istanbul', env }); }
    catch (e) { r = { error: e.message }; }
    if (r.error) { err(`chat save: ${r.error}`); return 2; }
    if (json) log(JSON.stringify(r, null, 2));
    else {
      if (r.dump) log(`döküm: ${r.dump} (${r.users} kullanıcı, ${r.agents} ajan mesajı)${r.dump.startsWith('.agentwork/') ? ' — yalnız bu bilgisayarda' : ''}`);
      else log('döküm: yok — bu aracın ham kaydı bulunamadı; yalnız özet yazılır (Claude Code ya da Codex kaydı için --source <dosya>)');
      if (r.broken) log(`  [UYARI] ham kayıtta okunamayan ${r.broken} satır atlandı`);
      if (r.missing) log(`  [HATA] ${r.missing} mesaj dökümde yok`);
      log(`özet: ${r.summary}${r.created ? ' — iskelet açıldı, skills/sohbet-kaydi/SKILL.md adımlarıyla doldur' : ' — duruyor; yeni konuşmayı ekle'}`);
    }
    return r.missing ? 2 : 0;
  }
  if (cmd === 'hook') {
    let data = input;
    if (data === undefined && !process.stdin.isTTY) { try { data = JSON.parse(readFileSync(0, 'utf8').replace(/^\uFEFF/, '')); } catch { /* stdin yok */ } }
    if (bg) {
      try {
        const tmp = workPath(root, 'tmp', `chat-hook-${randomUUID().slice(0, 8)}.json`);
        mkdirSync(path.dirname(tmp), { recursive: true });
        writeFileSync(tmp, JSON.stringify(data ?? {}), 'utf8');
        const cli = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../keel.mjs');
        const child = spawn(process.execPath, [cli, 'chat', 'hook-run', '--root', root, '--payload', tmp], {
          detached: true, stdio: 'ignore', windowsHide: true, env,
        });
        child.unref();
      } catch { /* arka plan başlatılamasa bile konuşmayı durdurmaz */ }
      return 0;
    }
    chatHook(root, data, env);
    return 0;
  }
  if (cmd === 'hook-run') {
    let data = {};
    if (payload && existsSync(payload)) {
      try { data = JSON.parse(readFileSync(payload, 'utf8').replace(/^\uFEFF/, '')); } catch { /* bozuk payload */ }
      try { rmSync(payload, { force: true }); } catch { /* ignore */ }
    }
    chatHook(root, data, env);
    return 0;
  }
  if (cmd === 'new') {
    const p = pendingMessages(root, { env, source: kaynak });
    if (!p) { log('chat new: bu sohbetin özeti ya da ham kaydı yok'); return 0; }
    for (const x of p.pending) { const t = maskChat(x.text).replace(/\s+/g, ' '); log(`  ${stamp(x.at, tz || 'Europe/Istanbul').slice(11)} ${t.slice(0, 400)}${t.length > 400 ? ' …' : ''}`); }
    log(`${p.rel}: ${p.pending.length} işlenmemiş mesaj`);
    return 0;
  }
  if (cmd === 'processed') {
    const r = markProcessed(root, { env, source: kaynak, neden });
    if (r.error) { err(`chat processed: ${r.error}`); return 2; }
    log(`${r.rel}: ${r.count} mesaj işlendi sayıldı${neden ? ` (özet değişmedi: ${neden})` : ''}`);
    return 0;
  }
  if (cmd === 'check') {
    const p = [...chatProblems(root), ...staleSummary(root, { env })];
    for (const x of p) log(`  [SOHBET] ${x}`);
    log(p.length ? `chat check: ${p.length} bulgu` : 'chat check: TAMAM');
    return p.length ? 2 : 0;
  }
  if (cmd === 'list') {
    const all = [...mdFiles(path.join(root, SUMMARY_DIR)), ...mdFiles(workPath(root, 'chats'))].filter(markOf);
    for (const f of all) log(`  ${isDump(f) ? 'döküm' : 'özet '} ${path.relative(root, f).split(path.sep).join('/')}`);
    if (!all.length) log(`  (kayıt yok) — ${SUMMARY_DIR}/, ${workRel('chats')}/`);
    return 0;
  }
  err(`chat: bilinmeyen alt komut: ${cmd} (save | new | processed | list | check | hook)`);
  return 2;
}
