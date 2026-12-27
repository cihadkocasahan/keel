// ders.mjs — ders defteri (ADR 0045): hatadan çıkan ders `.agents/dersler.md` dosyasına yazılır, çözüme bağlanır.
//
//   node <bin>/keel.mjs lesson [list | check]            check: 0 temiz, 2 cevap bekleyen iz
//   node <bin>/keel.mjs lesson add --what "<ne oldu>" --reason "<neden yakalanmadı>" --level <otomatik|kapi|uyari|kural>
//        --solution "<ne değişti>" --evidence "<çözüm sökülünce kırmızı olan test ya da yer>" [--trace <iz,iz>] [--keel]
//   node <bin>/keel.mjs lesson none --trace <iz,iz> --why "<neden ders değil>"
//   node <bin>/keel.mjs lesson approve <D-…> --by user [--note "<yer>"]   genel ders kurala dönüşür
//   node <bin>/keel.mjs lesson apply <ürün klasörü>         [keel] ürünün Keel’e önerdiği dersleri öneri olarak alır
//
// İz: kodun görebildiği hata belirtisi. Düzeltilen ya da yeniden açılan talimat (T-…#n) ve geri alınan commit (sha).
// Her iz bir ders ya da "ders değil, çünkü…" cevabı ister; cevapsız iz kapanışı durdurur. Denetim künyedeki
// sdlc.ders anından başlar. Ajanın hiç fark etmediği hatayı kod göremez; onun yolu bağımsız incelemedir.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { loadLedger } from './instruction.mjs';
import { beforeSince, binRel, detectAgent, today, writeAtomic } from './util.mjs';
import { canonSub } from './aliases.mjs';
import { cardFor, stateRootFor } from './harness.mjs';

export const LESSONS = '.agents/lessons.md';
export const DUZEYLER = { otomatik: 'kod kendisi yapar', kapi: 'yapılmadan geçilmez', uyari: 'doğru anda hatırlatır', kural: 'yalnız yazılı kural' };
const HEAD = `# Ders defteri

> Hatadan çıkan ders ve çözümü (\`keel.mjs lesson\`). Çözüm düzeyi yukarıdan seçilir: otomatik, kapı, uyarı, kural.
> Ders çözümüyle birlikte yazılır ve kapanır; yeni kural yığını değildir. Proje adı, kişisel bilgi ve sır yazılmaz.
`;
const read = (p) => { try { return readFileSync(p, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n'); } catch { return ''; } };
const one = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const list = (s) => one(s).split(',').map((x) => x.trim()).filter(Boolean);
const FIELDS = [['ne', 'Ne oldu'], ['neden', 'Neden yakalanmadı'], ['duzey', 'Çözüm düzeyi'], ['cozum', 'Çözüm'], ['kanit', 'Kanıt'], ['iz', 'İz'], ['ajan', 'Ajan'], ['onay', 'Onay']];

export function parseLessons(text) {
  return [...String(text).matchAll(/^## (D-\d{8}-\d{2}) · (\S+)\n([\s\S]*?)(?=\n## D-|$(?![\s\S]))/gm)].map((m) => ({
    id: m[1], durum: m[2], ...Object.fromEntries(FIELDS.map(([k, ad]) => [k, new RegExp(`^- \\*\\*${ad}:\\*\\* (.*)$`, 'm').exec(m[3])?.[1] ?? ''])),
  }));
}
export const loadLessons = (root) => parseLessons(read(path.join(stateRootFor(root), LESSONS)));
function append(root, ...items) {
  const body = items.map((d) => `## ${d.id} · ${d.durum}\n\n${FIELDS.filter(([k]) => d[k]).map(([k, ad]) => `- **${ad}:** ${one(d[k])}`).join('\n')}\n`).join('\n');
  const file = path.join(stateRootFor(root), LESSONS);
  mkdirSync(path.dirname(file), { recursive: true });
  // Elle yazılmış notlar durur: dosya yeniden üretilmez, yalnız sonuna eklenir.
  writeAtomic(file, `${(read(file) || HEAD).trimEnd()}\n\n${body}`);
}
const nextId = (all) => { const p = `D-${today().replace(/-/g, '')}-`; return p + String(Math.max(0, ...all.filter((d) => d.id.startsWith(p)).map((d) => Number(d.id.slice(-2)))) + 1).padStart(2, '0'); };

// Kodun gördüğü izler; sdlc.ders yazılmamışsa denetim başlamamıştır.
export function traces(root) {
  const since = cardFor(root)?.sdlc?.ders ?? '';
  if (!since || Number.isNaN(Date.parse(since))) return [];
  const day = today(new Date(since));
  const out = [];
  for (const e of loadLedger(root)) {
    // Düzeltme satırı yalnız gün taşır: başlangıç günündeki düzeltmeler sorulmaz.
    const hits = String(e.correction ?? '').split(' → ').map((x) => /^(\d{4}-\d{2}-\d{2}): /.exec(x)?.[1]).filter(Boolean);
    hits.forEach((d, i) => { if (d > day) out.push({ iz: `${e.id}#${i + 1}`, ne: 'talimat düzeltildi ya da yeniden açıldı' }); });
  }
  const r = spawnSync('git', ['-C', root, 'log', `--since=${since}`, '-n', '200', '--grep=^This reverts commit', '--format=%h%x1f%s%x1f%aI', '--', '.'], { encoding: 'utf8' });
  if (r.status === 0) for (const l of r.stdout.split('\n').filter(Boolean)) { const [h, s, at] = l.split('\x1f'); /* rebase tarihi yeniler */ if (!beforeSince(at, since)) out.push({ iz: h, ne: `geri alınan commit: ${s}` }); }
  return out;
}
const answered = (ids, iz) => ids.some((x) => x === iz || (/^[0-9a-f]{7,40}$/.test(x) && (iz.startsWith(x) || x.startsWith(iz))));
export function openTraces(root) {
  const ids = loadLessons(root).flatMap((d) => list(d.iz));
  return traces(root).filter((t) => !answered(ids, t.iz));
}
export const pendingLessons = (root) => loadLessons(root).filter((d) => d.durum === 'öneri');

export function addLesson(root, o) {
  const bad = ['ne', 'neden', 'duzey', 'cozum', 'kanit'].filter((k) => !one(o[k]) || o[k] === true);
  if (bad.length) return { error: `eksik: ${bad.map((k) => `--${k}`).join(' ')}` };
  if (!DUZEYLER[o.duzey]) return { error: `--level şunlardan biri: ${Object.keys(DUZEYLER).join(', ')}` };
  const all = loadLessons(root);
  const agent = detectAgent(process.env);
  const d = { id: nextId(all), durum: o.keel ? 'öneri' : 'kapalı', ...(agent ? { ajan: agent } : {}), ...Object.fromEntries(['ne', 'neden', 'duzey', 'cozum', 'kanit', 'iz'].map((k) => [k, one(o[k] === true ? '' : o[k])])) };
  append(root, d);
  return { id: d.id, durum: d.durum };
}

export function runDersCli({ root, _ = [], by = '', why = '', note = '', json = false, log = console.log, err = console.error, ...o } = {}) {
  // Kanonik adlar İngilizce; Türkçe adlar takma ad (Q-057).
  const cmd = canonSub('lesson', _[0] ?? 'list');
  // İngilizce bayrak takma adları (doğrudan çağrıda da çalışsın).
  for (const [a, b] of [['what', 'ne'], ['reason', 'neden'], ['level', 'duzey'], ['solution', 'cozum'], ['evidence', 'kanit'], ['trace', 'iz']]) {
    if (o[a] !== undefined && o[b] === undefined) { o[b] = o[a]; delete o[a]; }
  }
  const bin = `node ${binRel(root)}/keel.mjs`;
  if (cmd === 'add') {
    const r = addLesson(root, o);
    if (r.error) { err(`lesson add: ${r.error}`); return 2; }
    log(`${r.id}: ${r.durum}${r.durum === 'öneri' ? ' — herkesi ilgilendiriyor; kurala dönüşmesini kullanıcı onaylar' : ''}${o.duzey === 'kural' ? '\n  yalnız yazılı kural en zayıf çözümdür: otomatik, kapı ya da uyarı mümkün değil mi?' : ''}`);
    return 0;
  }
  if (cmd === 'none') {
    const ids = list(o.iz === true ? '' : o.iz);
    if (!ids.length || !one(why)) { err('lesson none --trace <iz,iz> --why "<neden ders değil>"'); return 2; }
    const all = loadLessons(root);
    append(root, { id: nextId(all), durum: 'yok', ne: `ders değil: ${why}`, iz: ids.join(', ') });
    log(`${ids.join(', ')}: ders değil (${one(why)})`);
    return 0;
  }
  if (cmd === 'approve') {
    const all = loadLessons(root);
    const d = all.find((x) => x.id === _[1]);
    if (!d || d.durum !== 'öneri') { err(`lesson approve: onay bekleyen ders değil: ${_[1] ?? ''}`); return 2; }
    if (by !== 'user') { err('lesson approve: genel dersi yalnız kullanıcı onaylar (--by user)'); return 2; }
    const onay = `- **Onay:** kullanıcı, ${today()}${note ? ` — ${one(note)}` : ''}`;
    const text = read(path.join(root, LESSONS));
    const at = text.indexOf(`## ${d.id} · öneri`), next = text.indexOf('\n## ', at);
    const part = text.slice(at, next < 0 ? undefined : next).replace('· öneri', '· kapalı').replace(/(- \*\*[^\n]*)(?![\s\S]*\n- \*\*)/, (m) => `${m}\n${onay}`);
    writeAtomic(path.join(root, LESSONS), text.slice(0, at) + part + (next < 0 ? '' : text.slice(next)));
    log(`${d.id}: onaylandı`);
    return 0;
  }
  if (cmd === 'apply') {
    const from = _[1] ? path.resolve(String(_[1])) : '';
    if (!from || !existsSync(path.join(from, LESSONS))) { err('lesson apply <ürün klasörü>: ders defteri yok'); return 2; }
    let all = loadLessons(root), n = 0;
    const added = [];
    for (const d of pendingLessons(from)) {
      if (all.some((x) => x.ne === d.ne && x.cozum === d.cozum)) continue;
      added.push({ ...d, id: nextId(all), iz: '' }); all = [...all, added.at(-1)]; n++;
    }
    if (n) append(root, ...added);
    log(`lesson apply: ${n} öneri alındı (ürün adı yazılmaz; commit'ten önce metni oku)`);
    return 0;
  }
  if (cmd === 'check' || cmd === 'list') {
    const open = openTraces(root), wait = pendingLessons(root);
    if (json) { log(JSON.stringify({ bekleyen: open, oneri: wait, dersler: loadLessons(root) }, null, 2)); return cmd === 'check' && open.length ? 2 : 0; }
    if (cmd === 'list') for (const d of loadLessons(root)) log(`  ${d.id} [${d.durum}${d.duzey ? `, ${d.duzey}` : ''}] ${d.ne}`);
    for (const t of open) log(`  [DERS] ${t.iz}: ${t.ne}`);
    if (open.length) log(`  cevapla: ${bin} lesson add … --trace <iz> ya da lesson none --trace <iz> --why "<neden>"`);
    log(`lesson: ${open.length} cevap bekleyen iz, ${wait.length} onay bekleyen öneri`);
    return cmd === 'check' && open.length ? 2 : 0;
  }
  err(`lesson: bilinmeyen alt komut: ${cmd} (list | add | none | approve | apply | check)`);
  return 2;
}
