// talimat.mjs — talimat defteri (niyet kaydı). Ajan, kullanıcının verdiği talimatı işe başlamadan
// `.agents/talimatlar.md` dosyasına yazar: ne söylendi, ne anlaşıldı, plan, bitti ölçütü. Kayıt kimlik
// alır (T-YYYYMMDD-NN). İş bitince kayda sonuç ve kanıt (commit, CI) yazılır. Commit ve CHANGELOG
// satırı bu kimliğe bağlanır. Böylece bir oturum sonradan "ne istendi, ne anlaşıldı, ne yapıldı" diye
// denetlenebilir.
//
//   node <bin>/keel.mjs instruction [list] [--open] [--json]
//   node <bin>/keel.mjs instruction add --said "<söylenen>" --understood "<anlaşılan>" --plan "<plan>" --done-when "<ölçüt>" [--session <id>]
//   node <bin>/keel.mjs instruction correct <T-…> --understood "<doğrusu>"   (yanlış anlaşıldıysa; ilk anlayış silinmez)
//   node <bin>/keel.mjs instruction done <T-…> --result "<ne yapıldı>" --evidence "<commit/CI/test>"
//   node <bin>/keel.mjs instruction reopen <T-…> --note "<neden>"   (kapalı kaydı yeniden açar; önceki sonuç düzeltme satırında kalır)
//   node <bin>/keel.mjs instruction drop <T-…> --note "<neden>"
//   node <bin>/keel.mjs instruction check      (0 temiz, 2 bulgu)
//
// Dosya biçimi (elle de düzenlenebilir):
//   ## T-20261214-01 · açık
//   - **Tarih:** 2026-12-14
//   - **Söylenen:** …
//   - **Anlaşılan:** …
//   - **Düzeltme:** …             (isteğe bağlı; tarihli, birikir)
//   - **Plan:** …
//   - **Bitti ölçütü:** …
//   - **Mod:** …                  (Q-010: modplan.mjs kararının özeti — open ile aynı kural)
//   - **Oturum:** <id>            (isteğe bağlı)
//   - **Sohbet:** <kimlik> · <saat>  (araç oturum kimliğini veriyorsa; dökümdeki başlığın saati)
//   - **Sonuç:** …                (bitti/bırakıldı)
//   - **Kanıt:** …                (bitti)
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { decideMode } from './modplan.mjs';
import { canonSub } from './aliases.mjs';
import { stateRootFor } from './harness.mjs';
import { detectAgent } from './util.mjs';

export const LEDGER_PATH = '.agents/instructions.md';
export const ID_RE = /\bT-\d{8}-\d{2,3}\b/g;
const STATES = ['açık', 'bitti', 'bırakıldı'];
const FIELDS = [['date', 'Tarih'], ['said', 'Söylenen'], ['understood', 'Anlaşılan'], ['correction', 'Düzeltme'], ['plan', 'Plan'], ['doneWhen', 'Bitti ölçütü'], ['mod', 'Mod'], ['agent', 'Ajan'], ['session', 'Oturum'], ['chat', 'Sohbet'], ['result', 'Sonuç'], ['evidence', 'Kanıt']];
const LABEL = Object.fromEntries(FIELDS.map(([k, l]) => [l.toLocaleLowerCase('tr-TR'), k]));

const today = () => new Date().toISOString().slice(0, 10);
const read = (p) => readFileSync(p, 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
const one = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

function header() {
  return [
    '# Talimat defteri',
    '',
    '> Kullanıcı talimatlarının niyet kaydı. Ajan işe başlamadan önce her talimatı buraya yazar: söylenen, anlaşılan, plan ve bitti ölçütü (`keel.mjs instruction add`).',
    '> İş bitince kayda sonuç ve kanıt eklenir (`instruction done`). Commit ve CHANGELOG satırı kimliği (`T-YYYYMMDD-NN`) taşır.',
    '> Söylenen alanı kullanıcının sözünün niyet aktarımıdır (kelime kelime alıntı değil); sır, token, parola ve kişisel yol yazılmaz.',
    '',
  ].join('\n');
}

export function parseLedger(text) {
  const entries = [];
  let cur = null;
  for (const line of text.split('\n')) {
    const h = /^##\s+(T-\d{8}-\d{2,3})\s*(?:·\s*(\S+))?\s*$/.exec(line);
    if (h) {
      cur = { id: h[1], state: STATES.includes(h[2]) ? h[2] : 'açık' };
      entries.push(cur);
      continue;
    }
    if (!cur) continue;
    const f = /^\s*-\s+\*\*([^*:]+):\*\*\s*(.*)$/.exec(line);
    if (f) {
      const k = LABEL[f[1].trim().toLocaleLowerCase('tr-TR')];
      if (k) cur[k] = f[2].trim();
    }
  }
  return entries;
}

// Dosya tek satır sonuyla biter: kayıt kalmayınca da boş satır artmaz (commit boşluk denetimi durdurur).
const render = (entries) => `${[header(), renderEntries(entries)].join('\n').trimEnd()}\n`;
export function renderEntries(entries) {
  const out = [];
  for (const e of entries) {
    out.push(`## ${e.id} · ${e.state}`, '');
    for (const [k, l] of FIELDS) if (e[k]) out.push(`- **${l}:** ${e[k]}`);
    out.push('');
  }
  return out.join('\n');
}

export const ARCHIVE_DIR = '.agents/archive';
// Arşivdeki kayıtlar, sürüm klasörü adıyla.
export function archivedEntries(root) {
  const dir = path.join(stateRootFor(root), ARCHIVE_DIR);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((d) => {
    const a = existsSync(path.join(dir, d, 'instructions.md')) ? path.join(dir, d, 'instructions.md') : path.join(dir, d, 'talimatlar.md');
    return existsSync(a) ? parseLedger(read(a)).map((e) => ({ ...e, arsiv: d })) : [];
  });
}
// Aynı kimlik iki dalda ayrı ayrı üretilmiş olabilir: metni farklıysa ayrı kayıttır.
export const sameRecord = (a, b) => a.id === b.id && a.date === b.date && a.said === b.said;
export function loadLedger(root) {
  const f = path.join(stateRootFor(root), LEDGER_PATH);
  const live = existsSync(f) ? parseLedger(read(f)) : [];
  // Sürümle arşivlenen kayıtlar (ADR 0050) da okunur; aynı kimlik canlı dosyadaysa o geçerlidir.
  const old = archivedEntries(root);
  if (!old.length) return live;
  const ids = new Set(live.map((e) => e.id));
  return [...old.filter((e) => !ids.has(e.id)), ...live];
}

// Arşivdeki kayıt canlı dosyaya yazılmaz; komut onu değiştirirse (find) canlıya döner.
export function saveLedger(root, entries) {
  const f = path.join(stateRootFor(root), LEDGER_PATH);
  mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(f, render(entries.filter((e) => !e.arsiv)));
}

export function nextId(entries, date = today()) {
  const d = date.replace(/-/g, '');
  const n = entries.filter((e) => e.id.startsWith(`T-${d}-`)).map((e) => Number(e.id.split('-')[2])).reduce((a, b) => Math.max(a, b), 0);
  return `T-${d}-${String(n + 1).padStart(2, '0')}`;
}

export function addEntry(entries, { said, understood, plan, doneWhen, session = '', mod = '', agent = '', chat = '', date = today() }) {
  const missing = [['--said', said], ['--understood', understood], ['--plan', plan], ['--done-when', doneWhen]].filter(([, v]) => !one(v)).map(([k]) => k);
  if (missing.length) return { error: `eksik alan: ${missing.join(', ')}` };
  const e = { id: nextId(entries, date), state: 'açık', date, said: one(said), understood: one(understood), plan: one(plan), doneWhen: one(doneWhen) };
  if (one(mod)) e.mod = one(mod);
  if (one(agent)) e.agent = one(agent);
  if (one(session)) e.session = one(session);
  if (one(chat)) e.chat = one(chat);
  entries.push(e);
  return { entry: e };
}

// Talimatın sohbetteki yeri: döküm başlıkları da bu saati taşır.
export function chatRef(env = process.env, now = new Date()) {
  const id = String(env.CLAUDE_CODE_SESSION_ID ?? '').trim();
  return id ? `${id.slice(0, 8)} · ${now.toLocaleString('sv-SE', { timeZone: 'Europe/Istanbul' }).slice(0, 16)}` : '';
}

export const openEntries = (entries, session) => entries.filter((e) => e.state === 'açık' && (!session || e.session === session));

// Kapanış denetimi: `since`ten beri commit atılmış ya da dosya değişmiş ama deftere hiç talimat yazılmamış mı?
// Defter bu aralıkta doluysa boş döner. Git deposu değilse sessizdir. (ADR 0036)
export function unrecordedWork(root, { since = '', session = '' } = {}) {
  const run = (...a) => { const r = spawnSync('git', ['-C', root, ...a], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); return r.status === 0 ? r.stdout.split('\n').filter(Boolean) : null; };
  const from = since || new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const commits = run('log', '--no-merges', `--since=${from}`, '--format=%h %s');
  const dirty = run('status', '--porcelain', '--', '.');
  if (!commits && !dirty) return '';
  const day = from.slice(0, 10);
  if (loadLedger(root).some((e) => (session && e.session === session) || e.date >= day)) return '';
  const n = commits?.length ?? 0;
  const d = dirty?.length ?? 0;
  if (!n && !d) return '';
  return `${[n ? `${n} commit` : '', d ? `${d} değişen dosya` : ''].filter(Boolean).join(', ')} var ama talimat defterinde ${day} ve sonrası için kayıt yok — instruction add ile yaz (söylenen, anlaşılan)`;
}

// Kimliği metinlerde arar: CHANGELOG ve son commit mesajları.
function references(root) {
  const refs = new Set();
  const cl = path.join(root, 'CHANGELOG.md');
  if (existsSync(cl)) for (const m of read(cl).matchAll(ID_RE)) refs.add(m[0]);
  const g = spawnSync('git', ['-C', root, 'log', '-n', '1000', '--format=%B'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (g.status === 0) for (const m of g.stdout.matchAll(ID_RE)) refs.add(m[0]);
  return refs;
}

// Bulgular: kapanmış kayıtta sonuç/kanıt yok · CHANGELOG'da defterde olmayan kimlik · bitmiş ama
// hiçbir commit ya da CHANGELOG satırının anmadığı talimat (karşılıksız).
export function ledgerProblems(root, entries = loadLedger(root)) {
  const problems = [];
  const ids = new Set(entries.map((e) => e.id));
  const seen = new Set();
  for (const e of entries) {
    if (seen.has(e.id)) problems.push(`${e.id}: kimlik iki kez kullanılmış`);
    seen.add(e.id);
    if (e.state === 'bitti' && (!e.result || !e.evidence)) problems.push(`${e.id}: bitti ama ${!e.result ? 'Sonuç' : 'Kanıt'} yok`);
    if (e.state === 'bırakıldı' && !e.result) problems.push(`${e.id}: bırakıldı ama neden (Sonuç) yok`);
  }
  if (!entries.length) return problems;
  const refs = references(root);
  const cl = path.join(root, 'CHANGELOG.md');
  if (existsSync(cl)) for (const id of new Set([...read(cl).matchAll(ID_RE)].map((m) => m[0]))) if (!ids.has(id)) problems.push(`CHANGELOG.md ${id} anıyor ama defterde yok`);
  for (const e of entries) if (e.state === 'bitti' && !refs.has(e.id)) problems.push(`${e.id}: bitti ama hiçbir commit ya da CHANGELOG satırı anmıyor (karşılıksız)`);
  for (const x of archivedEntries(root)) for (const e of entries) if (!e.arsiv && e.id === x.id && !sameRecord(e, x)) problems.push(`${e.id}: aynı kimlik arşivde başka bir kayıtta (${x.arsiv}); canlı kaydın numarasını değiştir`);
  return problems;
}

export function talimatSummary(root) {
  if (!existsSync(path.join(root, LEDGER_PATH))) return null;
  const entries = loadLedger(root);
  const open = openEntries(entries);
  return { total: entries.length, open: open.length, first: open[0] ? `${open[0].id} ${open[0].understood || open[0].said}` : '' };
}

export function formatTalimatSummary(s, bin = '.agents/bin') {
  if (!s) return `Talimat defteri: yok — işe başlamadan talimatı yaz: node ${bin}/keel.mjs instruction add --said … --understood … --plan … --done-when …`;
  return `Talimat defteri: ${s.open} açık / ${s.total}${s.first ? ` (ilk: ${s.first.slice(0, 90)})` : ''}`;
}

function show(entries, log) {
  if (!entries.length) { log('  (kayıt yok)'); return; }
  for (const e of entries) {
    log(`  ${e.id} · ${e.state} · ${e.understood || e.said}`);
    if (e.correction) log(`      düzeltme: ${e.correction}`);
    if (e.state === 'açık') log(`      bitti ölçütü: ${e.doneWhen || '-'}`);
    else if (e.result) log(`      sonuç: ${e.result}${e.evidence ? ` · kanıt: ${e.evidence}` : ''}`);
  }
}

export function runTalimatCli({ root, _ = [], said, understood, plan, doneWhen, session, result, evidence, note, open = false, json = false, log = console.log, err = console.error } = {}) {
  const [cmd0 = 'list', id] = _.map(String);
  const cmd = canonSub('instruction', cmd0);
  const entries = loadLedger(root);
  const str = (v) => (v === undefined || v === true ? '' : String(v));
  const find = () => { const e = entries.find((x) => x.id === id); if (e) delete e.arsiv; return e; };
  switch (cmd) {
    case 'list': case 'show': {
      const list = open ? openEntries(entries) : entries;
      if (json) { log(JSON.stringify({ path: LEDGER_PATH, entries: list }, null, 2)); return 0; }
      log(`Talimat defteri (${LEDGER_PATH}${existsSync(path.join(stateRootFor(root), LEDGER_PATH)) ? '' : ', henüz yok'})`);
      const shown = list.filter((e) => !e.arsiv || e.id === id);
      show(shown, log);
      if (shown.length < list.length) log(`  arşivde ${list.length - shown.length} kayıt (${ARCHIVE_DIR}/<sürüm>/; tek kayıt: instruction show <T-…>)`);
      return 0;
    }
    case 'add': {
      // Q-010: mod kararı deterministik (modplan.mjs) — deftere yazılır, ajanın
      // kendi tahminine bırakılmaz; open raporuyla aynı kural, aynı sonuç.
      const d = decideMode({ task: `${str(said)} ${str(understood)} ${str(plan)}`, env: process.env, root });
      const mod = `${d.effective === 'subagent' ? 'subagent' : 'tek ajan'} — ${d.reason}${d.parts.length > 1 ? ` [${d.parts.join(' | ')}]` : ''}`;
      const r = addEntry(entries, { said: str(said), understood: str(understood), plan: str(plan), doneWhen: str(doneWhen), session: str(session), mod, agent: detectAgent(process.env), chat: chatRef() });
      if (r.error) { err(`instruction add: ${r.error}`); return 2; }
      saveLedger(root, entries);
      log(`eklendi: ${r.entry.id} — commit ve CHANGELOG satırında bu kimliği an (checkpoint --instruction ${r.entry.id})`);
      return 0;
    }
    case 'correct': {
      const e = find();
      if (!e) { err(`instruction correct: kayıt yok: ${id ?? '(kimlik ver)'}`); return 2; }
      if (!str(understood)) { err('instruction correct: --understood "<doğru anlam>" zorunlu'); return 2; }
      e.correction = [e.correction, `${today()}: ${one(understood)}`].filter(Boolean).join(' → ');
      saveLedger(root, entries);
      log(`${e.id}: düzeltme eklendi (ilk anlayış duruyor)`);
      return 0;
    }
    case 'reopen': {
      const e = find();
      if (!e) { err(`instruction reopen: kayıt yok: ${id ?? '(kimlik ver)'}`); return 2; }
      if (e.state === 'açık') { log(`${e.id}: zaten açık`); return 0; }
      if (!str(note)) { err('instruction reopen: --note "<neden>" zorunlu; ayrı istekse yeniden açma, instruction add ile yeni kayıt yaz'); return 2; }
      e.correction = [e.correction, `${today()}: yeniden açıldı — ${one(note)} (önceki durum: ${e.state}${e.result ? `, ${e.result}` : ''}${e.evidence ? `; kanıt: ${e.evidence}` : ''})`].filter(Boolean).join(' → ');
      Object.assign(e, { state: 'açık', result: '', evidence: '' });
      saveLedger(root, entries);
      log(`${e.id}: açık`);
      return 0;
    }
    case 'done': case 'drop': {
      const e = find();
      if (!e) { err(`instruction ${cmd}: kayıt yok: ${id ?? '(kimlik ver)'}`); return 2; }
      if (cmd === 'done') {
        if (!str(result) || !str(evidence)) { err('instruction done: --result ve --evidence zorunlu (ne yapıldı, kanıt: commit/CI/test)'); return 2; }
        Object.assign(e, { state: 'bitti', result: one(result), evidence: one(evidence) });
      } else {
        if (!str(note)) { err('instruction drop: --note "<neden>" zorunlu'); return 2; }
        Object.assign(e, { state: 'bırakıldı', result: one(note) });
      }
      saveLedger(root, entries);
      log(`${e.id}: ${e.state}`);
      return 0;
    }
    case 'check': {
      const p = ledgerProblems(root, entries);
      const o = openEntries(entries);
      if (json) { log(JSON.stringify({ problems: p, open: o.map((e) => e.id) }, null, 2)); return p.length ? 2 : 0; }
      for (const x of p) log(`  [TALİMAT] ${x}`);
      if (o.length) log(`  açık: ${o.map((e) => e.id).join(', ')}`);
      log(p.length ? `instruction check: ${p.length} bulgu` : 'instruction check: TAMAM');
      return p.length ? 2 : 0;
    }
    default:
      err(`instruction: bilinmeyen alt komut: ${cmd} (list | show | add | correct | reopen | done | drop | check)`);
      return 2;
  }
}
