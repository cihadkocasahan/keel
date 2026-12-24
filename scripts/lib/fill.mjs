// fill.mjs — şema cevaplarını şablondaki anchor'lara basar, anchor'lı markdown üretir (eski fill.ps1).
//   node scripts/keel.mjs fill <şema> [--answers <dosya>] [--out <yol>] [--only a.md,b.md] [--root <kök>]
// Satır içi alan: {{ANS:KEY}} her geçtiği yerde. Blok: <!-- @id:KEY ... --> ... <!-- @end --> arası
// (ilk eşleşen blok); işaretler korunur, gövde cevapla değişir.
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { readText } from './util.mjs';

export function resolveSchema(root, name) {
  if (existsSync(name) && statSync(name).isFile()) return path.resolve(name);
  const candidate = path.join(root, '.agents/schemas', name + '.json');
  if (existsSync(candidate)) return candidate;
  const dir = path.join(root, '.agents/schemas');
  const available = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)) : [];
  throw Object.assign(new Error(`Şema bulunamadı: '${name}'. Mevcut şemalar: ${available.join(', ')}`), { exitCode: 2 });
}

export const loadSchema = (file) => JSON.parse(readText(file));

// Blok gövdesini değiştirir; anahtar tam eşleşmeli (ADR ile ADR_X ayrı).
export function setBlock(text, key, value) {
  const open = '<!-- @id:';
  let pos = 0;
  for (;;) {
    const i = text.indexOf(open, pos);
    if (i < 0) return text;
    const ks = i + open.length;
    let j = ks;
    while (j < text.length && !/\s/.test(text[j]) && text[j] !== '>' && text[j] !== '-') j++;
    if (text.slice(ks, j) !== key) { pos = ks; continue; }
    const openEnd = text.indexOf('-->', j);
    if (openEnd < 0) return text;
    const endIdx = text.indexOf('<!-- @end -->', openEnd);
    if (endIdx < 0) { console.warn(`UYARI: '${key}' bloğu açılmış ama '<!-- @end -->' ile kapatılmamış.`); return text; }
    return text.slice(0, openEnd + 3) + '\r\n' + String(value).trimEnd() + '\r\n' + text.slice(endIdx);
  }
}

export function fillText(template, answers) {
  let text = template;
  let inline = 0;
  let blocks = 0;
  for (const [key, raw] of Object.entries(answers ?? {})) {
    const val = raw === null || raw === undefined ? '' : String(raw);
    const token = `{{ANS:${key}}}`;
    if (text.includes(token)) { const before = text; text = text.split(token).join(val); if (text !== before) inline++; }
    if (text.includes('<!-- @id:' + key)) { const before = text; text = setBlock(text, key, val); if (text !== before) blocks++; }
  }
  return { text, inline, blocks };
}

const norm = (p) => String(p).replace(/\\/g, '/').replace(/^[./]+/, '').toLowerCase();

export function fillTargets(schema, { out, only = [] } = {}) {
  if (out) {
    if (schema.outputs) console.warn('UYARI: Bu şema çoklu çıktı tanımlıyor; --out verildiği için yalnızca tek dosya üretildi.');
    if (!String(schema.template ?? '').trim()) throw Object.assign(new Error('--out verildi ama şema "template" tanımlamıyor.'), { exitCode: 2 });
    return [{ template: String(schema.template), output: out }];
  }
  if (schema.outputs) {
    const sel = only.map(norm);
    return schema.outputs.filter((o) => !sel.length || sel.includes(norm(o.output))).map((o) => ({ template: String(o.template), output: String(o.output) }));
  }
  if (!String(schema.output ?? '').trim()) throw Object.assign(new Error('Bu şema çıktı yolu tanımlamıyor. --out ver, ör: --out docs/adr/0002-karar.md'), { exitCode: 2 });
  return [{ template: String(schema.template), output: String(schema.output) }];
}

export function fill(root, schemaName, { answers, out, only = [], log = console.log } = {}) {
  const schemaFile = resolveSchema(root, schemaName);
  const schema = loadSchema(schemaFile);
  const answersFile = answers ? (path.isAbsolute(answers) ? answers : path.join(root, answers)) : path.join(root, '.answers', schema.id + '.json');
  if (!existsSync(answersFile)) throw Object.assign(new Error(`Cevap dosyası yok: ${answersFile}\nÖnce çalıştır: node scripts/keel.mjs ask ${schema.id}`), { exitCode: 2 });
  const ans = JSON.parse(readText(answersFile));
  const targets = fillTargets(schema, { out, only });
  if (!targets.length) throw Object.assign(new Error('Seçilen çıktı bulunamadı. --only: ' + only.join(', ')), { exitCode: 2 });

  let totalBlocks = 0, totalInline = 0, stale = 0;
  const remaining = new Set();
  const written = [];
  for (const t of targets) {
    // Lite projede keel şablonları .agents/ altında durur (ADR 0016): templates/x.md → .agents/templates/x.md.
    const tpl = path.isAbsolute(t.template) ? t.template
      : [path.join(root, t.template), path.join(root, '.agents', t.template)].find((p) => existsSync(p)) ?? path.join(root, t.template);
    if (!existsSync(tpl)) throw Object.assign(new Error(`Şablon bulunamadı: ${tpl}`), { exitCode: 2 });
    const { text, inline, blocks } = fillText(readText(tpl), ans);
    const outPath = path.isAbsolute(t.output) ? t.output : path.join(root, t.output);
    mkdirSync(path.dirname(outPath), { recursive: true });
    const existed = existsSync(outPath);
    writeFileSync(outPath, text);
    const rel = path.relative(root, outPath).split(path.sep).join('/');
    log(`[ok] ${rel.padEnd(28)} ${blocks} blok, ${inline} satır içi${existed ? '  (güncellendi)' : ''}`);
    written.push(rel);
    totalBlocks += blocks; totalInline += inline;
    for (const m of text.matchAll(/\{\{ANS:[^}]*\}\}/g)) remaining.add(m[0]);
    stale += (text.match(/\(doldurulacak/g) ?? []).length;
  }
  log('');
  log(`Cevaplar : ${answersFile}`);
  log(`Toplam   : ${totalBlocks} blok, ${totalInline} satır içi alan, ${targets.length} dosya`);
  if (remaining.size) console.warn(`UYARI: Çözülmemiş ${remaining.size} placeholder: ${[...remaining].join(', ')}`);
  if (stale) console.warn(`UYARI: '${stale}' adet '(doldurulacak)' metni kaldı. Şemada karşılığı olmayan bölümü elle doldur veya şemaya soru ekle.`);
  return { written, blocks: totalBlocks, inline: totalInline, remaining: [...remaining], stale };
}

export function runFillCli({ root, schema, answers, out, only }) {
  if (!schema) { console.error('fill: şema gerekli — node scripts/keel.mjs fill <şema> [--answers] [--out] [--only a,b]'); return 2; }
  try {
    fill(root, schema, { answers, out, only: only ? String(only).split(',').map((s) => s.trim()).filter(Boolean) : [] });
    return 0;
  } catch (e) { console.error(`fill: ${e.message}`); return e.exitCode ?? 1; }
}
