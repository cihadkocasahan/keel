// index.mjs — deponun makine üretimli dizini (INDEX.md): ne nerede + tekrar raporu.
// Tek uygulama: scripts/index.ps1 bu modüle devreden ince sarmalayıcıdır (eski PowerShell sürümüyle bayt bayt eşdeğerliği ölçüldü).
// Satır sonu platformunkidir (PowerShell AppendLine ile aynı: Windows'ta CRLF).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isManagedMode, resolveWorkspace } from './harness.mjs';

const readText = (p) => readFileSync(p, 'utf8').replace(/^﻿/, '');
const isDir = (p) => { try { return statSync(p).isDirectory(); } catch { return false; } };
const isFile = (p) => { try { return statSync(p).isFile(); } catch { return false; } };
// Sort-Object Name (Windows kültür sıralaması) ile aynı sıra: büyük/küçük harf duyarsız ve
// tire yok sayılır ("word sort"): alignment-test < align-project, session.ps1 < session-retro.ps1.
const sortKey = (s) => s.toLowerCase().replace(/-/g, '');
const byName = (a, b) => {
  const x = sortKey(a), y = sortKey(b);
  if (x !== y) return x < y ? -1 : 1;
  return a < b ? -1 : a > b ? 1 : 0;
};
const dirs = (p) => (isDir(p) ? readdirSync(p, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort(byName) : []);
const files = (p, re) => (isDir(p) ? readdirSync(p, { withFileTypes: true }).filter((e) => e.isFile() && re.test(e.name)).map((e) => e.name).sort(byName) : []);
// PowerShell "-split \"`n\"" sayısı: \n adedi + 1.
const lineCount = (t) => t.split('\n').length;

function frontmatterValue(text, key) {
  // .NET'te "." \r ile de eşleşir; değer satır sonundaki \r'yi taşır. Aynı davranış: [^\n].
  // (?m)^ = metin başı veya \n sonrası; değer \n'ye kadar (varsa \r dahil).
  const m = text.match(new RegExp('(?:^|\\n)' + key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ':\\s*([^\\n]+)', 'i'));
  if (!m) return '';
  return m[1].replace(/^[ "]+|[ "]+$/g, '');
}

function h1(text) {
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^#\s+(.+)$/);
    if (m) return m[1].trim();
  }
  return '';
}

const blockCount = (t) => (t.match(/<!--\s*@id:/g) || []).length;

function purpose(file) {
  const lines = readText(file).split(/\r?\n/).slice(0, 3);
  const first = lines.find((l) => /^#\s/.test(l));
  return first ? first.replace(/^#\s*/, '').trim() : '';
}

function walk(dir, re, out = []) {
  if (!isDir(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, re, out);
    else if (e.isFile() && re.test(e.name)) out.push(p);
  }
  return out;
}

// keel.mjs yardım metninden komut listesi: "  ad   iş (seçenekler)" satırı; seçenek parantezi ve [keel] etiketi atılır.
function keelCommands(cli) {
  if (!existsSync(cli)) return [];
  const text = readText(cli);
  const start = text.indexOf('komutlar:');
  if (start < 0) return [];
  const out = [];
  for (const line of text.slice(start).split(/\r?\n/)) {
    if (/^\S/.test(line) && out.length) break;
    const m = /^  ([a-z][a-z-]*)\s+(.+)$/.exec(line);
    if (!m || m[1] === 'help') continue;
    const purpose = m[2].split(/\s{2,}\(/)[0].replace(/\s*\([^()]*(?:\([^()]*\)[^()]*)*\)\s*$/, '').trim();
    out.push({ name: m[1], purpose });
  }
  return out.sort((a, b) => byName(a.name, b.name));
}

const managedOf = (root) => { const ws = resolveWorkspace(root); return isManagedMode(ws.mode) ? ws : null; };
// Dizinin kendi yenileme komutu: bağlı projede kurulu `keel`, üretilen projede .agents/bin, Keel deposunda scripts.
const cliOf = (root) => existsSync(path.join(root, '.agents/bin/keel.mjs')) ? 'node .agents/bin/keel.mjs' : managedOf(root) ? 'keel' : 'node scripts/keel.mjs';

export function buildIndex(root) {
  const rel = (full) => path.relative(root, full).split(path.sep).join('/');
  const versionFile = path.join(root, '.agents/VERSION');
  // Bağlı projede .agents/VERSION yoktur: sürüm künyededir (thin: keel.json, attached: state).
  const version = existsSync(versionFile) ? readText(versionFile).trim() : String(managedOf(root)?.manifest?.keelVersion ?? '0.0.0').replace(/^\^/, '');

  const schemas = {};
  for (const f of files(path.join(root, '.agents/schemas'), /\.json$/i)) {
    schemas[f.replace(/\.json$/i, '')] = JSON.parse(readText(path.join(root, '.agents/schemas', f)));
  }
  const templates = [];
  for (const f of files(path.join(root, 'templates'), /\.md$/i)) {
    const text = readText(path.join(root, 'templates', f));
    const id = f.replace(/\.md$/i, '');
    let schemaId = '', output = '';
    if (schemas[id]) { schemaId = id; output = String(schemas[id].output ?? ''); }
    else {
      for (const [k, s] of Object.entries(schemas)) {
        const refs = [String(s.template ?? ''), ...((s.outputs || []).filter(Boolean).map((o) => String(o.template ?? '')))];
        if (refs.includes('templates/' + f)) { schemaId = k; output = '(çoklu)'; break; }
      }
    }
    templates.push({ id, title: h1(text), schema: schemaId, output, blocks: blockCount(text) });
  }

  const skillDir = path.join(root, 'skills');
  const skills = [];
  for (const d of dirs(skillDir)) {
    const f = path.join(skillDir, d, 'SKILL.md');
    if (!existsSync(f)) continue;
    const text = readText(f);
    skills.push({ name: d, desc: frontmatterValue(text, 'description'), blocks: blockCount(text), kind: '' });
  }
  const kinds = {};
  for (const name of ['skills.rules', 'skills.local.rules']) {
    const p = path.join(root, '.agents/rules', name);
    if (!existsSync(p)) continue;
    for (const line of readText(p).split(/\r?\n/)) {
      if (!line.trim() || line.trimStart().startsWith('#')) continue;
      const parts = line.split('\t');
      if (parts.length >= 2) kinds[parts[0].trim()] = parts[1].trim();
    }
  }
  for (const s of skills) s.kind = kinds[s.name] ?? '';

  const teams = [];
  for (const d of dirs(path.join(root, 'teams'))) {
    const f = path.join(root, 'teams', d, 'TEAM.md');
    if (!existsSync(f)) continue;
    const own = dirs(path.join(root, 'teams', d, 'members'));
    const members = [...own];
    const text = readText(f);
    const mm = text.match(/<!--\s*@id:MEMBERS[^>]*-->([\s\S]*?)<!-- @end -->/);
    if (mm) {
      for (const sm of mm[1].matchAll(/`skills\/([a-z0-9-]+)\/SKILL\.md`/g)) {
        if (!members.includes(sm[1]) && existsSync(path.join(root, 'skills', sm[1], 'SKILL.md'))) members.push(sm[1]);
      }
    }
    teams.push({ name: d, title: h1(text), members: [...new Set(members)].join(', '), own: own.join(', ') });
  }

  // Komut klasörü: üretilen projede .agents/bin (ADR 0016), keel deposunda scripts.
  const bin = existsSync(path.join(root, '.agents/bin/keel.mjs')) ? '.agents/bin' : 'scripts';
  const cli = cliOf(root);
  // Komutlar tek girişten (keel.mjs) okunur: yardım metnindeki "  <komut>  <iş>" satırları. Aynı adlı .ps1
  // dosyaları yalnız Windows sarmalayıcısıdır, dizine ayrı satır olarak girmez (ADR 0020).
  const scripts = keelCommands(path.join(root, bin, 'keel.mjs'));

  const docs = [];
  for (const group of ['docs', 'research']) {
    const found = walk(path.join(root, group), /\.md$/i).sort(byName);
    for (const f of found) docs.push({ path: rel(f), title: h1(readText(f)) });
  }

  // Tekrar raporu
  const dupNames = [], seen = new Set();
  for (const s of skills) { if (seen.has(s.name)) dupNames.push(s.name); else seen.add(s.name); }
  for (const t of teams) for (const m of t.own.split(/,\s*/)) if (m && seen.has(m)) dupNames.push(`${m} (skills/ + ${t.name})`);
  const dupDesc = [], descSeen = new Map();
  for (const s of skills) { if (!s.desc.trim()) continue; if (descSeen.has(s.desc)) dupDesc.push(s.name); else descSeen.set(s.desc, s.name); }
  const dupHash = [], hashSeen = new Map();
  for (const f of walk(skillDir, /^SKILL\.md$/i)) {
    const h = createHash('sha256').update(readFileSync(f)).digest('hex');
    if (hashSeen.has(h)) dupHash.push(`${rel(f)} = ${hashSeen.get(h)}`); else hashSeen.set(h, rel(f));
  }
  const dupTotal = dupNames.length + dupDesc.length + dupHash.length;

  let indexName = path.basename(root);
  const cardFile = path.join(root, 'agent.config.json');
  if (existsSync(cardFile)) { try { const c = JSON.parse(readText(cardFile)); if (String(c.name ?? '').trim()) indexName = String(c.name); } catch { /* kart okunamazsa klasör adı */ } }

  const L = [];
  const add = (s = '') => L.push(s);
  add('# INDEX — ' + indexName); add();
  add('> Otomatik üretildi: `' + cli + ' index` · Sürüm `' + version + '` · **elle düzenlenmez**.');
  add('> Güncellik kapısı: `' + cli + ' index --check` (0 = güncel, 1 = bayat).'); add();
  add('## 1. Nerede ne var'); add();
  add('| Aranan | Yer |'); add('|---|---|');
  for (const [a, b] of [['Ajan sözleşmesi', 'AGENTS.md'], ['Canlı durum / açık iş', 'CONTEXT.md'], ['Devir notu', 'docs/handoff.md'], ['Kararlar', 'docs/adr/'],
    ['Şablon + soru listesi', 'templates/` + `.agents/schemas/'], ['Üretim komutları', bin + '/'], ['Yetenekler', 'skills/'], ['Ekipler', 'teams/'],
    ['Tarama raporları', 'research/'], ['Denetim kuralları', '.agents/rules/audit.rules']]) add(`| ${a} | \`${b}\` |`);
  add();
  add('## 2. Şablonlar ve şemalar'); add();
  add('| Şablon | Başlık | Şema | Çıktı | Blok |'); add('|---|---|---|---|---:|');
  for (const t of templates) add(`| \`${t.id}\` | ${t.title} | \`${t.schema}\` | \`${t.output}\` | ${t.blocks} |`);
  add();
  add("## 3. Skill'ler"); add();
  add('Tür `.agents/rules/skills.rules`ten gelir: **component** = Keel’in kendi bileşeni, **capability** = üretilmiş yetenek.'); add();
  const table = (list) => {
    add('| Skill | Ne zaman / ne yapar (ilk 110) | Blok |'); add('|---|---|---:|');
    for (const s of list) {
      let d = s.desc;
      if (d.length > 110) d = d.substring(0, 110) + '…';
      d = d.replace(/\|/g, '\\|');
      add(`| \`${s.name}\` | ${d} | ${s.blocks} |`);
    }
    add();
  };
  const comp = skills.filter((s) => s.kind === 'component'), cap = skills.filter((s) => s.kind === 'capability');
  add(`### 3.1 Keel bileşenleri (${comp.length})`); add(); table(comp);
  add(`### 3.2 Üretilen yetenekler (${cap.length})`); add(); table(cap);
  const undef = skills.filter((s) => s.kind !== 'component' && s.kind !== 'capability');
  if (undef.length) { add(`### 3.3 Tanımsız (${undef.length})`); add(); table(undef); }
  add('## 4. Ekipler'); add();
  add('| Ekip | Başlık | Üyeler |'); add('|---|---|---|');
  for (const t of teams) add(`| \`${t.name}\` | ${t.title} | ${t.members} |`);
  add();
  add('## 5. Komutlar'); add();
  add('| Komut | İş |'); add('|---|---|');
  for (const s of scripts) add(`| \`node ${bin}/keel.mjs ${s.name}\` | ${s.purpose} |`);
  add();
  add('## 6. Dokümanlar'); add();
  add('| Yol | Başlık |'); add('|---|---|');
  for (const d of docs) add(`| \`${d.path}\` | ${d.title} |`);
  add();
  add('## 7. Tekrar raporu'); add();
  if (dupTotal === 0) add('- Tekrar yok: skill adları, açıklamalar ve dosya içerikleri benzersiz.');
  else {
    if (dupNames.length) add('- **Aynı ad** (skills/ ile ekip üyesi çakışması): ' + [...new Set(dupNames)].join(', '));
    if (dupDesc.length) add('- **Aynı açıklama**: ' + [...new Set(dupDesc)].join(', '));
    if (dupHash.length) add('- **Aynı içerik**: ' + [...new Set(dupHash)].join(' · '));
  }
  add();
  add('## 8. Bileşen denetimi'); add();
  add('| Bileşen | Yol | Durum |'); add('|---|---|---|');
  const required = new Set(['AGENTS.md', 'CONTEXT.md', 'docs/handoff.md', 'CHANGELOG.md', '.agents/rules/audit.rules', '.agents/rules/terminology.md', bin, '.agents/workflows/lifecycle.md', 'INDEX.md']);
  for (const [n, p] of [['Sözleşme', 'AGENTS.md'], ['Durum', 'CONTEXT.md'], ['Devir notu', 'docs/handoff.md'], ['Değişiklik kaydı', 'CHANGELOG.md'],
    ['Denetim kuralları', '.agents/rules/audit.rules'], ['Terminoloji', '.agents/rules/terminology.md'], ['Şablonlar', 'templates'], ['Şemalar', '.agents/schemas'],
    ['Komutlar', bin], ["Skill'ler", 'skills'], ['Ekipler', 'teams'], ['Personalar', '.agents/personas'], ['İş akışı', '.agents/workflows/lifecycle.md'],
    ['Designer', 'designer/DESIGNER.md'], ['Dizin', 'INDEX.md'], ['CI', '.github/workflows/verify.yml'], ['MCP sunucusu', 'mcp/keel-server.mjs'],
    ['Hook (Claude Code)', '.claude/settings.json'], ['Steering (Kiro)', '.kiro/steering'], ['Rules (Cursor)', '.cursor/rules'],
    ['Instructions (Copilot)', '.github/copilot-instructions.md'], ['Context (Gemini)', 'GEMINI.md']]) {
    let state = existsSync(path.join(root, p)) || p === 'INDEX.md' ? 'var' : required.has(p) ? 'eksik' : 'yok — gerekmez';
    add(`| ${n} | \`${p}\` | ${state} |`);
  }
  add();
  add('## 9. Sayılar'); add();
  add(`- Şablon: ${templates.length} · Şema: ${Object.keys(schemas).length} · Skill: ${skills.length} · Ekip: ${teams.length} · Script: ${scripts.length} · Doküman: ${docs.length}`);

  const markdown = L.map((l) => l + os.EOL).join('');
  return {
    markdown,
    summary: { version, templates: templates.length, schemas: Object.keys(schemas).length, skills: skills.length, teams: teams.length, scripts: scripts.length, docs: docs.length, duplicates: dupTotal },
  };
}

// Satır sonu platforma göre (os.EOL) değişir; Windows'ta üretilen dizin Linux'ta da güncel sayılır.
export function indexIsCurrent(root, file = path.join(root, 'INDEX.md'), markdown = buildIndex(root).markdown) {
  const eol = (s) => s.replace(/\r\n/g, '\n');
  return isFile(file) && eol(readText(file)) === eol(markdown);
}

// node keel.mjs index [--root] [--check] [--json] [--out INDEX.md] — 0 güncel/yazıldı, 1 bayat.
export function runIndexCli({ root, check = false, asJson = false, out = 'INDEX.md' }) {
  const { markdown, summary } = buildIndex(root);
  if (asJson) { process.stdout.write(JSON.stringify(summary) + '\n'); return 0; }
  const outPath = path.isAbsolute(out) ? out : path.join(root, out);
  if (check) {
    if (indexIsCurrent(root, outPath, markdown)) { console.log('INDEX: güncel'); return 0; }
    console.log(`INDEX: BAYAT — \`${cliOf(root)} index\` çalıştır ve commit et.`);
    return 1;
  }
  writeFileSync(outPath, markdown);
  console.log(`index: ${path.relative(root, outPath)}  (${summary.templates} şablon, ${summary.skills} skill, ${summary.teams} ekip, ${summary.scripts} komut, ${summary.duplicates} tekrar adayı)`);
  return 0;
}
