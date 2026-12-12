// queue.mjs — iş sırası (ADR 0023). Odak kilidinin (R9) kalıcı kaydı: tek aktif iş, öncelikli sıra,
// arada söylenip "zamanı gelince bakılacak" işler ve son bitenler `.agents/queue.md` dosyasında durur.
// Dosya insan okur ve elle düzenleyebilir; komut yalnız satır biçimini korur:
//   - [P1] iş metni · eklendi 2026-12-12 · not: ...
//   - [?] arada söylenen · eklendi 2026-12-12
//   - [x] biten iş · bitti 2026-12-12
//   - [-] bırakılan iş · bırakıldı 2026-12-12 · neden: ...
//
//   node <bin>/kit.mjs queue [list] [--json]
//   node <bin>/kit.mjs queue add "<iş>" [--p P0|P1|P2] [--later] [--note "<not>"]
//   node <bin>/kit.mjs queue start [<n>] [--force]
//   node <bin>/kit.mjs queue done [<n>] [--note "<not>"]
//   node <bin>/kit.mjs queue prio <n> <P0|P1|P2|?>
//   node <bin>/kit.mjs queue move <n> <yeni-sıra>
//   node <bin>/kit.mjs queue drop <n> [--note "<neden>"]
//   node <bin>/kit.mjs queue import        (.agents/user-profile.md → Bekleyen Kuyruk satırlarını taşır)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const QUEUE_PATH = '.agents/queue.md';
const PROFILE_PATH = '.agents/user-profile.md';
const SECTIONS = ['Aktif', 'Sırada', 'Değerlendirilecek', 'Bitti'];
const KEYS = ['eklendi', 'başladı', 'bitti', 'bırakıldı', 'not', 'neden', 'duraklatıldı'];
const PRIOS = ['P0', 'P1', 'P2'];
const DONE_KEEP = 20;

const today = () => new Date().toISOString().slice(0, 10);
const read = (p) => readFileSync(p, 'utf8').replace(/^﻿/, '');
const rank = (p) => (PRIOS.includes(p) ? PRIOS.indexOf(p) : 9);
// Satır ayırıcısı ' · ' metin içinde kalmasın: not ve neden alanı tek parça okunur.
const clean = (s) => s.replace(/\s+·\s+/g, ' - ').replace(/\s+/g, ' ').trim();
const norm = (s) => s.trim().toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ');

function header(bin) {
  return [
    '# İş sırası',
    '',
    `> Odak ve öncelik kaydı (ADR 0023, \`skills/odak-sira/SKILL.md\`). Komut: \`node ${bin}/kit.mjs queue\`.`,
    '> Elle de düzenlenebilir; satır biçimi: `- [P1] iş · eklendi 2026-12-12`. Tek aktif iş; yeni istek sıraya girer, aktif bitmeden ona geçilmez (R9).',
    '',
  ];
}

const COMMENTS = {
  Aktif: '<!-- tek iş; doğrulanıp bitmeden başka konuya geçilmez -->',
  Sırada: '<!-- öncelik P0 > P1 > P2; her iş bitince sırayı mevcut duruma göre yeniden düzenle -->',
  Değerlendirilecek: '<!-- arada söylenenler: zamanı gelince sıraya al ya da gerekçeyle bırak -->',
  Bitti: `<!-- son ${DONE_KEEP} -->`,
};

export function parseItem(line) {
  const m = /^\s*[-*]\s+\[(P[0-2]|\?|x|X|-)\]\s+(.*\S)\s*$/.exec(line);
  if (!m) return null;
  const tag = m[1].toUpperCase();
  const item = { prio: '', state: 'open', text: '', meta: {} };
  if (tag === 'X') item.state = 'done';
  else if (tag === '-') item.state = 'dropped';
  else item.prio = tag;
  const text = [];
  for (const seg of m[2].split(' · ')) {
    const kv = new RegExp(`^(${KEYS.join('|')})[: ]\\s*(.+)$`).exec(seg.trim());
    if (kv && text.length) item.meta[kv[1]] = kv[2].trim();
    else text.push(seg);
  }
  item.text = text.join(' · ').trim();
  return item;
}

export function formatItem(it) {
  const tag = it.state === 'done' ? 'x' : it.state === 'dropped' ? '-' : it.prio || 'P1';
  const meta = KEYS.filter((k) => it.meta[k]).map((k) => `${k} ${it.meta[k]}`.replace(/^(not|neden) /, '$1: '));
  return `- [${tag}] ${[it.text, ...meta].join(' · ')}`;
}

export function parseQueue(text) {
  const q = { head: [], sections: Object.fromEntries(SECTIONS.map((s) => [s, { items: [], extra: [] }])) };
  let cur = null;
  for (const line of text.split(/\r?\n/)) {
    const h = /^##\s+(.+?)\s*$/.exec(line);
    if (h) { cur = SECTIONS.find((s) => norm(s) === norm(h[1])) ?? null; if (!cur) q.head.push(line); continue; }
    if (!cur) { q.head.push(line); continue; }
    const it = parseItem(line);
    if (it) {
      // Yanlış bölüme yazılmış satırı durumuna göre yerine koy.
      const sec = it.state !== 'open' ? 'Bitti' : it.prio === '?' && cur !== 'Aktif' ? 'Değerlendirilecek' : cur === 'Bitti' ? 'Sırada' : cur;
      q.sections[sec].items.push(it);
    } else if (line.trim() && !/^<!--.*-->$/.test(line.trim())) q.sections[cur].extra.push(line);
  }
  while (q.head.length && !q.head[q.head.length - 1].trim()) q.head.pop();
  return q;
}

export function formatQueue(q, bin) {
  const out = q.head.length ? [...q.head, ''] : header(bin);
  for (const s of SECTIONS) {
    out.push(`## ${s}`, '', COMMENTS[s]);
    const items = s === 'Bitti' ? q.sections[s].items.slice(0, DONE_KEEP) : q.sections[s].items;
    for (const it of items) out.push(formatItem(it));
    for (const l of q.sections[s].extra) out.push(l);
    out.push('');
  }
  return out.join('\n');
}

export function loadQueue(root) {
  const p = path.join(root, QUEUE_PATH);
  return existsSync(p) ? parseQueue(read(p)) : parseQueue('');
}

function saveQueue(root, q) {
  const p = path.join(root, QUEUE_PATH);
  mkdirSync(path.dirname(p), { recursive: true });
  const eol = existsSync(p) && read(p).includes('\r\n') ? '\r\n' : '\n';
  writeFileSync(p, formatQueue(q, binOf(root)).replace(/\n/g, eol));
}

export function binOf(root) {
  return existsSync(path.join(root, '.agents/bin/kit.mjs')) ? '.agents/bin' : 'scripts';
}

// Sırada + Değerlendirilecek tek numara dizisi: 1..n sırada, n+1.. değerlendirilecek.
function numbered(q) {
  return [...q.sections['Sırada'].items.map((it) => ({ it, sec: 'Sırada' })), ...q.sections['Değerlendirilecek'].items.map((it) => ({ it, sec: 'Değerlendirilecek' }))];
}

function take(q, n) {
  const list = numbered(q);
  const i = Number(n) - 1;
  if (!Number.isInteger(i) || i < 0 || i >= list.length) return null;
  const { it, sec } = list[i];
  q.sections[sec].items.splice(q.sections[sec].items.indexOf(it), 1);
  return { it, sec };
}

// Öncelikli ekleme: aynı ya da daha yüksek öncelikli son işin arkasına (aynı öncelikte eklenme sırası).
function insertByPrio(items, it) {
  let at = 0;
  for (let i = 0; i < items.length; i++) if (rank(items[i].prio) <= rank(it.prio)) at = i + 1;
  items.splice(at, 0, it);
}

function place(q, it) {
  if (it.prio === '?') q.sections['Değerlendirilecek'].items.push(it);
  else insertByPrio(q.sections['Sırada'].items, it);
}

export function addItem(q, text, { prio = 'P1', note = '', date = today() } = {}) {
  const t = String(text ?? '').trim();
  if (!t) return { error: 'iş metni boş' };
  const all = [...q.sections['Aktif'].items, ...numbered(q).map((x) => x.it)];
  const dup = all.find((it) => norm(it.text) === norm(t));
  if (dup) return { duplicate: dup };
  const it = { prio, state: 'open', text: t, meta: { eklendi: date, ...(note ? { not: clean(note) } : {}) } };
  place(q, it);
  return { item: it };
}

export function queueSummary(root) {
  const exists = existsSync(path.join(root, QUEUE_PATH));
  const q = loadQueue(root);
  const active = q.sections['Aktif'].items[0] ?? null;
  const queued = q.sections['Sırada'].items;
  const later = q.sections['Değerlendirilecek'].items;
  return { exists, active, queued: queued.length, first: queued[0] ?? null, later: later.length, legacy: legacyItems(root).length };
}

export function formatSummary(s, { bin = 'scripts', skill = false } = {}) {
  const ref = skill ? ' (skills/odak-sira/SKILL.md)' : '';
  if (!s.active && !s.queued && !s.later) {
    const legacy = s.legacy ? `; ${PROFILE_PATH} → Bekleyen Kuyruk'ta ${s.legacy} iş: node ${bin}/kit.mjs queue import` : '';
    return `İş sırası: boş — yeni istek gelince node ${bin}/kit.mjs queue add "<iş>"${legacy}${ref}`;
  }
  const parts = [s.active ? `aktif [${s.active.prio}] ${s.active.text}` : 'aktif yok'];
  if (s.queued) parts.push(`sırada ${s.queued} (ilk: [${s.first.prio}] ${s.first.text})`);
  if (s.later) parts.push(`değerlendirilecek ${s.later}`);
  return `İş sırası: ${parts.join(' · ')} — aktif bitmeden yeni konuya geçme; node ${bin}/kit.mjs queue${ref}`;
}

// Eski düzen: kural metni kuyruğu .agents/user-profile.md → "Bekleyen Kuyruk" bölümüne yazdırıyordu.
const LEGACY = /^##[ \t]+(?:\d+\.[ \t]*)?Bekleyen Kuyruk[^\n]*\n?([\s\S]*?)(?=^##[ \t]|(?![\s\S]))/m;
export const LEGACY_POINTER = '- İş sırası artık `.agents/queue.md` dosyasında (`kit.mjs queue`, ADR 0023).';

function legacySection(text) {
  const m = LEGACY.exec(text);
  if (!m) return null;
  const end = m.index + m[0].length;
  return { start: end - m[1].length, end, body: m[1] };
}

export function legacyItems(root) {
  const p = path.join(root, PROFILE_PATH);
  if (!existsSync(p)) return [];
  const sec = legacySection(read(p));
  if (!sec) return [];
  return sec.body.split(/\r?\n/).map((l) => l.trim()).filter((l) => /^[-*]\s+/.test(l))
    .map((l) => l.replace(/^[-*]\s+/, ''))
    .filter((l) => !/^\*\(boş\)\*$/.test(l) && !/\.agents\/queue\.md/.test(l) && !/^(\*\*)?\[KUYRUK\](\*\*)?\s*`\(/.test(l))
    .map((l) => {
      const m = /^(?:\*\*)?\[(P[0-2]|KUYRUK)\](?:\*\*)?\s*(.*)$/.exec(l);
      const prio = m && m[1] !== 'KUYRUK' ? m[1] : 'P1';
      const text = (m ? m[2] : l).replace(/^`(.*)`$/, '$1').trim();
      return { prio, text };
    })
    .filter((x) => x.text);
}

// Eski kuyruk satırlarını sıraya taşır, bölümün yerine işaret satırı koyar. Kayıpsız ve tekrar çalıştırılabilir.
export function importLegacy(root, { dryRun = false, date = today() } = {}) {
  const items = legacyItems(root);
  const p = path.join(root, PROFILE_PATH);
  if (!existsSync(p)) return { moved: 0, files: [] };
  const text = read(p);
  const sec = legacySection(text);
  if (!sec) return { moved: 0, files: [] };
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const pointerOnly = sec.body.split(/\r?\n/).filter((l) => l.trim()).every((l) => l.includes('.agents/queue.md'));
  if (pointerOnly) return { moved: 0, files: [] };
  const files = [PROFILE_PATH];
  let moved = 0;
  if (items.length) {
    const q = loadQueue(root);
    for (const it of items) if (addItem(q, it.text, { prio: it.prio, date, note: 'user-profile kuyruğundan' }).item) moved++;
    if (!dryRun) saveQueue(root, q);
    files.unshift(QUEUE_PATH);
  }
  if (!dryRun) writeFileSync(p, text.slice(0, sec.start) + LEGACY_POINTER + eol + (sec.end < text.length ? eol : '') + text.slice(sec.end));
  return { moved, files };
}

function show(q, log) {
  const a = q.sections['Aktif'].items;
  log(`Aktif: ${a.length ? a.map((it) => `[${it.prio}] ${it.text}${it.meta.başladı ? ` (başladı ${it.meta.başladı})` : ''}`).join(' | ') : 'yok'}`);
  const list = numbered(q);
  const queued = list.filter((x) => x.sec === 'Sırada');
  const later = list.filter((x) => x.sec === 'Değerlendirilecek');
  log(`Sırada:${queued.length ? '' : ' boş'}`);
  list.forEach((x, i) => { if (x.sec === 'Sırada') log(`  ${i + 1}. [${x.it.prio}] ${x.it.text}${x.it.meta.not ? ` — ${x.it.meta.not}` : ''}`); });
  if (later.length) {
    log('Değerlendirilecek (zamanı gelince sıraya al: prio <n> P1, ya da bırak: drop <n>):');
    list.forEach((x, i) => { if (x.sec === 'Değerlendirilecek') log(`  ${i + 1}. [?] ${x.it.text}`); });
  }
  const last = q.sections['Bitti'].items[0];
  if (last) log(`Son biten: ${last.text}${last.meta.bitti ? ` (${last.meta.bitti})` : last.meta.bırakıldı ? ` (bırakıldı ${last.meta.bırakıldı})` : ''}`);
}

function nextHint(q, bin, log) {
  const first = q.sections['Sırada'].items[0];
  const later = q.sections['Değerlendirilecek'].items.length;
  log(`Sıradaki: ${first ? `[${first.prio}] ${first.text}` : 'sıra boş'}`);
  log(`Önce sırayı mevcut duruma göre gözden geçir (bağımlılık, engel, yeni bilgi)${later ? `; değerlendirilecek ${later} iş var` : ''}, sonra: node ${bin}/kit.mjs queue start`);
}

export function runQueueCli({ root, _ = [], p, later = false, note, force = false, json = false, dryRun = false, log = console.log, err = console.error } = {}) {
  const [cmd = 'list', ...args] = _.map(String);
  const bin = binOf(root);
  const q = loadQueue(root);
  const noteStr = note && note !== true ? clean(String(note)) : '';
  switch (cmd) {
    case 'list': case 'show': {
      if (json) { log(JSON.stringify({ path: QUEUE_PATH, active: q.sections['Aktif'].items, queued: q.sections['Sırada'].items, later: q.sections['Değerlendirilecek'].items, done: q.sections['Bitti'].items }, null, 2)); return 0; }
      log(`İş sırası (${QUEUE_PATH}${existsSync(path.join(root, QUEUE_PATH)) ? '' : ', henüz yok'})`);
      show(q, log);
      const legacy = legacyItems(root).length;
      if (legacy) log(`Eski kuyruk: ${PROFILE_PATH} → Bekleyen Kuyruk'ta ${legacy} iş — node ${bin}/kit.mjs queue import`);
      return 0;
    }
    case 'add': {
      const prio = later ? '?' : p && p !== true ? String(p).toUpperCase() : 'P1';
      if (![...PRIOS, '?'].includes(prio)) { err(`queue add: öncelik P0, P1, P2 ya da ? olmalı (${prio})`); return 2; }
      const r = addItem(q, args.join(' '), { prio, note: noteStr });
      if (r.error) { err(`queue add: ${r.error} — node ${bin}/kit.mjs queue add "<iş>" [--p P0|P1|P2] [--later]`); return 2; }
      if (r.duplicate) { log(`zaten kayıtlı: [${r.duplicate.prio}] ${r.duplicate.text}`); return 0; }
      if (!dryRun) saveQueue(root, q);
      log(`eklendi: [${prio}] ${r.item.text} → ${prio === '?' ? 'Değerlendirilecek' : 'Sırada'}`);
      if (q.sections['Aktif'].items.length) log(`Aktif iş sürüyor: [${q.sections['Aktif'].items[0].prio}] ${q.sections['Aktif'].items[0].text} — bitmeden yeni işe geçme`);
      return 0;
    }
    case 'start': {
      const active = q.sections['Aktif'].items;
      if (active.length && !force) {
        err(`queue start: aktif iş var: [${active[0].prio}] ${active[0].text}. Önce bitir (queue done) ya da kullanıcı "elindekini durdur" dediyse --force (aktif iş sıranın başına döner).`);
        return 2;
      }
      const got = take(q, args[0] ?? 1);
      if (!got) { err(args[0] ? `queue start: ${args[0]} numaralı iş yok` : 'queue start: sıra boş'); return 2; }
      for (const it of active.splice(0)) { it.meta.duraklatıldı = today(); delete it.meta.başladı; q.sections['Sırada'].items.unshift(it); }
      if (got.it.prio === '?') got.it.prio = 'P1';
      got.it.meta.başladı = today();
      active.push(got.it);
      if (!dryRun) saveQueue(root, q);
      log(`aktif: [${got.it.prio}] ${got.it.text}`);
      return 0;
    }
    case 'done': case 'drop': {
      let it;
      if (args[0] !== undefined) it = take(q, args[0])?.it;
      else if (cmd === 'done') it = q.sections['Aktif'].items.shift();
      if (!it) { err(cmd === 'drop' ? 'queue drop <n>: numara ver (queue list)' : 'queue done: aktif iş yok; numara ver (queue done <n>)'); return 2; }
      if (cmd === 'done') it.state = 'done'; else it.state = 'dropped';
      for (const k of ['başladı', 'duraklatıldı']) delete it.meta[k];
      it.meta[cmd === 'done' ? 'bitti' : 'bırakıldı'] = today();
      if (noteStr) it.meta[cmd === 'done' ? 'not' : 'neden'] = noteStr;
      q.sections['Bitti'].items.unshift(it);
      if (!dryRun) saveQueue(root, q);
      log(`${cmd === 'done' ? 'bitti' : 'bırakıldı'}: ${it.text}`);
      nextHint(q, bin, log);
      return 0;
    }
    case 'prio': {
      const prio = String(args[1] ?? '').toUpperCase();
      if (![...PRIOS, '?'].includes(prio)) { err('queue prio <n> <P0|P1|P2|?>'); return 2; }
      const got = take(q, args[0]);
      if (!got) { err(`queue prio: ${args[0]} numaralı iş yok`); return 2; }
      got.it.prio = prio;
      place(q, got.it);
      if (!dryRun) saveQueue(root, q);
      log(`[${prio}] ${got.it.text}`);
      return 0;
    }
    case 'move': {
      const items = q.sections['Sırada'].items;
      const from = Number(args[0]) - 1;
      const to = Number(args[1]) - 1;
      if (!Number.isInteger(from) || from < 0 || from >= items.length || !Number.isInteger(to)) { err('queue move <n> <yeni-sıra>: yalnız Sırada bölümündeki işler (queue list)'); return 2; }
      const [it] = items.splice(from, 1);
      items.splice(Math.max(0, Math.min(to, items.length)), 0, it);
      if (!dryRun) saveQueue(root, q);
      show(q, log);
      return 0;
    }
    case 'import': {
      const r = importLegacy(root, { dryRun });
      log(r.files.length ? `taşındı: ${r.moved} iş → ${QUEUE_PATH}; ${PROFILE_PATH} → Bekleyen Kuyruk işaret satırına çevrildi` : 'taşınacak eski kuyruk yok');
      return 0;
    }
    default:
      err(`queue: bilinmeyen alt komut ${cmd} (list|add|start|done|prio|move|drop|import)`);
      return 2;
  }
}
