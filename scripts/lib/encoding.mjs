// encoding.mjs — kodlama bütünlüğü (ADR 0030): ajanın ya da aracın bozduğu metin dosyalarını yakalar.
//
//   node <bin>/keel.mjs encoding                   tarar; yeni bozulma varsa çıkış 1 (temel çizgideki eski borç hariç)
//   node <bin>/keel.mjs encoding --baseline        bugünkü bulguları eski borç olarak .agents/encoding-baseline.json'a yazar
//   node <bin>/keel.mjs encoding --fix-bom         BOM'u düzeltir: .ps1 (ASCII dışı) ekler, diğer metin dosyalarından kaldırır
//   node <bin>/keel.mjs encoding --files a,b [--json]
//
// Bozulma türleri (FAIL sınıfı; verify R36):
//   invalid-utf8  dosya UTF-8 olarak çözülemiyor (ör. cp1254/ANSI ile yazılmış)
//   replacement   U+FFFD var: bir araç çözemediği baytı "?" kutusuna çevirmiş, asıl harf kaybolmuş
//   mojibake      çift kodlanmış metin: UTF-8 baytları cp1252/latin1 sanılıp yeniden yazılmış (ç → "Ã" + "§" gibi)
//   ps1-bom       ASCII dışı karakter taşıyan .ps1 BOM'suz: Windows PowerShell 5.1 ANSI okur, Türkçe bozulur
// Bilgi (yalnız bu komut gösterir, verify'a girmez):
//   bom           .ps1 dışı metin dosyasında BOM (JSON ayrıştırıcıları ve bazı araçlar takılır; --fix-bom kaldırır)
//
// Kapsam: git'in izlediği ve yok sayılmayan metin dosyaları (git yoksa dizin gezilir). Eski kodlamayı meşru olarak
// kullanan türler (Delphi/Pascal .pas/.dfm/.dpr/.inc, .bat/.cmd) ve tests/fixtures taranmaz. Markdown'da ters tırnak
// içindeki metin taranmaz (bozulmayı anlatan doküman örnek verebilsin).
// Eski projede bugün var olan bozulma işi durdurmasın diye temel çizgi (baseline) vardır: aynı içerikle duran dosya
// sayılmaz; dosya değişince yeniden denetlenir. Göç (0.45.0) temel çizgiyi bir kez yazar.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { stateRootFor } from './harness.mjs';

export const BASELINE_PATH = '.agents/encoding-baseline.json';
const TEXT = /\.(md|markdown|mjs|cjs|js|jsx|ts|tsx|json|jsonc|yml|yaml|toml|ini|cfg|ps1|psm1|psd1|sh|bash|rules|tpl|txt|html|htm|css|scss|py|rs|go|sql|xml|csv|env\.example|editorconfig|gitignore|gitattributes)$/i;
const NAMED = /(^|\/)(VERSION|pre-commit|Dockerfile|Makefile|LICENSE|NOTICE)$/;
const SKIP = /(^|\/)(node_modules|\.git|\.agentwork|\.zwork|target|dist|build|tests\/fixtures|vendor)\//;
const MAX = 2 * 1024 * 1024;
const BOM = [0xef, 0xbb, 0xbf];

// Çift kodlama imzaları. Kaynakta bozuk metin durmasın diye karakter kodlarıyla kurulur.
const C = (...cp) => String.fromCharCode(...cp);
// UTF-8 öncü baytı (Ã Ä Å Â â) + cp1252/latin1 devam baytının harf karşılığı.
const LEAD = C(0xc3, 0xc4, 0xc5);
// Devam baytı (0x80–0xBF): latin1 okununca aynı kod noktası, cp1252 okununca 0x80–0x9F aralığı özel harfe döner.
const CP1252 = C(0x20ac, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, 0x0160, 0x2039, 0x0152, 0x017d, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x02dc, 0x2122, 0x0161, 0x203a, 0x0153, 0x017e, 0x0178);
const esc = (s) => [...s].map((ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}`).join('');
const CONT = `\\u0080-\\u00bf${esc(CP1252)}`;
// İki baytlı harf (Ã Ä Å + devam), üç baytlı noktalama (â + iki devam: — ’ “ → …), Â + devam (· « » ° NBSP).
const MOJIBAKE = new RegExp(`[${esc(LEAD)}][${CONT}]|${esc(C(0xe2))}[${CONT}][${CONT}]|${esc(C(0xc2))}[\\u00a0-\\u00bf]`);
const REPLACEMENT = C(0xfffd);

const git = (root, args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 });

export function listTextFiles(root) {
  let rels;
  try { rels = git(root, ['ls-files', '-co', '--exclude-standard', '-z']).split('\0').filter(Boolean); } catch { rels = null; }
  if (!rels) {
    rels = [];
    const visit = (dir) => {
      let ents; try { ents = readdirSync(dir, { withFileTypes: true }); } catch { return; }
      for (const e of ents) {
        const full = path.join(dir, e.name);
        const rel = path.relative(root, full).split(path.sep).join('/');
        if (e.isDirectory()) { if (!SKIP.test(rel + '/')) visit(full); } else if (e.isFile()) rels.push(rel);
      }
    };
    visit(root);
  }
  return rels.map((r) => r.replace(/\\/g, '/')).filter((r) => !SKIP.test(r) && (TEXT.test(r) || NAMED.test(r))).sort();
}

const lineOf = (text, idx) => text.slice(0, idx).split('\n').length;
const stripCodeSpans = (t) => t.replace(/```[\s\S]*?```/g, (m) => m.replace(/[^\n]/g, ' ')).replace(/`[^`\n]*`/g, (m) => ' '.repeat(m.length));

// Tek dosyanın bulguları: [{ kind, line?, sample? }]
export function checkBuffer(rel, buf) {
  const out = [];
  if (buf.includes(0)) return out; // ikili
  const hasBom = buf.length >= 3 && buf[0] === BOM[0] && buf[1] === BOM[1] && buf[2] === BOM[2];
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(hasBom ? buf.subarray(3) : buf); } catch {
    out.push({ kind: 'invalid-utf8' });
    return out;
  }
  const scan = /\.(md|markdown)(\.tpl)?$/i.test(rel) ? stripCodeSpans(text) : text;
  const r = scan.indexOf(REPLACEMENT);
  if (r >= 0) out.push({ kind: 'replacement', line: lineOf(scan, r) });
  const m = MOJIBAKE.exec(scan);
  if (m) out.push({ kind: 'mojibake', line: lineOf(scan, m.index), sample: scan.slice(Math.max(0, m.index - 8), m.index + 10).replace(/\s+/g, ' ').trim() });
  const ps1 = /\.(ps1|psm1|psd1)$/i.test(rel);
  if (ps1 && !hasBom && /[^\x00-\x7f]/.test(text)) out.push({ kind: 'ps1-bom' });
  if (!ps1 && hasBom) out.push({ kind: 'bom', info: true });
  return out;
}

// Özet satır sonundan bağımsızdır: core.autocrlf'li başka klonda aynı dosya eski borç olarak tanınsın.
const sha = (buf) => createHash('sha256').update(Buffer.from(buf.toString('latin1').replace(/\r\n/g, '\n'), 'latin1')).digest('hex').slice(0, 16);

export function readBaseline(root) {
  const f = path.join(stateRootFor(root), BASELINE_PATH);
  if (!existsSync(f)) return {};
  try { return JSON.parse(readFileSync(f, 'utf8').replace(/^﻿/, '')).files ?? {}; } catch { return {}; }
}

// Tarama: { files, findings: [{ path, kind, line, sample, baseline, info }] }
export function scanEncoding(root, { files } = {}) {
  const list = files?.length ? files.map((f) => f.replace(/\\/g, '/')) : listTextFiles(root);
  const base = readBaseline(root);
  const findings = [];
  for (const rel of list) {
    const full = path.join(root, rel);
    let st; try { st = statSync(full); } catch { continue; }
    if (!st.isFile() || st.size > MAX) continue;
    const buf = readFileSync(full);
    const got = checkBuffer(rel, buf);
    if (!got.length) continue;
    const known = base[rel] && base[rel].sha === sha(buf);
    for (const g of got) findings.push({ path: rel, ...g, baseline: !g.info && !!known });
  }
  return { files: list.length, findings };
}

export const blocking = (findings) => findings.filter((f) => !f.info && !f.baseline);

export function writeBaseline(root) {
  const { findings } = scanEncoding(root);
  const files = {};
  for (const f of findings.filter((x) => !x.info)) {
    const buf = readFileSync(path.join(root, f.path));
    files[f.path] ??= { sha: sha(buf), kinds: [] };
    if (!files[f.path].kinds.includes(f.kind)) files[f.path].kinds.push(f.kind);
  }
  const file = path.join(stateRootFor(root), BASELINE_PATH);
  if (!Object.keys(files).length) return { count: 0, written: false };
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ schema: 1, note: 'eski kodlama borcu (ADR 0030): bu içerikle duran dosya verify R36 sayılmaz; dosya değişince yeniden denetlenir. keel.mjs encoding --baseline', files }, null, 2) + '\n');
  return { count: Object.keys(files).length, written: true };
}

// BOM düzeltmesi: yalnız BOM baytları değişir, metin aynı kalır.
export function fixBom(root, { files } = {}) {
  const changed = [];
  for (const f of scanEncoding(root, { files }).findings) {
    const full = path.join(root, f.path);
    const buf = readFileSync(full);
    if (f.kind === 'bom') { writeFileSync(full, buf.subarray(3)); changed.push(`${f.path} (BOM kaldırıldı)`); }
    if (f.kind === 'ps1-bom') { writeFileSync(full, Buffer.concat([Buffer.from(BOM), buf])); changed.push(`${f.path} (BOM eklendi)`); }
  }
  return changed;
}

const LABEL = {
  'invalid-utf8': 'UTF-8 değil (ANSI/cp1254 ile yazılmış olabilir)',
  replacement: 'U+FFFD var (çözülemeyen bayt, harf kaybolmuş)',
  mojibake: 'çift kodlanmış metin',
  'ps1-bom': 'ASCII dışı .ps1 BOM\'suz (PowerShell 5.1 bozar)',
  bom: 'BOM var (.ps1 dışı)',
};
export const describe = (f) => `${f.path}${f.line ? `:${f.line}` : ''} — ${LABEL[f.kind] ?? f.kind}${f.sample ? ` [${f.sample}]` : ''}`;

export function runEncodingCli({ root, baseline = false, fixBom: fix = false, files, json = false, log = console.log } = {}) {
  const bin = existsSync(path.join(root, '.agents/bin/keel.mjs')) ? '.agents/bin' : 'scripts';
  const list = files && files !== true ? String(files).split(',').map((s) => s.trim()).filter(Boolean) : undefined;
  if (baseline) {
    const r = writeBaseline(root);
    log(r.written ? `encoding: ${BASELINE_PATH} yazıldı — ${r.count} dosya eski borç olarak kaydedildi` : 'encoding: bozulma yok, temel çizgi gerekmedi');
    return 0;
  }
  if (fix) {
    const ch = fixBom(root, { files: list });
    for (const c of ch) log(`  ${c}`);
    log(`encoding --fix-bom: ${ch.length} dosya`);
  }
  const r = scanEncoding(root, { files: list });
  if (json) { log(JSON.stringify(r, null, 2)); return blocking(r.findings).length ? 1 : 0; }
  const block = blocking(r.findings);
  const old = r.findings.filter((f) => f.baseline);
  const info = r.findings.filter((f) => f.info);
  for (const f of block) log(`FAIL ${describe(f)}`);
  for (const f of old) log(`eski borç ${describe(f)}`);
  for (const f of info) log(`bilgi ${describe(f)}`);
  log(`encoding: ${r.files} dosya · yeni bozulma ${block.length} · eski borç ${old.length} · bilgi ${info.length}`);
  if (block.length) log(`Düzeltme: dosyayı UTF-8 olarak yeniden yaz (çift kodlanmışsa doğru metni geri koy, git diff ile karşılaştır); .ps1 için node ${bin}/keel.mjs encoding --fix-bom.`);
  return block.length ? 1 : 0;
}
