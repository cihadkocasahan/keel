// lint-ps-strings.mjs — PowerShell'siz çalışan kalıcı koruma.
// Sorun: çift tırnaklı (genişleyen) here-string `@" ... "@` içinde TEK backtick kaçış karakteridir.
//   `t -> TAB, `a -> BEL, `0 -> NUL, `$ -> literal $ ; bilinmeyen `X -> backtick düşer.
// Markdown kod span'i için yazılan `scripts/x.ps1` bu yüzden sessizce bozulur (örn. `teams -> <TAB>eams).
// Çözüm: kod span'i için backtick'i ikiye katla (``), literal $ için ``$ kullan, ya da @' ... '@ kullan.
//
// Kullanım: node tests/lint-ps-strings.mjs [dosya|klasör ...]   (varsayılan: scripts/ tests/)
// Çıkış: 0 temiz, 1 sorun var.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ESC = { 0: '\0', a: '\x07', b: '\b', e: '\x1b', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v', '`': '`', $: '$', '"': '"', "'": "'" };
const ALLOWED_LITERAL_DOLLAR = new Set(['$env']); // dokümanda bilerek literal ($env:AGENT_KIT_DIR)

function hereStrings(text) {
  const lines = text.split('\n');
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^\s*\$(\w+)\s*=\s*@"\s*$/);
    if (!m) continue;
    const body = [];
    let j = i + 1;
    while (j < lines.length && !lines[j].startsWith('"@')) body.push(lines[j++]);
    out.push({ name: m[1], line: i + 2, body: body.join('\n') });
    i = j;
  }
  return out;
}

function render(body) {
  let out = '';
  for (let i = 0; i < body.length; ) {
    const c = body[i];
    if (c === '`') {
      if (i + 1 < body.length) { const n = body[i + 1]; out += ESC[n] ?? n; i += 2; } else i += 1;
      continue;
    }
    if (c === '$') {
      if (body[i + 1] === '(') {
        let depth = 0, j = i + 1;
        for (; j < body.length; j++) { if (body[j] === '(') depth++; else if (body[j] === ')' && --depth === 0) break; }
        out += '\u0001EXPR\u0002'; i = j + 1; continue;
      }
      const m = body.slice(i).match(/^\$(\w+|\{[^}]+\}|env:\w+)/);
      if (m) { out += `\u0001VAR\u0002`; i += m[0].length; continue; }
    }
    out += c; i += 1;
  }
  return out;
}

function lintFile(file) {
  const text = readFileSync(file, 'utf8');
  const problems = [];
  for (const h of hereStrings(text)) {
    const r = render(h.body);
    const ctrl = new Set([...r].filter((ch) => ch.charCodeAt(0) < 32 && !'\n\r\u0001\u0002'.includes(ch)).map((ch) => JSON.stringify(ch)));
    if (ctrl.size) problems.push(`${path.relative(ROOT, file)}:${h.line} $${h.name}: kaçış yüzünden kontrol karakteri oluşur (${[...ctrl].join(', ')}) — \` kod span'ini \`\` ile yaz`);
    const lit = [...r.matchAll(/\$\w+/g)].map((m) => m[0]).filter((d) => !ALLOWED_LITERAL_DOLLAR.has(d));
    if (lit.length) problems.push(`${path.relative(ROOT, file)}:${h.line} $${h.name}: kaçışlı $ yüzünden doldurulmayan değişken kalır (${[...new Set(lit)].join(', ')})`);
  }
  return problems;
}

function* walk(p) {
  const st = statSync(p);
  if (st.isFile()) { if (p.endsWith('.ps1')) yield p; return; }
  for (const e of readdirSync(p)) {
    if (['.git', 'node_modules', 'projects', 'keels'].includes(e)) continue; // kopyalar kök dosyaların aynısı
    yield* walk(path.join(p, e));
  }
}

const targets = process.argv.slice(2).map((a) => path.resolve(a));
if (!targets.length) targets.push(path.join(ROOT, 'scripts'), path.join(ROOT, 'tests'));
let all = [];
for (const t of targets) for (const f of walk(t)) all = all.concat(lintFile(f));
for (const p of all) console.log('[FAIL] ' + p);
console.log(all.length ? `LINT PS-STRINGS: ${all.length} SORUN` : 'LINT PS-STRINGS: TEMİZ');
process.exit(all.length ? 1 : 0);
