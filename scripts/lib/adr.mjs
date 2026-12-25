// adr.mjs — mimari karar kayıtları: sıradaki numara, şablondan yeni ADR, docs/adr/README.md listesi.
//
//   node keel.mjs adr next                         sıradaki dört haneli numara
//   node keel.mjs adr new --title "<başlık>" [--slug <konu>] [--answers <json>] [--status "<durum>"]
//        numarayı kendisi verir, .answers/adr-NNNN.json yazar, fill adr ile docs/adr/NNNN-<konu>.md üretir,
//        sonra listeyi yeniler. Cevap dosyasında olmayan bölüm "(doldurulacak" kalır; ajan doldurur.
//   node keel.mjs adr index [--check]              docs/adr/README.md içindeki listeyi diskten üretir
//        (--check: 0 güncel, 1 bayat). Liste işaretler arasındadır; dışındaki metin projenindir.
//   node keel.mjs adr list                         numara · durum · başlık
//
// Çıkış: 0 tamam · 1 bayat liste / yazılamadı · 2 kullanım hatası.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { readText, slugify, today } from './util.mjs';
import { refreshGraph } from './graph.mjs';

export const ADR_DIR = 'docs/adr';
export const ADR_README = 'docs/adr/README.md';
const BEGIN = '<!-- adr:list:begin -->';
const END = '<!-- adr:list:end -->';
const FILE = /^(\d{4})-(.+)\.md$/;
const fail = (message, exitCode = 2) => Object.assign(new Error(message), { exitCode });

// docs/adr/NNNN-*.md: numara, dosya, başlık ve durumun ilk cümlesi (bağlantı metni sadeleşir).
export function listAdrs(root) {
  const dir = path.join(root, ADR_DIR);
  if (!existsSync(dir)) return [];
  const out = [];
  for (const name of readdirSync(dir).filter((n) => FILE.test(n)).sort()) {
    const text = readText(path.join(dir, name));
    const no = FILE.exec(name)[1];
    const h1 = /^#\s+(.+)$/m.exec(text)?.[1]?.trim() ?? '';
    const title = h1.replace(/^ADR\s+\d+\s*[—–:-]\s*/i, '').trim() || FILE.exec(name)[2];
    const rawStatus = /^-\s*\*\*Durum:\*\*\s*(.+)$/m.exec(text)?.[1] ?? '';
    const status = rawStatus.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').split(/[;(]/)[0].trim() || '?';
    out.push({ no, file: name, title, status });
  }
  return out;
}

export function nextAdrNumber(root) {
  const nums = listAdrs(root).map((a) => Number(a.no));
  return String((nums.length ? Math.max(...nums) : 0) + 1).padStart(4, '0');
}

export const renderAdrList = (adrs) => (adrs.length
  ? adrs.map((a) => `- [ADR ${a.no} — ${a.title}](${a.file}) · ${a.status}`).join('\n')
  : '- (henüz ADR yok — node <bin>/keel.mjs adr new --title "<başlık>")');

const eol = (text) => (text.includes('\r\n') ? '\r\n' : '\n');

// README'nin olması gereken metni ve şu anki durumu döner. README yoksa liste beklenmez.
export function adrIndexState(root) {
  const file = path.join(root, ADR_README);
  if (!existsSync(file)) return { stale: false, reason: '', want: null };
  const text = readText(file);
  const nl = eol(text);
  const body = renderAdrList(listAdrs(root)).replace(/\n/g, nl);
  const block = `${BEGIN}${nl}${body}${nl}${END}`;
  const i = text.indexOf(BEGIN), j = text.indexOf(END);
  if (i < 0 || j < i) {
    const adrs = listAdrs(root);
    const want = text.replace(/\s+$/, '') + nl + nl + '## Liste' + nl + nl + block + nl;
    return { stale: adrs.length > 0, reason: 'liste işaretleri yok', want };
  }
  const want = text.slice(0, i) + block + text.slice(j + END.length);
  return { stale: want !== text, reason: want !== text ? 'diskteki ADR\'lerle uyuşmuyor' : '', want };
}

export function adrIndex(root, { check = false, log = console.log } = {}) {
  const st = adrIndexState(root);
  if (st.want === null) {
    if (check) { log(`adr index: ${ADR_README} yok (liste beklenmiyor)`); return 0; }
    mkdirSync(path.join(root, ADR_DIR), { recursive: true });
    writeFileSync(path.join(root, ADR_README), `# Mimari Karar Kayıtları (ADR)\n\nKilitli kararlar bu klasörde numaralı olarak tutulur. Yeni decision: \`node <bin>/keel.mjs adr new --title "<başlık>"\`; liste kendiliğinden yenilenir.\n\n## Liste\n\n${BEGIN}\n${renderAdrList(listAdrs(root))}\n${END}\n`);
    log(`adr index: ${ADR_README} yazıldı`);
    return 0;
  }
  if (!st.stale && st.want === readText(path.join(root, ADR_README))) { log('adr index: güncel'); return 0; }
  if (check && !st.stale) { log('adr index: güncel (liste işaretleri yok, ADR yok)'); return 0; }
  if (check) { log(`adr index: BAYAT — ${st.reason}; node <bin>/keel.mjs adr index`); return 1; }
  writeFileSync(path.join(root, ADR_README), st.want);
  log(`adr index: ${ADR_README} yenilendi (${listAdrs(root).length} ADR)`);
  return 0;
}

export async function adrNew(root, { title = '', slug = '', answers = '', status = '', log = console.log } = {}) {
  let ans = {};
  if (answers) {
    const file = path.isAbsolute(answers) ? answers : path.join(root, answers);
    if (!existsSync(file)) throw fail(`cevap dosyası yok: ${file}`);
    ans = JSON.parse(readText(file));
  }
  const t = String(title || ans.TITLE || '').trim();
  if (!t || /^\[\?\]/.test(t)) throw fail('adr new: --title "<başlık>" gerekli (ya da cevap dosyasında TITLE)');
  const no = nextAdrNumber(root);
  const s = slugify(slug || t);
  if (!s) throw fail('adr new: başlıktan dosya adı çıkmadı; --slug <konu> ver');
  const out = `${ADR_DIR}/${no}-${s}.md`;
  ans = { ...ans, NUMBER: no, TITLE: t, DATE: ans.DATE && /^\d{4}-\d{2}-\d{2}$/.test(ans.DATE) ? ans.DATE : today(), STATUS: status || (ans.STATUS && !/^\[\?\]/.test(ans.STATUS) ? ans.STATUS : 'Önerildi') };
  const ansRel = `.answers/adr-${no}.json`;
  mkdirSync(path.join(root, '.answers'), { recursive: true });
  writeFileSync(path.join(root, ansRel), JSON.stringify(ans, null, 2));
  const { fill } = await import('./fill.mjs');
  const r = fill(root, 'adr', { answers: ansRel, out, log: () => {} });
  log(`adr new: ${out} (ADR ${no})${r.stale ? ` — ${r.stale} bölüm "(doldurulacak": doldur` : ''}`);
  if (existsSync(path.join(root, ADR_README))) adrIndex(root, { log });
  refreshGraph(root);
  return { no, file: out, stale: r.stale };
}

export async function runAdrCli(o) {
  const root = o.root;
  const action = String(o._?.[0] ?? '').toLowerCase();
  const str = (v) => (v === undefined || v === true ? '' : String(v));
  try {
    if (action === 'next') { console.log(nextAdrNumber(root)); return 0; }
    if (action === 'list') {
      const adrs = listAdrs(root);
      if (!adrs.length) console.log('ADR yok');
      for (const a of adrs) console.log(`${a.no}  ${a.status.padEnd(14)}  ${a.title}`);
      return 0;
    }
    if (action === 'index') return adrIndex(root, { check: !!o.check });
    if (action === 'new') { await adrNew(root, { title: str(o.title), slug: str(o.slug), answers: str(o.answers), status: str(o.status) }); return 0; }
    console.error('adr: işlem gerekli — next | new --title "<başlık>" | index [--check] | list');
    return 2;
  } catch (e) {
    console.error(`adr: ${e.message}`);
    return e.exitCode ?? 1;
  }
}
