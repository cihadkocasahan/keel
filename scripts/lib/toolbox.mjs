// toolbox.mjs — araç disiplini (ADR 0023). Ajan bir iş için betik yazmadan önce sırayla bakar:
// oturumdaki MCP araçları → keel komutları → projenin kayıtlı araçları → stack'in kendi aracı → yeni araç.
// Aynı ihtiyaç ikinci kez geldiğinde geçici betik yazılmaz; iş `tools/<ad>.mjs` olarak kalıcı araca çevrilir
// ve `.agents/toolbox.json` kaydına girer. `scan` kayıtsız, çift dilli ve karışık dilli betikleri gösterir.
//
//   node <bin>/keel.mjs toolbox [list] [--json]
//   node <bin>/keel.mjs toolbox new <ad> --desc "<ne yapar>" [--force]
//   node <bin>/keel.mjs toolbox add <ad> --run "<komut>" --desc "<ne yapar>" [--file <yol>]
//   node <bin>/keel.mjs toolbox remove <ad>
//   node <bin>/keel.mjs toolbox run <ad> [argümanlar...]
//   node <bin>/keel.mjs toolbox scan [--json]       (0 temiz, 2 bulgu)
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { isKeelRoot } from './util.mjs';
import { readLock } from './lock.mjs';
import { stateRootFor } from './harness.mjs';

export const TOOLBOX_PATH = '.agents/toolbox.json';
const read = (p) => readFileSync(p, 'utf8').replace(/^﻿/, '');
const today = () => new Date().toISOString().slice(0, 10);
const SLUG = /^[a-z0-9][a-z0-9-]{0,47}$/;

export const LANGS = { '.mjs': 'node', '.js': 'node', '.cjs': 'node', '.ts': 'node', '.py': 'python', '.ps1': 'powershell', '.psm1': 'powershell', '.sh': 'shell', '.bash': 'shell', '.bat': 'cmd', '.cmd': 'cmd' };
const SCAN_DIRS = ['tools', 'scripts', 'tmp', 'temp', 'scratch', 'hack'];
const SKIP_DIRS = new Set(['node_modules', '.git', '.venv', 'venv', '__pycache__', 'dist', 'build', 'target', 'lib']);
// Kökte duran ama araç olmayan dosyalar: yapılandırma, paket giriş noktası.
const NOT_TOOL = /(^\.|\.config\.|rc\.(c?js|mjs)$|^(setup|conftest|manage|noxfile|fabfile|tasks|wsgi|asgi)\.py$|^(gulpfile|gruntfile|webpack|rollup|vite|vitest|jest|babel|postcss|tailwind|karma|next|nuxt|svelte|astro|playwright|eslint|prettier|commitlint|lint-staged)[.-]|^(index|main|app|server|cli)\.(c?js|mjs|ts)$|\.d\.ts$|\.test\.|\.spec\.)/i;

export function binOf(root) {
  return existsSync(path.join(root, '.agents/bin/keel.mjs')) ? '.agents/bin' : 'scripts';
}

export function readToolbox(root) {
  const p = path.join(stateRootFor(root), TOOLBOX_PATH);
  if (!existsSync(p)) return { schema: 1, tools: [] };
  try {
    const j = JSON.parse(read(p));
    return { schema: 1, ...j, tools: Array.isArray(j.tools) ? j.tools : [] };
  } catch {
    return { schema: 1, tools: [], invalid: true };
  }
}

function writeToolbox(root, tb) {
  const p = path.join(stateRootFor(root), TOOLBOX_PATH);
  mkdirSync(path.dirname(p), { recursive: true });
  const { invalid, ...rest } = tb;
  rest.tools = [...rest.tools].sort((a, b) => a.name.localeCompare(b.name));
  writeFileSync(p, JSON.stringify(rest, null, 2) + '\n');
}

function toolTemplate(name, desc) {
  return `#!/usr/bin/env node
// ${name} — ${desc}
// Projenin kalıcı aracı (keel toolbox, ADR 0023): bir ihtiyaç ikinci kez geldiğinde geçici betik yerine buraya.
// Çalıştır: node tools/${name}.mjs [argümanlar]  ya da  keel.mjs toolbox run ${name} [argümanlar]
// Tek bağımlılık Node; argümanları --name değer biçiminde al, sonucu kısa yaz, çıkış 0 başarı.
import process from 'node:process';

function parseArgs(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const m = /^--([\\w-]+)(?:=(.*))?$/.exec(argv[i]);
    if (!m) o._.push(argv[i]);
    else o[m[1]] = m[2] ?? (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true);
  }
  return o;
}

const args = parseArgs(process.argv.slice(2));
if (args.help) {
  console.log('kullanım: node tools/${name}.mjs [--help]');
  process.exit(0);
}

// TODO: işi buraya yaz.
console.log('${name}: henüz uygulanmadı', args);
process.exit(0);
`;
}

function packageScripts(root) {
  try { return Object.keys(JSON.parse(read(path.join(root, 'package.json'))).scripts ?? {}); } catch { return []; }
}

export function formatList(root, tb = readToolbox(root)) {
  const bin = binOf(root);
  const lines = ['Araç sırası (ADR 0023; ayrıntı skills/arac-disiplini/SKILL.md):'];
  lines.push('  1. Oturumdaki MCP araçları ve bağlayıcılar — dış sistem (GitHub, veritabanı, tarayıcı, dosya sistemi) için önce bunlar');
  lines.push(`  2. Keel komutları — node ${bin}/keel.mjs help`);
  lines.push(`  3. Projenin araçları (${TOOLBOX_PATH}):${tb.tools.length ? '' : ' yok'}`);
  for (const t of tb.tools) lines.push(`       - ${t.name}: ${t.description || '(açıklama yok)'} → ${t.run}`);
  if (tb.invalid) lines.push(`       ! ${TOOLBOX_PATH} okunamadı (geçersiz JSON) — elle düzelt`);
  const ps = packageScripts(root);
  lines.push(`  4. Stack'in kendi aracı — derleme, test, lint (cargo, go, dotnet, msbuild, pytest…)${ps.length ? `; npm run: ${ps.slice(0, 8).join(', ')}${ps.length > 8 ? ', …' : ''}` : ''}`);
  lines.push(`  5. Hiçbiri yoksa: tek seferlik iş için kabuk komutu; tekrar edecekse kalıcı araç — node ${bin}/keel.mjs toolbox new <ad> --desc "<ne yapar>" (Node, tools/<ad>.mjs)`);
  return lines.join('\n');
}

function walk(dir, depth, out) {
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) { if (depth > 0 && !SKIP_DIRS.has(e.name) && !e.name.startsWith('.')) walk(abs, depth - 1, out); continue; }
    if (LANGS[path.extname(e.name).toLowerCase()]) out.push(abs);
  }
}

// Keel’in projeye yazdığı (kilitli) dosyalar ve keel deposunun kendi betikleri araç sayılmaz.
function ownedByKeel(root) {
  const owned = new Set();
  try { for (const rel of Object.keys(readLock(root)?.files ?? {})) owned.add(rel); } catch { /* kilit yok ya da bozuk */ }
  return owned;
}

// Windows sarmalayıcısı: aynı adlı Node betiğine devreden kısa .ps1/.cmd tek dil kuralını bozmaz.
function isWrapper(abs) {
  const ext = path.extname(abs).toLowerCase();
  if (!['.ps1', '.cmd', '.bat', '.sh'].includes(ext)) return false;
  try {
    const t = read(abs);
    return t.split(/\r?\n/).length <= 40 && /\bnode(\.exe)?\b/i.test(t);
  } catch { return false; }
}

export function scanTools(root) {
  const keelRoot = isKeelRoot(root);
  const files = [];
  walk(root, 0, files);
  for (const d of SCAN_DIRS) {
    // Keel deposunda scripts/ Keel’in kendisidir.
    if (keelRoot && d === 'scripts') continue;
    const abs = path.join(root, d);
    try { if (statSync(abs).isDirectory()) walk(abs, 2, files); } catch { /* yok */ }
  }
  const owned = ownedByKeel(root);
  const tb = readToolbox(root);
  const registered = new Set(tb.tools.flatMap((t) => [t.file, ...(String(t.run ?? '').match(/[\w./\\-]+\.(?:mjs|cjs|js|ts|py|ps1|psm1|sh|bash|bat|cmd)\b/gi) ?? [])])
    .filter(Boolean).map((f) => f.replace(/\\/g, '/').replace(/^\.\//, '')));
  const rels = files.map((f) => path.relative(root, f).split(path.sep).join('/'))
    .filter((rel) => !owned.has(rel) && !(keelRoot && !rel.includes('/') && /^install\./.test(rel)))
    .filter((rel) => rel.includes('/') || !NOT_TOOL.test(rel));
  const findings = [];
  const byStem = new Map();
  const langs = {};
  for (const rel of rels) {
    const abs = path.join(root, rel);
    const lang = LANGS[path.extname(rel).toLowerCase()];
    const stem = rel.slice(0, -path.extname(rel).length);
    if (!byStem.has(stem)) byStem.set(stem, []);
    byStem.get(stem).push({ rel, lang, wrapper: isWrapper(abs) });
    if (!isWrapper(abs)) langs[lang] = (langs[lang] ?? 0) + 1;
    if (!registered.has(rel) && !isWrapper(abs)) {
      findings.push({ kind: 'kayıtsız', path: rel, message: `kayıtlı araç değil — tekrar kullanılıyorsa: toolbox add ${path.basename(stem).toLowerCase().replace(/[^a-z0-9-]+/g, '-')} --run "<komut>" --desc "<ne yapar>"; tek seferlikse sil` });
    }
  }
  for (const [stem, group] of byStem) {
    const real = group.filter((g) => !g.wrapper);
    if (real.length > 1) findings.push({ kind: 'çift', path: stem + '.*', message: `aynı ad ${real.length} dilde: ${real.map((g) => g.rel).join(', ')} — birini tut (Node), diğerini sil ya da ince sarmalayıcı yap` });
  }
  const nonNode = Object.entries(langs).filter(([l]) => l !== 'node');
  if (nonNode.length && Object.keys(langs).length > 1) {
    findings.push({ kind: 'dil', path: '.', message: `betikler karışık dilde: ${Object.entries(langs).map(([l, n]) => `${l} ${n}`).join(', ')} — yeni araç Node'da (toolbox new); eskileri dokunulduğunda taşı` });
  }
  if (tb.invalid) findings.push({ kind: 'kayıt', path: TOOLBOX_PATH, message: 'geçersiz JSON — elle düzelt' });
  for (const t of tb.tools) {
    if (t.file && !existsSync(path.join(root, t.file))) findings.push({ kind: 'kayıt', path: t.file, message: `kayıtlı araç ${t.name} dosyası yok — toolbox remove ${t.name} ya da dosyayı geri getir` });
  }
  return { files: rels, findings, langs };
}

export function runToolboxCli({ root, _ = [], raw = null, desc, run, file, force = false, json = false, log = console.log, err = console.error } = {}) {
  const [cmd = 'list', ...args] = _.map(String);
  const bin = binOf(root);
  const tb = readToolbox(root);
  const str = (v) => (v && v !== true ? String(v) : '');
  switch (cmd) {
    case 'list': {
      if (json) { log(JSON.stringify({ path: TOOLBOX_PATH, tools: tb.tools }, null, 2)); return 0; }
      log(formatList(root, tb));
      return 0;
    }
    case 'new': case 'add': {
      const name = String(args[0] ?? '').toLowerCase();
      if (!SLUG.test(name)) { err(`toolbox ${cmd}: ad küçük harf, rakam ve tire olmalı (ör. seed-db)`); return 2; }
      if (!str(desc)) { err(`toolbox ${cmd}: --desc "<ne yapar>" zorunlu (seçimde görünen tek metin)`); return 2; }
      if (tb.invalid) { err(`toolbox ${cmd}: ${TOOLBOX_PATH} geçersiz JSON — önce elle düzelt`); return 2; }
      const prev = tb.tools.find((t) => t.name === name);
      if (prev && !force) { err(`toolbox ${cmd}: ${name} zaten kayıtlı → ${prev.run} (değiştirmek için --force)`); return 2; }
      let entry;
      if (cmd === 'new') {
        const rel = `tools/${name}.mjs`;
        const abs = path.join(root, rel);
        if (existsSync(abs) && !force) { err(`toolbox new: ${rel} zaten var — kaydetmek için: toolbox add ${name} --file ${rel} --run "node ${rel}" --desc "..."`); return 2; }
        mkdirSync(path.dirname(abs), { recursive: true });
        if (!existsSync(abs)) writeFileSync(abs, toolTemplate(name, str(desc)));
        entry = { name, description: str(desc), run: `node ${rel}`, file: rel, lang: 'node', added: today() };
      } else {
        const f = str(file).replace(/\\/g, '/').replace(/^\.\//, '');
        if (f && !existsSync(path.join(root, f))) { err(`toolbox add: ${f} yok`); return 2; }
        const r = str(run) || (f ? (LANGS[path.extname(f).toLowerCase()] === 'node' ? `node ${f}` : f) : '');
        if (!r) { err('toolbox add: --run "<komut>" ya da --file <yol> ver'); return 2; }
        entry = { name, description: str(desc), run: r, ...(f ? { file: f, lang: LANGS[path.extname(f).toLowerCase()] ?? 'diğer' } : {}), added: today() };
        if (f && entry.lang !== 'node') log(`not: ${f} Node değil (${entry.lang}); tek dil hedefi Node — dokunduğunda taşı (ADR 0015)`);
      }
      tb.tools = [...tb.tools.filter((t) => t.name !== name), entry];
      writeToolbox(root, tb);
      log(`${cmd === 'new' ? 'oluşturuldu ve kaydedildi' : 'kaydedildi'}: ${name} → ${entry.run}${cmd === 'new' ? ` (iskeleti doldur: ${entry.file})` : ''}`);
      return 0;
    }
    case 'remove': {
      const name = String(args[0] ?? '');
      if (!tb.tools.some((t) => t.name === name)) { err(`toolbox remove: ${name} kayıtlı değil`); return 2; }
      tb.tools = tb.tools.filter((t) => t.name !== name);
      writeToolbox(root, tb);
      log(`kayıttan çıktı: ${name} (dosya silinmedi)`);
      return 0;
    }
    case 'run': {
      const name = String(args[0] ?? '');
      const t = tb.tools.find((x) => x.name === name);
      if (!t) { err(`toolbox run: ${name} kayıtlı değil — node ${bin}/keel.mjs toolbox list`); return 2; }
      // Aracın argümanları Keel’in seçenek ayrıştırıcısından geçmeden olduğu gibi gider: run <ad> [--root x] sonrası her şey.
      let rest = args.slice(1);
      if (raw) {
        const at = raw.findIndex((a, i) => a === name && raw.slice(0, i).includes('run'));
        if (at >= 0) rest = raw.slice(at + 1).filter((a) => a !== '--');
      }
      const r = t.file && t.lang === 'node'
        ? spawnSync(process.execPath, [path.join(root, t.file), ...rest], { cwd: root, stdio: 'inherit' })
        : spawnSync([t.run, ...rest.map((a) => (/[\s"']/.test(a) ? JSON.stringify(a) : a))].join(' '), { cwd: root, stdio: 'inherit', shell: true });
      return r.status ?? 2;
    }
    case 'scan': {
      const s = scanTools(root);
      if (json) { log(JSON.stringify(s, null, 2)); return s.findings.length ? 2 : 0; }
      log(`toolbox scan: ${s.files.length} betik, ${tb.tools.length} kayıtlı araç`);
      for (const f of s.findings) log(`  [${f.kind}] ${f.path} — ${f.message}`);
      log(s.findings.length ? `${s.findings.length} bulgu — araç disiplini: skills/arac-disiplini/SKILL.md` : 'temiz');
      return s.findings.length ? 2 : 0;
    }
    default:
      err(`toolbox: bilinmeyen alt komut ${cmd} (list|new|add|remove|run|scan)`);
      return 2;
  }
}
