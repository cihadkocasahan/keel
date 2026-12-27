// queue.mjs — iş sırası (ADR 0023). Odak kilidinin (R9) kalıcı kaydı: tek aktif iş, öncelikli sıra,
// arada söylenip "zamanı gelince bakılacak" işler ve son bitenler `.agents/queue.md` dosyasında durur.
// Dosya insan okur ve elle düzenleyebilir; komut yalnız satır biçimini korur:
//   - [P1] Q-007 iş metni · eklendi 2026-12-12 · refs ADR-0029, SPR-003 · not: ...
//   (Q-NNN kimliği ve refs bağları ADR 0029: keel.mjs graph bunlardan bağ haritasını üretir)
//   - [?] arada söylenen · eklendi 2026-12-12
//   - [x] biten iş · bitti 2026-12-12
//   - [-] bırakılan iş · bırakıldı 2026-12-12 · neden: ...
//
//   node <bin>/keel.mjs queue [list] [--json]
//   node <bin>/keel.mjs queue add "<iş>" [--p P0|P1|P2] [--later] [--note "<not>"] [--refs "ADR-0029,SPR-003"]
//   node <bin>/keel.mjs queue add --file <yol> [--p P1]   satır başına bir iş; "[Pn]" öneki satırı ezer, # ve boş satır atlanır
//   node <bin>/keel.mjs queue link <n|aktif> <kimlik...> [--clear]   işe bağ ekler (--clear: önce siler)
//   node <bin>/keel.mjs queue start [<n>] [--force]
//   node <bin>/keel.mjs queue done [<n>] [--note "<not>"]
//   node <bin>/keel.mjs queue prio <n> <P0|P1|P2|?>
//   node <bin>/keel.mjs queue move <n> <yeni-sıra>
//   node <bin>/keel.mjs queue drop <n> [--note "<neden>"]
//   node <bin>/keel.mjs queue import        (.agents/user-profile.md → Bekleyen Kuyruk satırlarını taşır)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseRefs, refreshGraph } from './graph.mjs';
import { stateRootFor } from './harness.mjs';
import { detectAgent } from './util.mjs';
import { appendMail } from './mail.mjs';

export const QUEUE_PATH = '.agents/queue.md';
const PROFILE_PATH = '.agents/user-profile.md';
const SECTIONS = ['Aktif', 'Sırada', 'Değerlendirilecek', 'Bitti'];
const KEYS = ['eklendi', 'başladı', 'bitti', 'bırakıldı', 'refs', 'session', 'agent', 'scope', 'not', 'neden', 'duraklatıldı'];
const LAST_ID = /^<!--\s*queue:last-id\s+(\d+)\s*-->$/;
const qid = (n) => `Q-${String(n).padStart(3, '0')}`;
const PRIOS = ['P0', 'P1', 'P2'];
const DONE_KEEP = 50; // fazlası .agents/arsiv/surumsuz altına geçer ve orada kalır; sürüm çıkınca buradakiler sürüm klasörüne taşınır (ADR 0050)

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
    `> Odak ve öncelik kaydı (ADR 0023, \`skills/odak-sira/SKILL.md\`). Komut: \`node ${bin}/keel.mjs queue\`.`,
    '> Elle de düzenlenebilir; satır biçimi: `- [P1] Q-001 iş · eklendi 2026-12-12 · refs ADR-0029` (kimlik ve bağ ADR 0029). Tek aktif iş; yeni istek sıraya girer, aktif bitmeden ona geçilmez (R9).',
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
  const item = { id: '', prio: '', state: 'open', text: '', meta: {} };
  if (tag === 'X') item.state = 'done';
  else if (tag === '-') item.state = 'dropped';
  else item.prio = tag;
  const text = [];
  let body = m[2];
  const idm = /^(Q-\d+)\s+(.*)$/.exec(body);
  if (idm) { item.id = idm[1]; body = idm[2]; }
  for (const seg of body.split(' · ')) {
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
  return `- [${tag}] ${it.id ? `${it.id} ` : ''}${[it.text, ...meta].join(' · ')}`;
}

export function parseQueue(text) {
  const q = { head: [], lastId: 0, sections: Object.fromEntries(SECTIONS.map((s) => [s, { items: [], extra: [] }])) };
  let cur = null;
  for (const line of text.split(/\r?\n/)) {
    const li = LAST_ID.exec(line.trim());
    if (li) { q.lastId = Math.max(q.lastId, Number(li[1])); continue; }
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
  if (q.lastId) out.push(`<!-- queue:last-id ${q.lastId} -->`, '');
  for (const s of SECTIONS) {
    out.push(`## ${s}`, '', COMMENTS[s]);
    for (const it of q.sections[s].items) out.push(formatItem(it));
    for (const l of q.sections[s].extra) out.push(l);
    out.push('');
  }
  return out.join('\n');
}

export function loadQueue(root) {
  const p = path.join(stateRootFor(root), QUEUE_PATH);
  return existsSync(p) ? parseQueue(read(p)) : parseQueue('');
}

// Kimliksiz işlere (eski düzen ya da elle yazılmış satır) sırayla kimlik verir; numara geri kullanılmaz:
// en büyük kimlik "queue:last-id" işaretinde saklanır, bitti listesinden düşen işin numarası boşa çıkmaz.
export function ensureIds(q) {
  const all = Object.values(q.sections).flatMap((s) => s.items);
  for (const it of all) if (it.id) q.lastId = Math.max(q.lastId ?? 0, Number(it.id.slice(2)));
  for (const it of [...q.sections['Bitti'].items].reverse().concat(q.sections['Aktif'].items, q.sections['Sırada'].items, q.sections['Değerlendirilecek'].items)) {
    if (!it.id) { q.lastId = (q.lastId ?? 0) + 1; it.id = qid(q.lastId); }
  }
  return q;
}

// Biten işleri arşiv klasörüne ekler; aynı satır iki kez yazılmaz.
export function appendDone(root, tag, items) {
  const f = path.join(stateRootFor(root), '.agents/archive', tag, 'items.md');
  const old = existsSync(f) ? read(f).split(/\r?\n/).filter((l) => /^- \[/.test(l)) : [];
  mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(f, `# İş arşivi — ${tag}\n\n## Bitti\n\n${[...new Set([...items.map(formatItem), ...old])].join('\n')}\n`);
}

export function saveQueue(root, q) {
  ensureIds(q);
  const p = path.join(stateRootFor(root), QUEUE_PATH);
  const over = q.sections['Bitti'].items.splice(DONE_KEEP);
  if (over.length) appendDone(root, 'unreleased', over);
  mkdirSync(path.dirname(p), { recursive: true });
  const eol = existsSync(p) && read(p).includes('\r\n') ? '\r\n' : '\n';
  writeFileSync(p, formatQueue(q, binOf(root)).replace(/\n/g, eol));
  refreshGraph(root);
}

export function binOf(root) {
  return existsSync(path.join(root, '.agents/bin/keel.mjs')) ? '.agents/bin' : 'scripts';
}

// Sırada + Değerlendirilecek tek numara dizisi: 1..n sırada, n+1.. değerlendirilecek.
function numbered(q) {
  return [...q.sections['Sırada'].items.map((it) => ({ it, sec: 'Sırada' })), ...q.sections['Değerlendirilecek'].items.map((it) => ({ it, sec: 'Değerlendirilecek' }))];
}

// n: sıra numarası (queue list) ya da kimlik (Q-NNN).
function take(q, n) {
  const list = numbered(q);
  const byId = /^Q-\d+$/i.test(String(n)) ? list.findIndex((x) => x.it.id === String(n).toUpperCase()) : -1;
  if (byId < 0 && /^Q-\d+$/i.test(String(n))) {
    const it = q.sections['Aktif'].items.find((x) => x.id === String(n).toUpperCase());
    if (it) { q.sections['Aktif'].items.splice(q.sections['Aktif'].items.indexOf(it), 1); return { it, sec: 'Aktif' }; }
  }
  const i = byId >= 0 ? byId : Number(n) - 1;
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

export function addItem(q, text, { prio = 'P1', note = '', refs = '', date = today() } = {}) {
  const t = String(text ?? '').trim();
  if (!t) return { error: 'iş metni boş' };
  const all = [...q.sections['Aktif'].items, ...numbered(q).map((x) => x.it)];
  const dup = all.find((it) => norm(it.text) === norm(t));
  if (dup) return { duplicate: dup };
  const r = parseRefs(refs);
  const it = { id: '', prio, state: 'open', text: t, meta: { eklendi: date, ...(r.length ? { refs: r.join(', ') } : {}), ...(note ? { not: clean(note) } : {}) } };
  ensureIds(q);
  q.lastId += 1;
  it.id = qid(q.lastId);
  place(q, it);
  return { item: it };
}

export function queueSummary(root) {
  const exists = existsSync(path.join(stateRootFor(root), QUEUE_PATH));
  const q = loadQueue(root);
  const active = q.sections['Aktif'].items[0] ?? null;
  const activeAll = q.sections['Aktif'].items;
  const queued = q.sections['Sırada'].items;
  const later = q.sections['Değerlendirilecek'].items;
  return { exists, active, activeAll, queued: queued.length, first: queued[0] ?? null, later: later.length, legacy: legacyItems(root).length };
}

export function formatSummary(s, { bin = 'scripts', skill = false } = {}) {
  const ref = skill ? ' (skills/odak-sira/SKILL.md)' : '';
  if (!s.active && !s.queued && !s.later) {
    const legacy = s.legacy ? `; ${PROFILE_PATH} → Bekleyen Kuyruk'ta ${s.legacy} iş: node ${bin}/keel.mjs queue import` : '';
    return `İş sırası: boş — yeni istek gelince node ${bin}/keel.mjs queue add "<iş>"${legacy}${ref}`;
  }
  const parts = [s.active ? `aktif [${s.active.prio}] ${s.active.text}` : 'aktif yok'];
  if (s.queued) parts.push(`sırada ${s.queued} (ilk: [${s.first.prio}] ${s.first.text})`);
  if (s.later) parts.push(`değerlendirilecek ${s.later}`);
  return `İş sırası: ${parts.join(' · ')} — aktif bitmeden yeni konuya geçme; node ${bin}/keel.mjs queue${ref}`;
}

// Eski düzen: kural metni kuyruğu .agents/user-profile.md → "Bekleyen Kuyruk" bölümüne yazdırıyordu.
const LEGACY = /^##[ \t]+(?:\d+\.[ \t]*)?Bekleyen Kuyruk[^\n]*\n?([\s\S]*?)(?=^##[ \t]|(?![\s\S]))/m;
export const LEGACY_POINTER = '- İş sırası artık `.agents/queue.md` dosyasında (`keel.mjs queue`, ADR 0023).';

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
  log(`Aktif: ${a.length ? a.map((it) => `[${it.prio}] ${it.id ? `${it.id} ` : ''}${it.text}${it.meta.refs ? ` (refs ${it.meta.refs})` : ''}${it.meta.başladı ? ` (başladı ${it.meta.başladı})` : ''}`).join(' | ') : 'yok'}`);
  const list = numbered(q);
  const queued = list.filter((x) => x.sec === 'Sırada');
  const later = list.filter((x) => x.sec === 'Değerlendirilecek');
  log(`Sırada:${queued.length ? '' : ' boş'}`);
  list.forEach((x, i) => { if (x.sec === 'Sırada') log(`  ${i + 1}. [${x.it.prio}] ${x.it.id ? `${x.it.id} ` : ''}${x.it.text}${x.it.meta.refs ? ` (refs ${x.it.meta.refs})` : ''}${x.it.meta.not ? ` — ${x.it.meta.not}` : ''}`); });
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
  log(`Önce sırayı mevcut duruma göre gözden geçir (bağımlılık, engel, yeni bilgi)${later ? `; değerlendirilecek ${later} iş var` : ''}, sonra: node ${bin}/keel.mjs queue start`);
}

export function runQueueCli({ root, _ = [], p, later = false, note, refs, session, agent, scope, clear = false, force = false, json = false, dryRun = false, file = '', log = console.log, err = console.error } = {}) {
  const [cmd = 'list', ...args] = _.map(String);
  const bin = binOf(root);
  const q = loadQueue(root);
  const noteStr = note && note !== true ? clean(String(note)) : '';
  switch (cmd) {
    case 'list': case 'show': {
      if (json) { log(JSON.stringify({ path: QUEUE_PATH, active: q.sections['Aktif'].items, queued: q.sections['Sırada'].items, later: q.sections['Değerlendirilecek'].items, done: q.sections['Bitti'].items }, null, 2)); return 0; }
      log(`İş sırası (${QUEUE_PATH}${existsSync(path.join(stateRootFor(root), QUEUE_PATH)) ? '' : ', henüz yok'})`);
      show(q, log);
      const legacy = legacyItems(root).length;
      if (legacy) log(`Eski kuyruk: ${PROFILE_PATH} → Bekleyen Kuyruk'ta ${legacy} iş — node ${bin}/keel.mjs queue import`);
      return 0;
    }
    case 'add': {
      // --file <yol>: satır başına bir iş; isteğe bağlı "[Pn]" öneki, boş/# satır atlanır.
      // Analiz/inceleme çıktılarını tek komutla kuyruğa almak için (ör. risk kuyruğu).
      if (file && file !== true) {
        const fp = path.resolve(String(file));
        if (!existsSync(fp)) { err(`queue add: dosya yok: ${fp}`); return 2; }
        const defPrio = later ? '?' : p && p !== true ? String(p).toUpperCase() : 'P1';
        if (![...PRIOS, '?'].includes(defPrio)) { err(`queue add: öncelik P0, P1, P2 ya da ? olmalı (${defPrio})`); return 2; }
        let added = 0, dup = 0, skipped = 0;
        for (const raw of readFileSync(fp, 'utf8').split(/\r?\n/)) {
          const line = raw.trim();
          if (!line || line.startsWith('#')) { skipped++; continue; }
          const m = /^\[(P[0-2]|\?)\]\s*(.+)$/.exec(line);
          const prio = m ? m[1] : defPrio;
          const text = clean(m ? m[2] : line);
          if (!text) { skipped++; continue; }
          const r = addItem(q, text, { prio, note: noteStr, refs: refs && refs !== true ? String(refs) : '' });
          if (r.error) { err(`queue add: ${r.error} — satır: ${line.slice(0, 60)}`); return 2; }
          if (r.duplicate) { dup++; continue; }
          added++;
          if (!dryRun) saveQueue(root, q);
        }
        log(`dosyadan eklendi: ${added} iş${dup ? `, ${dup} zaten kayıtlı` : ''}${skipped ? `, ${skipped} satır atlandı` : ''} (${fp})`);
        if (q.sections['Aktif'].items.length) log(`Aktif iş sürüyor: [${q.sections['Aktif'].items[0].prio}] ${q.sections['Aktif'].items[0].text} — bitmeden yeni işe geçme`);
        return 0;
      }
      const prio = later ? '?' : p && p !== true ? String(p).toUpperCase() : 'P1';
      if (![...PRIOS, '?'].includes(prio)) { err(`queue add: öncelik P0, P1, P2 ya da ? olmalı (${prio})`); return 2; }
      const r = addItem(q, args.join(' '), { prio, note: noteStr, refs: refs && refs !== true ? String(refs) : '' });
      if (r.error) { err(`queue add: ${r.error} — node ${bin}/keel.mjs queue add "<iş>" [--p P0|P1|P2] [--later]`); return 2; }
      if (r.duplicate) { log(`zaten kayıtlı: [${r.duplicate.prio}] ${r.duplicate.text}`); return 0; }
      if (!dryRun) saveQueue(root, q);
      log(`eklendi: [${prio}] ${r.item.id} ${r.item.text}${r.item.meta.refs ? ` · refs ${r.item.meta.refs}` : ''} → ${prio === '?' ? 'Değerlendirilecek' : 'Sırada'}`);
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
      if (!got) { err(args[0] ? `queue start: ${args[0]} numaralı ya da kimlikli iş yok` : 'queue start: sıra boş'); return 2; }
      for (const it of active.splice(0)) { it.meta.duraklatıldı = today(); delete it.meta.başladı; q.sections['Sırada'].items.unshift(it); }
      if (got.it.prio === '?') got.it.prio = 'P1';
      got.it.meta.başladı = today();
      active.push(got.it);
      if (!dryRun) saveQueue(root, q);
      log(`aktif: [${got.it.prio}] ${got.it.text}`);
      return 0;
    }
    case 'claim': case 'assign': {
      const sessId = session && session !== true ? String(session).trim() : '';
      if (!sessId) {
        err(`queue ${cmd}: --session <oturum-id> zorunludur (paralel iş sahiplenme/dağıtım).`);
        return 2;
      }
      const active = q.sections['Aktif'].items;
      const ownActive = active.find((x) => x.meta.session === sessId);
      if (ownActive && !force) {
        err(`queue ${cmd}: ${sessId} oturumunun zaten aktif işi var: ${ownActive.id} ${ownActive.text} (önce queue done --session ${sessId} ya da --force).`);
        return 2;
      }
      const targetArg = args[0] ?? 1;
      if (/^Q-\d+$/i.test(String(targetArg))) {
        const already = active.find((x) => x.id === String(targetArg).toUpperCase());
        if (already && already.meta.session && already.meta.session !== sessId && !force) {
          err(`queue ${cmd}: ${already.id} zaten ${already.meta.session} oturumu tarafından sahiplenilmiş.`);
          return 2;
        }
      }
      const got = take(q, targetArg);
      if (!got) { err(args[0] ? `queue ${cmd}: ${args[0]} numaralı ya da kimlikli iş yok` : `queue ${cmd}: sıra boş`); return 2; }
      if (ownActive && force) {
        const idx = active.indexOf(ownActive);
        if (idx >= 0) {
          active.splice(idx, 1);
          ownActive.meta.duraklatıldı = today();
          delete ownActive.meta.başladı;
          delete ownActive.meta.session;
          q.sections['Sırada'].items.unshift(ownActive);
        }
      }
      if (got.it.prio === '?') got.it.prio = 'P1';
      got.it.meta.başladı = today();
      got.it.meta.session = sessId;
      const ag = agent && agent !== true ? String(agent).trim() : (cmd === 'claim' ? detectAgent(process.env) : '');
      if (ag) got.it.meta.agent = ag;
      const sc = scope && scope !== true ? clean(String(scope)) : '';
      if (sc) got.it.meta.scope = sc;
      if (noteStr) got.it.meta.not = noteStr;
      active.push(got.it);
      if (!dryRun) {
        saveQueue(root, q);
        if (cmd === 'assign') {
          try {
            const fromAgent = detectAgent(process.env) || 'orchestrator';
            appendMail(root, {
              from: fromAgent,
              to: sessId,
              kind: 'assign',
              body: `Atanan iş: ${got.it.id} [${got.it.prio}] ${got.it.text}${sc ? ` · kapsam: ${sc}` : ''}${noteStr ? ` · not: ${noteStr}` : ''}`,
            });
          } catch { /* posta kutusu ikincil: kuyruk ataması bozulmasın */ }
        }
      }
      log(`${cmd === 'assign' ? 'atandı' : 'sahiplenildi'}: ${got.it.id} [${got.it.prio}] ${got.it.text} → session=${sessId}${ag ? ` agent=${ag}` : ''}${sc ? ` scope=${sc}` : ''}`);
      return 0;
    }
    case 'release': {
      const targetArg = String(args[0] ?? '').toUpperCase();
      const active = q.sections['Aktif'].items;
      const sessId = session && session !== true ? String(session).trim() : '';
      const idx = targetArg
        ? active.findIndex((x) => x.id === targetArg)
        : sessId ? active.findIndex((x) => x.meta.session === sessId) : -1;
      if (idx < 0) {
        err('queue release: serbest bırakılacak aktif iş bulunamadı (queue release <Q-NNN> veya --session <id>).');
        return 2;
      }
      const [it] = active.splice(idx, 1);
      for (const k of ['başladı', 'session', 'agent', 'scope']) delete it.meta[k];
      it.meta.duraklatıldı = today();
      if (noteStr) it.meta.not = noteStr;
      place(q, it);
      if (!dryRun) saveQueue(root, q);
      log(`serbest bırakıldı: ${it.id} ${it.text} → Sırada`);
      return 0;
    }
    case 'done': case 'drop': {
      let it;
      const sessId = session && session !== true ? String(session).trim() : '';
      if (args[0] !== undefined) it = take(q, args[0])?.it;
      else if (cmd === 'done' && sessId) {
        const idx = q.sections['Aktif'].items.findIndex((x) => x.meta.session === sessId);
        if (idx >= 0) [it] = q.sections['Aktif'].items.splice(idx, 1);
      } else if (cmd === 'done') it = q.sections['Aktif'].items.shift();
      if (!it) { err(cmd === 'drop' ? 'queue drop <n>: numara ver (queue list)' : sessId ? `queue done: ${sessId} oturumuna bağlı aktif iş yok` : 'queue done: aktif iş yok; numara ver (queue done <n>)'); return 2; }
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
    case 'link': {
      const target = String(args[0] ?? '');
      let it;
      if (/^(aktif|active|0)$/i.test(target)) it = q.sections['Aktif'].items[0];
      else if (/^Q-\d+$/i.test(target)) it = Object.values(q.sections).flatMap((x) => x.items).find((x) => x.id === target.toUpperCase());
      else { const n = Number(target) - 1; it = Number.isInteger(n) && n >= 0 ? numbered(q)[n]?.it : undefined; }
      if (!it) { err('queue link <n|aktif|Q-NNN> <kimlik...> [--clear]: iş bulunamadı (queue list)'); return 2; }
      const add = parseRefs(args.slice(1).join(', '));
      if (!add.length && !clear) { err('queue link: en az bir kimlik ver (ör. ADR-0029, SPR-003, SPEC-main)'); return 2; }
      const cur = clear ? [] : parseRefs(it.meta.refs ?? '');
      const next = [...new Set([...cur, ...add])];
      if (next.length) it.meta.refs = next.join(', '); else delete it.meta.refs;
      if (!dryRun) saveQueue(root, q);
      log(`${it.id || '(kimliksiz)'} ${it.text} · refs ${it.meta.refs ?? '(yok)'}`);
      return 0;
    }
    case 'import': {
      const r = importLegacy(root, { dryRun });
      log(r.files.length ? `taşındı: ${r.moved} iş → ${QUEUE_PATH}; ${PROFILE_PATH} → Bekleyen Kuyruk işaret satırına çevrildi` : 'taşınacak eski kuyruk yok');
      return 0;
    }
    default:
      err(`queue: bilinmeyen alt komut ${cmd} (list|add|start|claim|assign|release|done|prio|move|drop|link|import)`);
      return 2;
  }
}
