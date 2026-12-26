// make.mjs — Keel’in ve projenin üreticileri (eski new-template, new-skill, new-skills, new-team,
// extend-skill, new-keel .ps1 betikleri). Hepsi kökü (keel veya proje) hedef alır: aynı komut Keel’de
// keel skill'i, projede proje skill'i üretir.
//
//   node scripts/keel.mjs new-template <brif> [--force]
//   node scripts/keel.mjs new-skill "<Ad>" [--team <ekip>] [--answers <json>] [--non-interactive] [--force]
//   node scripts/keel.mjs new-skills <paket> [--destination <klasör>] [--non-interactive] [--force]
//   node scripts/keel.mjs new-team "<Ad>" [--members a,b] [--answers <json>] [--non-interactive] [--force]
//   node scripts/keel.mjs extend-skill <temel> "<Ad>" [--project <proje>] [--context ..] [--delta ..] [--non-interactive] [--force]
//   node scripts/keel.mjs new-keel "<Ad>" [--destination <klasör>] [--answers <json>] [--non-interactive] [--force]
import { parentOf } from './identity.mjs';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ask } from './ask.mjs';
import { fill } from './fill.mjs';
import { writeManifest } from './card.mjs';
import { loadPayload, pathRewrites, rewritePaths } from './manifest.mjs';
import { binRel, findKeel, readText, slugify, today } from './util.mjs';

const fail = (msg, exitCode = 1) => Object.assign(new Error(msg), { exitCode });
const isFile = (p) => { try { return statSync(p).isFile(); } catch { return false; } };
const abs = (root, p) => (path.isAbsolute(p) ? p : path.join(root, p));
const posixRel = (root, p) => {
  const rel = path.relative(path.resolve(root), path.resolve(p));
  return (rel.startsWith('..') || path.isAbsolute(rel) ? path.resolve(p) : rel).split(path.sep).join('/');
};
const writeJson = (file, obj) => { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(obj, null, 2)); };
const keelVersionOf = (root) => { const f = path.join(root, '.agents/VERSION'); return existsSync(f) ? readText(f).trim() : '0.0.0'; };
// Projede (künye kind=project) üretilen skill'in türü proje kaydına yazılır; Keel’de yazar karar verir (R24).
const isProject = (root) => {
  const card = path.join(root, 'agent.config.json');
  try { return existsSync(card) && JSON.parse(readText(card)).kind === 'project'; } catch { return false; }
};
const cli = (root) => `node ${binRel(root)}/keel.mjs`;
function registerKind(rulesFile, slug, note, log) {
  if (!existsSync(path.dirname(rulesFile))) return;
  let existing = existsSync(rulesFile) ? readText(rulesFile) : '';
  if (new RegExp(`^${slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\t`, 'm').test(existing)) return;
  if (existing && !existing.endsWith('\n')) existing += '\r\n';
  existing += `${slug}\tcapability\t${note}\r\n`;
  writeFileSync(rulesFile, existing);
  log(`Tür kaydı : ${rulesFile}`);
}
const KEEL_ROOTS = /^(scripts|skills|teams|templates|docs|tools|specs|\.agents|\.githooks|mcp|designer|research|projects|keels)\//;
function keelPathsForProject(text, root, keel) {
  if (binRel(root) === '.agents/bin') text = rewritePaths(text, pathRewrites(loadPayload(keel)));
  const missing = (tok) => {
    const clean = tok.replace(/\\/g, '/').replace(/^\.\//, '').replace(/[#?].*$/, '').replace(/[),.;:'"]+$/, '');
    return KEEL_ROOTS.test(clean) && !/[<>*{}$|]/.test(clean) && !existsSync(path.join(root, clean));
  };
  text = text.replace(/\[([^\]]*)\]\(([^)\s]+)\)/g, (m, label, href) => (missing(href) ? `${label} (\`<keel>/${href}\`)` : m));
  return text.replace(/`([^`\r\n]+)`/g, (m, inner) => '`' + inner.split(/(\s+)/).map((t) => (missing(t) ? `<keel>/${t}` : t)).join('') + '`');
}
const list = (v) => (Array.isArray(v) ? v : v ? [v] : []).flatMap((x) => String(x).split(/[,;]/)).map((s) => s.trim()).filter(Boolean);

// Anchor bloğunun sonuna satır ekler; işaret metni zaten varsa eklemez (eski Add-LineToBlock).
export function addLineToBlock(file, key, line, marker) {
  if (!existsSync(file)) return false;
  const text = readFileSync(file, 'utf8');
  if (text.includes(marker)) return false;
  const re = new RegExp(`<!-- @id:${key}(?=[\\s>-])`, 'g');
  const m = re.exec(text);
  if (!m) return false;
  const openEnd = text.indexOf('-->', m.index + m[0].length);
  if (openEnd < 0) return false;
  const endIdx = text.indexOf('<!-- @end -->', openEnd);
  if (endIdx < 0) return false;
  writeFileSync(file, text.slice(0, endIdx) + line + '\r\n' + text.slice(endIdx));
  return true;
}

// ── new-template: brif → templates/<id>.md + .agents/schemas/<id>.json ──────────────────────────
export function newTemplate(root, brief, { force = false, log = console.log } = {}) {
  let briefPath = brief;
  if (!isFile(briefPath)) {
    const c = path.join(root, 'designer/briefs', brief);
    briefPath = isFile(c) ? c : isFile(c + '.json') ? c + '.json' : null;
    if (!briefPath) throw fail(`Brif bulunamadı: ${brief}\nBeklenen: designer/briefs/<id>.json`, 2);
  }
  const b = JSON.parse(readText(briefPath));
  const id = String(b.id ?? '');
  if (!/^[a-z][a-z0-9-]*$/.test(id)) throw fail(`Brif 'id' kebab-case olmalı (ör. research): '${id}'`);
  if (!String(b.title ?? '').trim()) throw fail('Brif "title" boş olamaz.');
  if (!String(b.output ?? '').trim()) throw fail('Brif "output" boş olamaz (ör. docs/research.md).');
  const sections = Array.isArray(b.sections) ? b.sections : b.sections ? [b.sections] : [];
  if (sections.length < 2) throw fail('En az 2 bölüm gerekir.');
  if (sections.length > 12) throw fail("12 bölümden fazlası doldurulmaz; brifi böl.");
  const meta = (Array.isArray(b.meta) ? b.meta : b.meta ? [b.meta] : []).filter(Boolean);
  const seen = new Set();
  const key = (item, kind) => {
    const k = String(item.id ?? '');
    if (!/^[A-Z][A-Z0-9_]*$/.test(k)) throw fail(`${kind} '${k}' BÜYÜK_HARF_ALT_ÇİZGİ olmalı.`);
    if (seen.has(k)) throw fail(`Anchor anahtarı iki kez kullanılmış: ${k}`);
    seen.add(k);
  };
  for (const m of meta) key(m, 'meta');
  for (const s of sections) {
    key(s, 'bölüm');
    if (!String(s.heading ?? '').trim()) throw fail(`Bölüm '${s.id}' için heading boş.`);
  }
  const tplPath = path.join(root, 'templates', id + '.md');
  const schemaPath = path.join(root, '.agents/schemas', id + '.json');
  if ((existsSync(tplPath) || existsSync(schemaPath)) && !force) throw fail(`Şablon veya şema zaten var: ${id}\nÜzerine yazmak için --force kullan.`);

  // Eski betik AppendLine ile yazıyordu: satır sonu işletim sisteminin (Windows'ta CRLF).
  const nl = os.EOL;
  let tpl = `<!-- template: ${id} | schema: ${id} | üretim: scripts/keel.mjs new-template -->${nl}`;
  tpl += (b.docTitle ? String(b.docTitle) : `# ${b.title}`) + nl + nl;
  if (meta.length) {
    for (const m of meta) tpl += `- **${m.label ? m.label : m.prompt}:** {{ANS:${m.id}}}${nl}`;
    tpl += nl;
  }
  sections.forEach((s, i) => {
    tpl += `## ${i + 1}. ${s.heading}${nl}<!-- @id:${s.id} @required:${s.required === false ? 'false' : 'true'} -->${nl}`;
    // body: cevapsız kalınca da geçerli sabit gövde (ör. REFS bağ bloğu, ADR 0029); yoksa (doldurulacak: hint).
    tpl += `${s.body ? String(s.body) : `(doldurulacak: ${s.hint ? s.hint : 'doldurulacak'})`}${nl}<!-- @end -->${nl}${nl}`;
  });
  const q = (x, type) => ({ id: String(x.id), prompt: String(x.prompt ?? ''), type: x.type ? String(x.type) : type,
    required: x.required !== false, default: x.default !== undefined && x.default !== null ? String(x.default) : '' });
  const schema = { id, title: String(b.title), template: `templates/${id}.md`, output: String(b.output),
    purpose: b.purpose ? String(b.purpose) : '', questions: [...meta.map((m) => q(m, 'text')), ...sections.map((s) => q(s, 'multiline'))] };
  mkdirSync(path.dirname(tplPath), { recursive: true });
  writeFileSync(tplPath, tpl);
  writeJson(schemaPath, schema);
  log('');
  log(`Şablon : ${tplPath}`);
  log(`Şema   : ${schemaPath}`);
  log(`Bölüm  : ${sections.length} blok, ${meta.length} satır içi alan`);

  const cardFile = path.join(root, 'agent.config.json');
  if (existsSync(cardFile)) {
    const c = JSON.parse(readText(cardFile));
    const templates = [...(c.templates ?? [])];
    if (!templates.includes(id)) templates.push(id);
    writeManifest(cardFile, { kind: String(c.kind), name: String(c.name), slug: String(c.slug), keelVersion: String(c.keelVersion),
      templates, answers: String(c.answers ?? ''), outputs: c.outputs ?? [], action: 'new-template' });
    log('Kimlik kartı güncellendi: agent.config.json');
  }
  log('');
  log('Sonraki adım:');
  log(`  node scripts/keel.mjs ask ${id}`);
  log(`  node scripts/keel.mjs fill ${id}`);
  return { id, template: tplPath, schema: schemaPath };
}

// ── new-skill: skill şeması → skills/<slug>/SKILL.md (ya da teams/<ekip>/members/<slug>/) ─────
export async function newSkill(root, name, { team = '', answers = '', nonInteractive = false, force = false, prompt, log = console.log } = {}) {
  const slug = slugify(name ?? '');
  if (!slug) throw fail(`Skill adı boş olamaz: '${name ?? ''}'`);
  let skillDir;
  if (team) {
    const teamDir = path.join(root, 'teams', team);
    if (!existsSync(teamDir)) throw fail(`Ekip yok: teams/${team}\nÖnce: ${cli(root)} new-team "..."`);
    skillDir = path.join(teamDir, 'members', slug);
  } else skillDir = path.join(root, 'skills', slug);
  if (existsSync(skillDir) && !force) throw fail(`Skill zaten var: ${skillDir}\nGüncellemek için --force kullan.`);
  mkdirSync(skillDir, { recursive: true });
  const answersFile = answers ? abs(root, answers) : path.join(root, '.answers', `skill-${slug}.json`);
  // İlk çalıştırmada cevap dosyası tohumlanır (ad/tarih/sürüm sorulmasın diye varsayılan olur).
  if (!existsSync(answersFile)) writeJson(answersFile, { SKILL_NAME: slug, TITLE: name, VERSION: '0.1.0', DATE: today() });
  log('');
  log(`Skill: ${name}  →  ${skillDir}`);
  await ask(root, 'skill', { answers: answersFile, nonInteractive, prompt, log });
  const out = path.join(skillDir, 'SKILL.md');
  fill(root, 'skill', { answers: answersFile, out, log });
  if (team) {
    const teamFile = path.join(root, 'teams', team, 'TEAM.md');
    const row = `| ${slug} | \`members/${slug}/SKILL.md\` | (bkz. SKILL.md → Çıktılar) |`;
    if (addLineToBlock(teamFile, 'MEMBERS', row, slug)) log(`Ekip tablosuna eklendi: ${teamFile}`);
  } else if (isProject(root)) registerKind(path.join(root, '.agents/rules/skills.local.rules'), slug, 'proje skill', log);
  return { slug, file: out };
}

// ── new-skills: paket brifi → birden çok skill ───────────────────────────────────────────────
const SKILL_FIELDS = ['SKILL_NAME', 'TITLE', 'DESCRIPTION', 'VERSION', 'DATE', 'BASED_ON', 'WHEN', 'INPUTS', 'STEPS', 'OUTPUTS', 'CHECKLIST', 'ANTI', 'SOURCES', 'REFS'];
export async function newSkills(root, pack, { destination = '', nonInteractive = false, force = false, prompt, log = console.log } = {}) {
  let packPath = pack;
  if (!isFile(packPath)) {
    packPath = [path.join(root, 'designer/briefs', pack), path.join(root, 'designer/briefs', pack + '.json')].find(isFile);
    if (!packPath) throw fail(`Paket brifi bulunamadı: ${pack}\nBeklenen: designer/briefs/<pack>-pack.json`, 2);
  }
  const p = JSON.parse(readText(packPath));
  const skills = Array.isArray(p.skills) ? p.skills : p.skills ? [p.skills] : [];
  if (!skills.length) throw fail(`Pakette 'skills' dizisi boş: ${packPath}`);
  const dest = destination ? abs(root, destination) : path.join(root, 'skills');
  const defaults = { VERSION: '0.1.0', DATE: today() };
  for (const k of ['VERSION', 'DATE']) if (p.common?.[k]) defaults[k] = String(p.common[k]);
  log('');
  log(`Paket: ${p.title ? p.title : packPath}`);
  log(`Adet : ${skills.length}`);
  let made = 0, skipped = 0;
  for (const s of skills) {
    const name = String(s.name ?? '');
    if (!name.trim()) throw fail('"skills[]" içinde "name" boş olan kayıt var.');
    const slug = slugify(name);
    const dir = path.join(dest, slug), file = path.join(dir, 'SKILL.md');
    if (existsSync(file) && !force) { log(`[atla] ${slug} — zaten var (--force ile üzerine yaz)`); skipped++; continue; }
    mkdirSync(dir, { recursive: true });
    const ans = {};
    for (const f of SKILL_FIELDS) {
      if (f === 'SKILL_NAME') { ans[f] = slug; continue; }
      if (s[f] !== undefined && s[f] !== null) ans[f] = String(s[f]);
      else ans[f] = { BASED_ON: '-', REFS: '- (yok)', SOURCES: '- (harici kaynak kullanılmadı)', ANTI: '- (tanımlanmadı)' }[f] ?? defaults[f] ?? '';
    }
    const answersFile = path.join(root, '.answers', `skill-${slug}.json`);
    writeJson(answersFile, ans);
    const quiet = () => {};
    await ask(root, 'skill', { answers: answersFile, nonInteractive, prompt, log: nonInteractive ? quiet : log });
    fill(root, 'skill', { answers: answersFile, out: file, log: quiet });
    log(`[ok]   ${slug}  →  ${file}`);
    made++;
  }
  log('');
  log(`Üretilen: ${made}    Atlanan: ${skipped}`);
  return { made, skipped };
}

// ── new-team: team şeması → teams/<slug>/TEAM.md + members/ ──────────────────────────────────
export async function newTeam(root, name, { members = [], answers = '', nonInteractive = false, force = false, prompt, log = console.log } = {}) {
  const slug = slugify(name ?? '');
  if (!slug) throw fail(`Ekip adı boş olamaz: '${name ?? ''}'`);
  const teamDir = path.join(root, 'teams', slug);
  if (existsSync(teamDir) && !force) throw fail(`Ekip zaten var: ${teamDir}\nGüncellemek için --force kullan.`);
  mkdirSync(path.join(teamDir, 'members'), { recursive: true });
  const answersFile = answers ? abs(root, answers) : path.join(root, '.answers', `team-${slug}.json`);
  const memberList = list(members);
  if (!existsSync(answersFile)) {
    const seed = { TEAM_NAME: slug, TITLE: name, VERSION: '0.1.0', DATE: today() };
    // --members verildiyse üye tablosu hazır gelir (en küçük yapıdan ekibe).
    if (memberList.length) {
      seed.MEMBERS = memberList.map((mb) => {
        const m = slugify(mb);
        const note = existsSync(path.join(root, 'skills', m, 'SKILL.md')) ? '' : ` **(skills/${m} yok)**`;
        return `| ${m} | \`skills/${m}/SKILL.md\` | (bkz. SKILL.md → Çıktılar)${note} |`;
      }).join('\r\n');
    }
    writeJson(answersFile, seed);
  }
  log('');
  log(`Ekip: ${name}  →  ${teamDir}`);
  await ask(root, 'team', { answers: answersFile, nonInteractive, prompt, log });
  const out = path.join(teamDir, 'TEAM.md');
  fill(root, 'team', { answers: answersFile, out, log });
  log('');
  log('Üye ekle:');
  log(`  ${cli(root)} new-skill "<üye skill>" --team ${slug}`);
  return { slug, file: out };
}

// ── extend-skill: temel skillden projeye özel türev ──────────────────────────────────────────
export async function extendSkill(root, from, name, { project = '', context = '', delta = '', nonInteractive = false, force = false, prompt, log = console.log } = {}) {
  const slug = slugify(name ?? ''), fromSlug = slugify(from ?? '');
  if (!slug) throw fail(`Skill adı boş olamaz: '${name ?? ''}'`);
  // Proje kökünden çağrıldıysa türev projenin kendisine yazılır; temel skill projede yoksa Keel’de aranır.
  const projPath = project ? abs(root, project) : isProject(root) ? root : '';
  const candidates = [path.join(root, 'skills', fromSlug, 'SKILL.md')];
  const teamsDir = path.join(root, 'teams');
  if (existsSync(teamsDir)) {
    for (const e of readdirSync(teamsDir, { withFileTypes: true })) if (e.isDirectory()) candidates.push(path.join(teamsDir, e.name, 'members', fromSlug, 'SKILL.md'));
  }
  if (projPath) candidates.push(path.join(projPath, 'skills', fromSlug, 'SKILL.md'));
  const keel = isProject(root) ? findKeel(root) : '';
  if (keel) candidates.push(path.join(keel, 'skills', fromSlug, 'SKILL.md'));
  const basePath = candidates.find(existsSync);
  if (!basePath) throw fail(`Temel skill bulunamadı: '${from}'\nBeklenen: skills/${fromSlug}/SKILL.md veya teams/*/members/${fromSlug}/SKILL.md`);

  const baseText = readText(basePath);
  const fm = baseText.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  const baseFm = fm ? fm[1] : '';
  let body = fm ? baseText.slice(fm[0].length) : baseText;
  body = body.replace(/^#\s+.*\r?\n/m, '');
  // Temel Keel’den geldiyse metindeki keel yolları projede yoktur: lite'ta önce proje yollarına çevrilir,
  // projede hâlâ bulunmayan yol `<keel>/...` olarak işaretlenir (R33 kırık yol saymaz, okuyan keel deposunu anlar).
  const fromKeel = Boolean(keel) && !path.resolve(basePath).startsWith(path.resolve(root) + path.sep);
  if (fromKeel) body = keelPathsForProject(body, root, keel);
  const baseTitle = baseText.match(/^#\s+(.+)$/m)?.[1].trim() ?? '';
  const baseDesc = baseFm.match(/^description:\s*"?([^"\r\n]*)"?\s*$/m)?.[1].trim() ?? '';
  const projectLabel = projPath ? path.basename(projPath) : '(keel)';
  const projectRel = projPath ? (posixRel(root, projPath) || '.') : '';

  if (!context && !nonInteractive && prompt) {
    log('');
    log(`Temel skill: ${baseTitle}  (${basePath})`);
    context = await prompt('Bu türev neden gerekiyor? (tek cümle)\n  > ');
  }
  if (!String(context ?? '').trim()) context = `${projectLabel} projesinde kullanılacak.`;
  if (!delta && !nonInteractive && prompt) {
    log('Temel skillden farkı ne? (her satır bir madde; boş satır = bitir)');
    const lines = [];
    for (;;) { const more = await prompt('  + '); if (!String(more ?? '').trim()) break; lines.push(more); }
    if (lines.length) delta = lines.join('\r\n');
  }
  if (!String(delta ?? '').trim()) delta = "- Temel skill'in tüm adımları geçerli; proje kısıtları `docs/handoff.md` ve `AGENTS.md`'de.";

  const skillDir = path.join(projPath || root, 'skills', slug);
  const skillFile = path.join(skillDir, 'SKILL.md');
  if (existsSync(skillFile) && !force) throw fail(`Türev skill zaten var: ${skillFile}\nÜzerine yazmak için --force kullan.`);
  mkdirSync(skillDir, { recursive: true });
  const d = today();
  const relBase = fromKeel ? `<keel>/${posixRel(keel, basePath)}` : posixRel(root, basePath);
  const desc = baseDesc.replace(/"/g, "'").replace(/[., ]+$/, '');
  const nl = os.EOL;
  const out = ['---', `name: ${slug}`, `description: "${desc} — ${projectLabel} projesine özel"`, 'metadata:', '  version: 0.1.0', `  updated: ${d}`, `  based_on: ${fromSlug}`, '---', '',
    `# ${name}`, '', `> Türetilmiş skill. Temel: \`${relBase}\` · Proje: \`${projectRel}\` · Üretim: \`${binRel(projPath || root)}/keel.mjs extend-skill\``, '',
    '## 0. Türetim', '<!-- @id:DERIVATION @required:true -->', `- **Temel skill:** \`${relBase}\` (${baseTitle})`, `- **Proje:** \`${projectRel}\``,
    `- **Tarih:** ${d}`, `- **Neden türetildi:** ${context}`, '<!-- @end -->', ''].join(nl) + nl +
    body.trimEnd() + nl + nl + ['## 9. Bu projede geçerli olanlar', '<!-- @id:PROJECT_RULES @required:true -->', delta, '<!-- @end -->', ''].join(nl);
  writeFileSync(skillFile, out);

  // R24: türev skill'in türü kaydedilmezse verify kırmızı yanar. Keel skill'i → skills.rules; proje türevi → skills.local.rules.
  const rulesFile = projPath ? path.join(projPath, '.agents/rules/skills.local.rules') : path.join(root, '.agents/rules/skills.rules');
  registerKind(rulesFile, slug, projectRel && projectRel !== '.' ? projectRel : 'turev skill', log);
  log('');
  log(`Türev skill: ${skillFile}`);
  log(`Temel       : ${relBase}`);
  return { slug, file: skillFile };
}

// ── new-keel: bu Keel’den yeni bir fabrika kopyası (keels/<slug>/) ───────────────────────────────
const KEEL_DIRS = ['scripts', 'payload', 'templates', '.agents', 'designer', 'skills', 'teams', 'docs', 'migrations', 'modes'];
// Ürüne giden kapı ve ayar dosyaları: eksik kalırsa türeyen Keel’in ürünleri kapısız kurulur. Kimlik dosyaları (package.json, plugin.json, README) taşınmaz.
const KEEL_FILES = ['.gitignore', '.gitattributes', '.editorconfig', '.githooks', '.claude/settings.json', '.codex/hooks.json', 'BOOTSTRAP.md', 'LICENSE'];
export async function newKeel(root, name, { destination = '', answers = '', nonInteractive = false, force = false, prompt, log = console.log } = {}) {
  const { copyKeelItem } = await import('./init-full.mjs');
  const { loadPayload } = await import('./manifest.mjs');
  const { buildIndex } = await import('./index.mjs');
  const slug = slugify(name ?? '');
  if (!slug) throw fail(`Keel adı boş olamaz: '${name ?? ''}'`);
  const target = path.join(destination ? abs(root, destination) : path.join(root, 'keels'), slug);
  if (existsSync(target) && !force) throw fail(`Keel zaten var: ${target}\nÜzerine yazmak için --force kullan.`);
  if (existsSync(target)) rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });
  const local = new RegExp(loadPayload(root).local);
  for (const dir of [...KEEL_DIRS, ...KEEL_FILES]) copyKeelItem(root, target, dir, local);
  for (const dir of ['projects', 'keels', 'docs/adr', 'docs/stories', 'specs']) mkdirSync(path.join(target, dir), { recursive: true });
  const version = keelVersionOf(root);
  const d = today();
  const answersFile = answers ? abs(root, answers) : path.join(target, '.answers/keel-agents.json');
  if (!existsSync(answersFile)) writeJson(answersFile, { KEEL_NAME: name, DATE: d, VERSION: version });
  log('');
  log(`Keel: ${name}  →  ${target}`);
  await ask(target, 'keel-agents', { answers: answersFile, nonInteractive, prompt, log });
  fill(target, 'keel-agents', { answers: answersFile, log });

  // Eski betiğin here-string'i LF yazıyordu; aynı kalır.
  const context = [`# CONTEXT — ${name}`, '', '> Canlı durum dosyası. Her oturum açılışında okunur, kapanışta güncellenir.', `> Son güncelleme: ${d} · Sürüm: ${version}`, '',
    '## Şu an neredeyiz', '', '- **Aşama:** fabrika kopyası kuruldu (kaynak: Keel).', '- **Aktif iş:** bu Keel’e özel şablon ve yetenekleri tanımlamak.',
    '- **Hazır olan:** `scripts/`, `templates/`, `.agents/`, `designer/` — hepsi bu kopyada çalışır.', '- **Hazır olmayan:** domaine özel skill/ekip, ilk proje.', '',
    '## Son kararlar (ADR)', '', '| No | Karar | Tarih |', '|---|---|---|', `| — | Bu Keel’in kararları sıfırdan \`docs/adr/\` altında birikir (kaynak Keel’in ADR'leri taşınmaz) | ${d} |`, '',
    '## Açık sorular', '', '- [?] Bu Keel’e hangi doküman şablonları eklenecek?', '', '## Sıradaki adım', '',
    '1. `node scripts/keel.mjs new-template designer/briefs/<yeni>.json`', '2. `node scripts/keel.mjs new-team "..."`', '3. `node scripts/keel.mjs init "..."`', '',
    '---', '', '## Projeler', '', '| Proje | Yol | Durum |', '|---|---|---|', '| (henüz yok) | `projects/<slug>` | — |'].join('\n');
  writeFileSync(path.join(target, 'CONTEXT.md'), context);
  // docs/handoff.md de yeni Keel’in malıdır: workflows/orchestration.md ona atıf yapar, yoksa R33 düşer (Q-016).
  const handoff = [
    `# Handoff — ${name}`, '', `- **Tarih:** ${d}`, '- **Son iş:** new-keel ile fabrika kopyası kuruldu.',
    '- **Durum:** kaynak Keel’in yapısı taşındı; proje dokümanları şema hattıyla üretilecek.', '## 1. Biten',
    '<!-- @id:DONE @required:true -->', '- (henüz iş yok)', '<!-- @end -->', '## 2. Yarım kalan',
    '<!-- @id:WIP @required:true -->', '- (henüz yok)', '<!-- @end -->', '## 3. Sıradaki komut',
    '<!-- @id:NEXT @required:true -->', '1. `node scripts/keel.mjs new-template designer/briefs/<yeni>.json`',
    '<!-- @end -->', '## 4. Tuzaklar', '<!-- @id:TRAPS @required:false -->', '- (henüz yok)', '<!-- @end -->',
    '## 5. Dosya işaretleri', '<!-- @id:ANCHORS @required:false -->', '- [Canlı durum](../CONTEXT.md).', '<!-- @end -->', '',
  ].join('\n');
  writeFileSync(path.join(target, 'docs/handoff.md'), handoff);
  const tplDir = path.join(target, 'templates');
  const templates = existsSync(tplDir) ? readdirSync(tplDir, { withFileTypes: true }).filter((e) => e.isFile() && e.name.endsWith('.md'))
    .map((e) => e.name.slice(0, -3)).sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })) : [];
  writeManifest(path.join(target, 'agent.config.json'), { kind: 'keel', name, slug, keelVersion: version, templates, answers: '.answers/keel-agents.json', action: 'new-keel', parent: parentOf(root) });
  log('');
  log(`Kimlik kartı yazıldı: ${path.join(target, 'agent.config.json')}`);
  log(`Şablon sayısı: ${templates.length}`);
  writeFileSync(path.join(target, 'INDEX.md'), buildIndex(target).markdown);
  return { slug, target };
}

// CLI: keel.mjs <komut> — etkileşimli sorular yalnız terminalde ve --non-interactive yoksa.
const str = (v) => (v === undefined || v === true ? '' : String(v));
export async function runMakeCli(cmd, o, root) {
  const nonInteractive = !!(o['non-interactive'] || o.noninteractive) || !process.stdin.isTTY;
  const { createInterface } = await import('node:readline/promises');
  const rl = nonInteractive ? null : createInterface({ input: process.stdin, output: process.stdout });
  const prompt = rl ? (t) => rl.question(t) : undefined;
  const force = !!o.force;
  const usage = {
    'new-template': 'new-template <brif> [--force]',
    'new-skill': 'new-skill "<Ad>" [--team <ekip>] [--answers <json>] [--non-interactive] [--force]',
    'new-skills': 'new-skills <paket> [--destination <klasör>] [--non-interactive] [--force]',
    'new-team': 'new-team "<Ad>" [--members a,b] [--answers <json>] [--non-interactive] [--force]',
    'extend-skill': 'extend-skill <temel> "<Ad>" [--project <proje>] [--context ..] [--delta ..] [--non-interactive] [--force]',
    'new-keel': 'new-keel "<Ad>" [--destination <klasör>] [--answers <json>] [--non-interactive] [--force]',
  }[cmd];
  const a0 = o._[0] ?? str(o[{ 'new-template': 'brief', 'new-skills': 'pack', 'extend-skill': 'from' }[cmd] ?? 'name']);
  if (!a0 || (cmd === 'extend-skill' && !(o._[1] ?? str(o.name)))) { console.error(`${cmd}: kullanım — node scripts/keel.mjs ${usage}`); rl?.close(); return 2; }
  try {
    if (cmd === 'new-template') newTemplate(root, a0, { force });
    else if (cmd === 'new-skill') await newSkill(root, a0, { team: str(o.team), answers: str(o.answers), nonInteractive, force, prompt });
    else if (cmd === 'new-skills') await newSkills(root, a0, { destination: str(o.destination), nonInteractive, force, prompt });
    else if (cmd === 'new-team') await newTeam(root, a0, { members: str(o.members), answers: str(o.answers), nonInteractive, force, prompt });
    else if (cmd === 'extend-skill') {
      const name = o._[0] !== undefined ? (o._[1] ?? str(o.name)) : str(o.name);
      await extendSkill(root, a0, name, { project: str(o.project), context: str(o.context), delta: str(o.delta), nonInteractive, force, prompt });
    } else if (cmd === 'new-keel') await newKeel(root, a0, { destination: str(o.destination), answers: str(o.answers), nonInteractive, force, prompt });
    return 0;
  } catch (e) { console.error(`${cmd}: ${e.message}`); return e.exitCode ?? 1; }
  finally { rl?.close(); }
}
