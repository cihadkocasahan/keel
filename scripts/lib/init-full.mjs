// init-full.mjs — projeyi full profille kurar veya hizalar (ADR 0015/0016). Full proje, kitin
// payload.full.dirs klasörlerinin (ve .gitignore'un) birebir kopyasıdır; proje malı dört doküman
// project şemasından üretilir (ask + fill).
//
//   node scripts/kit.mjs init "<Proje Adı>" --profile full [--path <klasör>] [--stack auto|...]
//                        [--git] [--force] [--docs] [--align] [--answers <json>] [--non-interactive]
//
// Eski PowerShell akışının (init-project.ps1 full dalı + new-project.ps1) tek uygulaması budur;
// init-project.ps1 -Profile full ve align-project.ps1 buraya devreder.
// Yeni klasör: kit dosyaları kopyalanır, dokümanlar cevaplardan üretilir.
// Var olan klasör: kit klasörleri tazelenir (yerel dosyalar korunur), proje malı yalnız yoksa eklenir,
// dokümanlar yalnız eksikse veya kitin baytıyla aynıysa yazılır (ezmek için --force).
import { enableSdlc } from './sdlc.mjs';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { loadPayload } from './manifest.mjs';
import { docVars, initCoordination, initWorkflow, missingProjectDocs, renderTemplate } from './init.mjs';
import { lockProject, readLock } from './lock.mjs';
import { archiveDirFor, sameOnDisk } from './upgrade.mjs';
import { buildIndex } from './index.mjs';
import { projectProfile } from './profile.mjs';
import { docsInit } from './docs-site.mjs';
import { verify, formatFinding } from './verify.mjs';
import { alignmentBaseline, writeAlignmentNote } from './align.mjs';
import { ask } from './ask.mjs';
import { fill, loadSchema } from './fill.mjs';
import { makeHooksExecutable, readText, slugify, today } from './util.mjs';
import { writeManifest } from './card.mjs';
import { findMem0, memoryLine } from './memory-sink.mjs';
import { reconcile } from './reconcile.mjs';
import { chooseStrategy, readStrategy, setupBranches, writeStrategy } from './branch.mjs';
import { parentOf } from './kimlik.mjs';
import { committerForBootstrap } from './committer.mjs';

const PROJECT_OWNED = ['AGENTS.md', 'CONTEXT.md', '.gitignore', '.editorconfig', 'docs'];
const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const git = (cwd, args, opts = {}) => spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });

// Bir ağacı kopyalar (bağlantılar atlanır; kit manifesti de onları saymaz).
function copyTree(src, dest, filter = () => true, rel = '') {
  for (const e of readdirSync(src, { withFileTypes: true })) {
    if (e.isSymbolicLink()) continue;
    const childRel = rel ? `${rel}/${e.name}` : e.name;
    const s = path.join(src, e.name), d = path.join(dest, e.name);
    if (e.isDirectory()) copyTree(s, d, filter, childRel);
    else if (e.isFile() && filter(childRel)) { mkdirSync(path.dirname(d), { recursive: true }); copyFileSync(s, d); }
  }
}

// Copy-KitDirectory: .agents altında yerel dosyalar (oturum, kilit, hizalama kaydı, görevler) kopyalanmaz;
// claims.md yalnız projede yoksa tohumlanır. Diğer klasör ve dosyalar olduğu gibi üzerine yazılır.
export function copyKitItem(kitRoot, target, item, local = new RegExp(loadPayload(kitRoot).local)) {
  const src = path.join(kitRoot, item);
  if (!existsSync(src)) return false;
  const seeds = loadPayload(kitRoot).full.seed ?? {};
  const dest = path.join(target, item);
  if (!statSync(src).isDirectory()) { mkdirSync(path.dirname(dest), { recursive: true }); copyFileSync(src, dest); return true; }
  const filter = item === '.agents'
    ? (rel) => {
      const p = `.agents/${rel}`;
      if (seeds[p]) return false; // tohum: kurulumda şablondan bir kez yazılır, tazeleme ezmez (seedFiles)
      return !local.test(p) || (p === '.agents/claims.md' && !existsSync(path.join(target, p)));
    }
    : item === 'docs'
      ? (rel) => ['project-workflow.md', 'calisma-duzeni.md'].includes(rel) // Yalnız genel kullanım kılavuzları projeye gider; kitin kendi ADR/handoff/sprint/site dokümanları (ve docs/adr/README'sindeki kit listesi) proje bağlamına ait değildir — projelerin dokümanları fill/şema hattıyla üretilir (Q-016).
      : () => true;
  copyTree(src, dest, filter);
  if (item === '.agents') writeSeeds(kitRoot, target, seeds);
  return true;
}

// .agents altındaki tohum dosyaları (payload.full.seed) projenin malıdır: yoksa kaynağından yazılır, varsa dokunulmaz.
function writeSeeds(kitRoot, target, seeds) {
  for (const [rel, source] of Object.entries(seeds)) {
    const dest = path.join(target, rel), src = path.join(kitRoot, source);
    if (rel.startsWith('.agents/') && !existsSync(dest) && existsSync(src)) { mkdirSync(path.dirname(dest), { recursive: true }); copyFileSync(src, dest); }
  }
}

// PROJE.md: ajanın proje kökünde önce okuyacağı işaret (eski Write-ProjectNote metni).
export function projectNote(name, slug, date = today()) {
  return `<!-- proje: ${slug} | türetim: ${date} | kaynak kit: Keel -->
# ${name}

Bu proje \`Keel\` kitinden türetildi. Ajanlar için giriş sözleşmesi: [AGENTS.md](AGENTS.md).

## İlk üç adım

1. \`CONTEXT.md\` → "Şu an neredeyiz" bölümünü bu projeye göre düzelt.
2. \`node scripts/kit.mjs ask prd\` → soruları yanıtla, sonra \`node scripts/kit.mjs fill prd\`.
3. \`node scripts/kit.mjs verify\` → 0 FAIL gör.

## Bu projede kit ile aynı olan

- \`.agents/\` (kurallar, personalar, şemalar)
- \`templates/\` (anchor'lı şablonlar)
- \`scripts/\` (ask, fill, verify, new-project)

Kit tarafında bir düzeltme yaparsan **önce kit kökünde** yap; sonra bu projeye taşı.`;
}

// Künye: kart yazımı card.mjs'te (lite dışındaki tüm üreticiler aynı kodu kullanır).
export function writeFullCard(target, { name, stack, kitRoot, templates, outputs, answers, action = 'init' }) {
  const versionFile = path.join(target, '.agents/VERSION');
  const kitVersion = existsSync(versionFile) ? readText(versionFile).trim() : '0.0.0';
  writeManifest(path.join(target, 'agent.config.json'), { kind: 'project', name, slug: path.basename(target), kitVersion,
    templates, outputs, answers, action, profile: 'full', stack, sourceKit: kitRoot, parent: parentOf(kitRoot) });
}

// Eski kilit, kitin yanlışlıkla kopyalanmış kendi kayıtlarını sayıyorsa el değmemiş olanı arşive kalkar; kilit yenilenince iz kaybolur.
function retireKitRecords(target, local, log) {
  let lock;
  try { lock = readLock(target); } catch { return; }
  const rels = Object.entries(lock?.files ?? {}).filter(([rel, e]) => e.owner === 'kit' && local.test(rel) && existsSync(path.join(target, rel)) && sameOnDisk(path.join(target, rel), e)).map(([rel]) => rel);
  if (!rels.length) return;
  const dir = archiveDirFor(target, lock.kit?.version ?? 'eski', 'align');
  for (const rel of rels) { const to = path.join(target, dir, rel); mkdirSync(path.dirname(to), { recursive: true }); renameSync(path.join(target, rel), to); }
  log(`[arşiv]  kitin kendi kayıtları kaldırıldı (${rels.length}) → ${dir}`);
}

export async function initFullProject(kitRoot, { name, target, stack = 'auto', initGit = false, force = false, docs = false, align = false,
  answers = '', branchStrategy = '', sdlc = true, nonInteractive = true, prompt, log = console.log } = {}) {
  const slug = slugify(name ?? '');
  if (!slug) throw new Error(`Proje adı boş olamaz: '${name ?? ''}'`);
  target = path.resolve(target || path.join(path.dirname(kitRoot), slug));
  const strategyIn = chooseStrategy({ explicit: branchStrategy, answersFile: answers ? path.resolve(target, answers) : '', previous: readStrategy(target).card?.branchStrategy });
  const card = path.join(target, 'agent.config.json');
  if (existsSync(card) && JSON.parse(readText(card)).kind === 'kit') {
    throw Object.assign(new Error(`hedef bir kit kopyası (kind=kit); proje kurulumu projeler içindir: ${target}`), { exitCode: 2 });
  }
  // Profil kopyadan önce ölçülür: kitin mcp/ klasörü yeni projeyi MCP sunucusu gösterir.
  const prof = projectProfile(target);
  if (stack === 'auto') stack = prof.primaryStack;
  log(`[proje]  ${target}`);
  log(`[profil] full · stack=${stack} · tur=${prof.projectKind}`);
  const before = (align || existsSync(card)) ? alignmentBaseline(kitRoot, target, 'full') : null;

  const payload = loadPayload(kitRoot);
  const local = new RegExp(payload.local);
  const isNew = !existsSync(target);
  if (isNew) {
    mkdirSync(target, { recursive: true });
    for (const item of [...PROJECT_OWNED, ...payload.full.dirs]) copyKitItem(kitRoot, target, item, local);
    for (const dir of ['docs', 'docs/adr', 'docs/stories', 'specs']) mkdirSync(path.join(target, dir), { recursive: true });
    log('[kit]    kit dosyaları kopyalandı');
  } else {
    for (const item of payload.full.dirs) {
      if (copyKitItem(kitRoot, target, item, local)) log(`[kit] ${item} tazelendi`);
    }
    for (const item of PROJECT_OWNED) {
      if (!existsSync(path.join(target, item)) && copyKitItem(kitRoot, target, item, local)) log(`[eklendi] ${item}`);
    }
    for (const dir of ['docs', 'docs/adr', 'docs/stories', 'specs', 'research']) mkdirSync(path.join(target, dir), { recursive: true });
  }
  writeSeeds(kitRoot, target, payload.full.seed ?? {});
  // Projenin kendi kısa README'si: kitin README'si kiti anlatır, görselleri projede yoktur.
  if (!existsSync(path.join(target, 'README.md'))) {
    writeFileSync(path.join(target, 'README.md'), renderTemplate(kitRoot, 'README.md.tpl', docVars(name, stack, prof)));
    log('[eklendi] README.md');
  }
  if (!existsSync(path.join(target, 'PROJE.md'))) {
    writeFileSync(path.join(target, 'PROJE.md'), projectNote(name, isNew ? slug : path.basename(target)));
    log('[eklendi] PROJE.md');
  }
  // Ajan araçlarının tanımları (skill köprüleri, oturum hook'u), .gitignore ve hook izni (ADR 0018).
  for (const c of reconcile(kitRoot, target)) log(`[araç]   ${c.path} — ${c.reason}`);

  // Proje dokümanları: yeni projede hepsi; var olanda yalnız eksik, başlangıç metninde kalmış
  // veya kitin baytıyla aynı olanlar (--force hepsini yeniden yazar).
  const answersRel = answers ? path.relative(target, path.resolve(target, answers)) : '.answers/project.json';
  const schemaFile = path.join(target, '.agents/schemas/project.json');
  const schema = existsSync(schemaFile) ? loadSchema(schemaFile) : { outputs: [] };
  const outputs = (schema.outputs ?? []).filter((o) => o?.output).map((o) => String(o.output));
  const templates = (schema.outputs ?? []).filter((o) => o?.output).map((o) => path.basename(String(o.template), path.extname(String(o.template))));
  let missing = outputs;
  if (!isNew) {
    missing = outputs.filter((o) => {
      const dst = path.join(target, o), src = path.join(kitRoot, o);
      if (!existsSync(dst)) return true;
      if (o === 'CONTEXT.md' && readText(dst).includes('İlk dolgu:')) return true;
      return existsSync(src) && sha(dst) === sha(src);
    });
  }
  const writeDocs = force || outputs.length === 0 || missing.length > 0;
  log('');
  log(`init: ${name}`);
  log(`yol : ${target}`);
  if (writeDocs) {
    if (force) log('[force] proje dokümanları cevaplardan yeniden yazılacak');
    else if (missing.length > 0 && missing.length < outputs.length) log(`[üretilecek] ${missing.join(', ')}`);
    await ask(target, 'project', { answers: answersRel, nonInteractive, prompt, log });
    const only = force || missing.length === outputs.length ? [] : missing;
    fill(target, 'project', { answers: answersRel, only, log });
  } else {
    log('[korundu] AGENTS.md · CONTEXT.md · CHANGELOG.md · docs/handoff.md — üzerine yazılmadı (ezmek için --force)');
  }

  // ADR listesi baştan yazılır; eskiden ilk yükseltmeye kalıyordu.
  for (const [rel, text] of missingProjectDocs(kitRoot, target, { profile: 'full' })) { mkdirSync(path.dirname(path.join(target, rel)), { recursive: true }); writeFileSync(path.join(target, rel), text); }
  initCoordination(kitRoot, target);
  initWorkflow(kitRoot, target, stack, prof, log);
  if (docs || prof.hasMkDocs) docsInit(target, log);

  if (initGit && !existsSync(path.join(target, '.git'))) {
    git(target, ['init', '-b', 'master', '-q']);
    log('[git]    git init -b master yapildi');
  }
  if (existsSync(path.join(target, '.git'))) {
    const hooks = git(target, ['config', '--get', 'core.hooksPath']);
    if (hooks.status === 0 && hooks.stdout.trim()) log('[git]    mevcut core.hooksPath korundu');
    else { git(target, ['config', 'core.hooksPath', '.githooks']); log('[git]    core.hooksPath = .githooks ayarlandı'); }
  }

  if (outputs.length) {
    writeFullCard(target, { name, stack, kitRoot, templates, outputs, answers: '.answers/project.json' });
    log('[kart] agent.config.json yazıldı');
  }
  const strategy = writeStrategy(target, strategyIn) ?? strategyIn;
  enableSdlc(target, { value: sdlc !== false });
  log(`[dal]    strateji: ${strategy} (ADR 0017)`);
  log(`[bellek] ${memoryLine(findMem0({ root: target }))}`);
  retireKitRecords(target, local, log);
  const locked = lockProject(kitRoot, target, { profile: 'full' });
  log(locked.ok ? '[kilit]  .agents/kit.lock.json yazıldı' : `[kilit]  yazılmadı: ${locked.mismatches.length} kit dosyası farklı`);

  writeFileSync(path.join(target, 'INDEX.md'), buildIndex(target).markdown);
  if (before) writeAlignmentNote(kitRoot, target, before, log);
  const v = verify(target);
  log('');
  log(`verify: ${target}`);
  for (const f of v.findings) log(formatFinding(f));
  log(`FAIL: ${v.fail}    WARN: ${v.warn}`);
  log(`Sonuç: ${v.fail ? 'BAŞARISIZ' : 'TAMAM'}`);

  if (initGit && v.fail === 0 && existsSync(path.join(target, '.git')) && git(target, ['rev-parse', '--verify', '--quiet', 'HEAD']).status !== 0) {
    git(target, ['add', '-A']);
    makeHooksExecutable(target);
    const who = committerForBootstrap(target, { log });
    git(target, [...who.args, 'commit', '-q', '-m', 'chore: scaffold from Keel kit'], { env: { ...process.env, ...who.env } });
    setupBranches(target, strategy, log);
  }
  return { target, stack, fail: v.fail, warn: v.warn };
}
