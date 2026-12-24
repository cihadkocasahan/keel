#!/usr/bin/env node
// handoff-check.mjs — PowerShell olmayan ortamlar için asgari devir kapısı.
// verify.ps1'in yerini almaz; R01-R24'ün tamamını uygulamaz.
// Amacı: bash-only bir sandıkta bile "devredilebilir mi" sorusuna ölçülebilir cevap vermek.
// Kapsam: çözülmemiş placeholder · boş @required blok · devir tutarlılığı (full: CONTEXT NEXT = handoff NEXT; lite: adım satırları dolu)
// Kullanım: node scripts/handoff-check.mjs   (çıkış 0 = geçti, 1 = FAIL)

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { basename, join, dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
// Kök: keel deposunda <kök>/scripts, üretilen projede <kök>/.agents/bin (ADR 0016).
const root = basename(here) === 'bin' && basename(dirname(here)) === '.agents' ? resolve(here, '..', '..') : resolve(here, '..');
const skipDirs = new Set(['.git', 'node_modules', '.answers', 'templates', '.agentwork', '.zwork']);

const fails = [];
const pass = (name) => console.log(`[PASS] ${name}`);
const fail = (name, detail) => {
  console.log(`[FAIL] ${name}  ${detail ?? ''}`.trimEnd());
  fails.push(name);
};

const stripCode = (text) => text.replace(/`[^`]*`/g, '');

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    if (skipDirs.has(entry)) continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (entry.endsWith('.md')) out.push(full);
  }
  return out;
}

function read(file) {
  return existsSync(file) ? readFileSync(file, 'utf8') : '';
}

function block(text, id) {
  const open = new RegExp(`<!--\\s*@id:${id}([^>]*)-->`);
  const m = open.exec(text);
  if (!m) return null;
  const end = text.indexOf('<!-- @end -->', m.index + m[0].length);
  if (end < 0) return null;
  return text.slice(m.index + m[0].length, end).trim();
}

const normalize = (s) =>
  (s ?? '')
    .replace(/\s+/g, ' ')
    .replace(/^\d+\.\s*/, '')
    .trim()
    .toLowerCase();

// ── 1) Üretilen dokümanlar: placeholder kalmadı mı ─────────────────────────
const docs = [];
for (const base of ['docs', 'specs']) docs.push(...walk(join(root, base)));
const contextPath = join(root, 'CONTEXT.md');
if (existsSync(contextPath)) docs.push(contextPath);

const dirty = [];
for (const file of docs) {
  const scan = stripCode(read(file));
  if (scan.includes('{{ANS:') || scan.includes('(doldurulacak')) {
    dirty.push(relative(root, file).replace(/\\/g, '/'));
  }
}
if (dirty.length === 0) pass('placeholder yok (docs/, specs/, CONTEXT.md)');
else fail('placeholder kaldı', dirty.join(', '));

// ── 2) Zorunlu bloklar boş değil mi ───────────────────────────────────────
const requiredFiles = [...docs];
for (const base of ['skills', 'teams']) {
  for (const file of walk(join(root, base))) {
    if (file.endsWith('SKILL.md') || file.endsWith('TEAM.md')) requiredFiles.push(file);
  }
}
const empty = [];
const seen = new Set();
for (const file of requiredFiles) {
  if (seen.has(file)) continue;
  seen.add(file);
  const scan = stripCode(read(file));
  const re = /<!--\s*@id:([A-Z0-9_]+)([^>]*)-->/g;
  let m;
  while ((m = re.exec(scan)) !== null) {
    if (!m[2].includes('@required:true')) continue;
    const end = scan.indexOf('<!-- @end -->', m.index + m[0].length);
    if (end < 0) continue;
    const body = scan.slice(m.index + m[0].length, end).trim();
    if (body.length === 0) empty.push(`${relative(root, file).replace(/\\/g, '/')}#${m[1]}`);
  }
}
if (empty.length === 0) pass('boş @required blok yok');
else fail('boş @required blok', empty.join(', '));

// ── 3) Devir tutarlılığı: CONTEXT NEXT = handoff NEXT ─────────────────────
const context = read(contextPath);
const handoff = read(join(root, 'docs/handoff.md'));
const bullet = (text, label) => {
  const m = new RegExp(`\\*\\*${label}:\\*\\*\\s*(.+)`).exec(text);
  return m ? m[1].trim() : '';
};
const hasAnchors = block(context, 'NEXT') !== null || block(handoff, 'NEXT') !== null;
if (hasAnchors) {
  // full profil: anchor'lı NEXT blokları ve birebir eşitlik
  const nextContext = normalize(block(context, 'NEXT'));
  const nextHandoff = normalize(block(handoff, 'NEXT'));
  if (!nextContext) fail('CONTEXT NEXT dolu', 'blok yok veya boş');
  else if (!nextHandoff) fail('handoff NEXT dolu', 'blok yok veya boş');
  else if (nextContext !== nextHandoff) fail('CONTEXT NEXT = handoff NEXT', `[${nextContext}] ≠ [${nextHandoff}]`);
  else pass('CONTEXT NEXT = handoff NEXT');
} else {
  // lite profil: anchor üretilmez; iki dosyada da "sıradaki adım" satırı dolu olmalı (metinler farklı olabilir)
  const ctxStep = bullet(context, 'Sıradaki adım');
  const hoStep = bullet(handoff, 'Sonraki adım');
  if (!ctxStep) fail('CONTEXT "Sıradaki adım" dolu', 'satır yok veya boş (lite: **Sıradaki adım:** ...)');
  else if (!hoStep) fail('handoff "Sonraki adım" dolu', 'satır yok veya boş (lite: **Sonraki adım:** ...)');
  else pass('lite: CONTEXT "Sıradaki adım" ve handoff "Sonraki adım" dolu (birebir eşitlik yalnız full profilde aranır)');
}

// ── Özet ──────────────────────────────────────────────────────────────────
console.log('');
if (fails.length > 0) {
  console.log(`HANDOFF CHECK: ${fails.length} FAIL — bu hâliyle devredilmez.`);
  process.exit(1);
}
console.log(`HANDOFF CHECK: TAMAM (asgari ölçüm — tam denetim: node ${relative(root, join(here, 'keel.mjs')).split('\\').join('/')} verify)`);
process.exit(0);
