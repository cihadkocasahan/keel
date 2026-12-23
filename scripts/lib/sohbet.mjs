// sohbet.mjs — sohbet kaydı (ADR 0036): ajan aracının tuttuğu ham kayıttan okunur döküm çıkarır, özet iskeleti açar.
//
//   node <bin>/kit.mjs sohbet kaydet [--ad <kisa-ad>] [--kaynak <kayit.jsonl>] [--tz Europe/Istanbul]
//   node <bin>/kit.mjs sohbet list | check      (0 temiz, 2 bulgu)
//
// Özet  : docs/sohbet/<tarih>-<ad>-ozet.md — git'te; ajan yazar (skills/sohbet-kaydi/SKILL.md). Var olan özet ezilmez.
// Döküm : .agentwork/sohbet/<tarih>-<ad>-dokum.md — yalnız bu bilgisayarda. Künyede `sohbet.dokum: "git"` ise
//         özetin yanına, docs/sohbet/ altına yazılır.
// Aynı sohbet ikinci kez kaydedilince `<!-- sohbet:<kimlik> -->` işaretiyle bulunup aynı dosya yenilenir.
// Ara adım: her checkpoint dökümü yeniler (ADR 0038); oturum yarım kalsa da son commit'e kadar kayıtlıdır.
// KEEL_SOHBET=0 ham kaydı okumayı kapatır.
// Dökümde komut çıktısı, okunan dosya içeriği, iç not ve sistem iletisi yoktur; sır, e-posta, IP ve kullanıcı
// klasörü maskelenir. Desteklenen ham kayıt: Claude Code. Diğer araçlarda yalnız özet iskeleti açılır.
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { maskSecrets } from './session.mjs';
import { loadLedger } from './talimat.mjs';
import { workPath, workRel } from './workspace.mjs';

export const SUMMARY_DIR = 'docs/sohbet';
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

// ── Ham kaydı bulma ──
const projectsDir = (env) => path.join(env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'projects');
const slugOf = (dir) => path.resolve(dir).replace(/[^A-Za-z0-9]/g, '-');

// Oturum kimliği ortamdaysa kesin eşleşme aranır; yoksa yalnız bu klasörde açılmış en yeni kayıt kullanılır.
// Üst klasörde açılmış sohbet kimliksiz tahmin edilmez: başka projenin sohbetini kaydetme riski var.
export function findTranscript(root, env = process.env) {
  const base = projectsDir(env);
  if (env.KEEL_SOHBET === '0' || !isDir(base)) return '';
  const id = String(env.CLAUDE_CODE_SESSION_ID ?? '').trim();
  if (/^[\w-]+$/.test(id)) {
    for (const d of readdirSync(base)) {
      const f = path.join(base, d, `${id}.jsonl`);
      if (existsSync(f)) return f;
    }
    return '';
  }
  const want = slugOf(root).toLowerCase();
  const dir = readdirSync(base).find((d) => d.toLowerCase() === want);
  if (!dir) return '';
  return readdirSync(path.join(base, dir)).filter((f) => f.endsWith('.jsonl')).map((f) => path.join(base, dir, f))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0] ?? '';
}

// ── Ham kaydı okuma ──
const cleanUser = (t) => String(t ?? '')
  .replace(/<(system-reminder|artifact-view-context|local-command-stdout|local-command-caveat)\b[^>]*>[\s\S]*?<\/\1>/g, '')
  .replace(/<!-- attach -->/g, '').trim()
  .replace(/^(?:\[SYSTEM NOTIFICATION[\s\S]*|<task-notification>[\s\S]*)$/, '');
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

// Döner: { id, items: [{ who, at, text } | { who: 'işlem', acts }], broken }. broken: okunamayan satır sayısı.
export function readClaudeTranscript(file) {
  const items = [];
  const seen = new Set();
  let acts = [];
  let broken = 0;
  let id = path.basename(file, '.jsonl');
  const flush = () => { if (acts.length) items.push({ who: 'işlem', acts }); acts = []; };
  const say = (who, at, text) => { if (text) { flush(); items.push({ who, at, text }); } };
  for (const line of jsonLines(file)) {
    if (!line.trim()) continue;
    let d;
    try { d = JSON.parse(line); } catch { broken++; continue; }
    if (d.sessionId) id = String(d.sessionId);
    if (d.isCompactSummary) { flush(); items.push({ who: 'not', text: 'Sohbet uzadığı için araç önceki bölümü burada kendi içinde özetledi; konuşma kesintisiz sürdü.' }); continue; }
    if (d.isSidechain || d.isMeta) continue;
    const at = d.timestamp;
    if (d.type === 'user') say('Kullanıcı', at, cleanUser(textOf(d.message?.content)));
    else if (d.type === 'attachment') {
      const k = d.attachment ?? {};
      if (k.type === 'queued_command') say('Kullanıcı (iş sürerken)', at, cleanUser(textOf(k.prompt)));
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
const TOKENS = /\b(?:sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_\w{20,}|xox[abprs]-[\w-]{10,}|AKIA[0-9A-Z]{16}|eyJ[\w-]{20,}\.[\w-]+(?:\.[\w-]+)?|SUA[A-Z0-9]{40,})/g;
const PEM = /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g;
export function maskChat(text) {
  return maskSecrets(String(text).replace(PEM, '[gizlendi]').replace(TOKENS, '[gizlendi]'), { prose: true })
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[e-posta]')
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

export function renderTranscript({ id, items }, tz) {
  return `<!-- sohbet:${id} -->
# Sohbetin tam dökümü

Bütün mesajlar, sırasıyla. Saat dilimi: ${tz}. Dökümde olmayanlar: komut çıktıları, okunan dosyaların içeriği,
ajanın iç notları ve sistem iletileri. Sır, e-posta, IP ve kullanıcı klasörü maskelendi.

${items.map((x) => renderItem(x, tz)).join('\n\n')}
`;
}

function summarySkeleton({ id, title, dumpRel, tids }) {
  return `<!-- sohbet:${id} -->
# Sohbet özeti — ${title}

- **Tam döküm:** ${dumpRel ? `\`${dumpRel}\`` : 'yok (bu aracın ham kaydı okunamıyor)'}
- **Talimatlar:** ${tids.length ? tids.join(', ') : 'yok'}

${SECTIONS.map(([k, h, hint], i) => `## ${i + 1}. ${h}\n<!-- @id:${k} @required:true -->\n${TODO} — ${hint}\n<!-- @end -->`).join('\n\n')}
`;
}

const card = (root) => { try { return JSON.parse(read(path.join(root, 'agent.config.json'))); } catch { return {}; } };
const markOf = (file) => MARK.exec(read(file).slice(0, 400))?.[1] ?? '';
const isDump = (file) => /^# Sohbetin tam dökümü/m.test(read(file).slice(0, 600));
const slug = (s) => String(s).toLocaleLowerCase('tr-TR').replace(/[çğıöşü]/g, (c) => 'cgiosu'['çğıöşü'.indexOf(c)]).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);

export function saveChat(root, { name = '', source = '', tz = 'Europe/Istanbul', env = process.env, summary = true } = {}) {
  const file = source ? path.resolve(source) : findTranscript(root, env);
  if (source && !existsSync(file)) return { error: `ham kayıt yok: ${file}` };
  const chat = file ? readClaudeTranscript(file) : null;
  const talk = chat?.items.filter((x) => x.at) ?? [];
  if (file && !talk.length) return { error: `ham kayıtta mesaj bulunamadı: ${path.basename(file)}` };
  const date = (talk.length ? stamp(talk[0].at, tz) : stamp(Date.now(), tz)).slice(0, 10);
  const id = chat?.id ?? `${date}-${slug(name) || 'sohbet'}`;
  const base = `${date}-${slug(name) || id.slice(0, 8)}`;
  const toGit = card(root)?.sohbet?.dokum === 'git';
  const out = { id, users: talk.filter((x) => x.who.startsWith('Kullanıcı')).length, agents: talk.filter((x) => x.who.startsWith('Ajan')).length, broken: chat?.broken ?? 0, dump: '', summary: '', created: false };

  if (chat) {
    const dir = toGit ? path.join(root, SUMMARY_DIR) : workPath(root, 'sohbet');
    const old = mdFiles(dir).find((f) => isDump(f) && markOf(f) === id);
    const target = old ?? path.join(dir, `${base}-dokum.md`);
    mkdirSync(dir, { recursive: true });
    writeFileSync(target, renderTranscript(chat, tz));
    out.dump = path.relative(root, target).split(path.sep).join('/');
    // Yazılan dosya geri okunur: her mesaj sırasıyla yerinde mi?
    const back = read(target);
    let pos = 0;
    out.missing = talk.filter((x) => { const i = back.indexOf(renderItem(x, tz).replace(/\r\n/g, '\n'), pos); if (i < 0) return true; pos = i; return false; }).length;
  }
  if (!summary) return out;
  const dir = path.join(root, SUMMARY_DIR);
  const old = mdFiles(dir).find((f) => !isDump(f) && markOf(f) === id);
  const target = old ?? path.join(dir, `${base}-ozet.md`);
  if (!old && !existsSync(target)) {
    mkdirSync(dir, { recursive: true });
    const tids = loadLedger(root).filter((e) => e.date >= date).map((e) => e.id);
    writeFileSync(target, summarySkeleton({ id, title: name || date, dumpRel: out.dump, tids }));
    out.created = true;
  }
  out.summary = path.relative(root, target).split(path.sep).join('/');
  return out;
}

export function chatProblems(root) {
  const problems = [];
  for (const f of mdFiles(path.join(root, SUMMARY_DIR))) {
    if (isDump(f) || !markOf(f)) continue;
    const text = read(f);
    const rel = path.relative(root, f).split(path.sep).join('/');
    const n = text.split(TODO).length - 1;
    if (n) problems.push(`${rel}: ${n} bölüm yazılmamış (${TODO})`);
  }
  return problems;
}

// Açılış raporu: devralan ajanın okuyacağı son özet (ada göre değil, sohbet tarihine göre: ad tarihle başlar).
export function latestSummary(root) {
  const all = mdFiles(path.join(root, SUMMARY_DIR)).filter((f) => !isDump(f) && markOf(f));
  const last = all.sort((a, b) => statSync(a).mtimeMs - statSync(b).mtimeMs).at(-1);
  return last ? path.relative(root, last).split(path.sep).join('/') : '';
}

export function runSohbetCli({ root, _ = [], ad = '', kaynak = '', tz = '', json = false, env = process.env, log = console.log, err = console.error } = {}) {
  const cmd = String(_[0] ?? 'list');
  if (cmd === 'kaydet') {
    let r;
    try { r = saveChat(root, { name: ad, source: kaynak, tz: tz || 'Europe/Istanbul', env }); }
    catch (e) { r = { error: e.message }; }
    if (r.error) { err(`sohbet kaydet: ${r.error}`); return 2; }
    if (json) log(JSON.stringify(r, null, 2));
    else {
      if (r.dump) log(`döküm: ${r.dump} (${r.users} kullanıcı, ${r.agents} ajan mesajı)${r.dump.startsWith('.agentwork/') ? ' — yalnız bu bilgisayarda' : ''}`);
      else log('döküm: yok — bu aracın ham kaydı bulunamadı; yalnız özet yazılır (Claude Code kaydı için --kaynak <dosya>)');
      if (r.broken) log(`  [UYARI] ham kayıtta okunamayan ${r.broken} satır atlandı`);
      if (r.missing) log(`  [HATA] ${r.missing} mesaj dökümde yok`);
      log(`özet: ${r.summary}${r.created ? ' — iskelet açıldı, skills/sohbet-kaydi/SKILL.md adımlarıyla doldur' : ' — duruyor; yeni konuşmayı ekle'}`);
    }
    return r.missing ? 2 : 0;
  }
  if (cmd === 'check') {
    const p = chatProblems(root);
    for (const x of p) log(`  [SOHBET] ${x}`);
    log(p.length ? `sohbet check: ${p.length} bulgu` : 'sohbet check: TAMAM');
    return p.length ? 2 : 0;
  }
  if (cmd === 'list') {
    const all = [...mdFiles(path.join(root, SUMMARY_DIR)), ...mdFiles(workPath(root, 'sohbet'))].filter(markOf);
    for (const f of all) log(`  ${isDump(f) ? 'döküm' : 'özet '} ${path.relative(root, f).split(path.sep).join('/')}`);
    if (!all.length) log(`  (kayıt yok) — ${SUMMARY_DIR}/, ${workRel('sohbet')}/`);
    return 0;
  }
  err(`sohbet: bilinmeyen alt komut: ${cmd} (kaydet | list | check)`);
  return 2;
}
