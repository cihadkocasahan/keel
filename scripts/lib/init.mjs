// init.mjs — projeyi lite profille kurar veya hizalar (ADR 0015/0016). Etkileşimsizdir; soru sormaz.
//
//   node scripts/keel.mjs init "<Proje Adı>" [--path <klasör>] [--stack auto|generic|rust|ts|py|delphi|go|dotnet]
//                                          [--packs auto|a,b] [--git] [--force] [--docs] [--align]
//
// Kaynaklar: yük listesi payload/payload.json, metin şablonları payload/lite/*.tpl. Lite kurulumun
// tek uygulaması budur; init-project.ps1 -Profile lite ve align-project.ps1 buraya devreder.
// Varsayılan yalnız YENİ proje kurar. --align mevcut projeyi kayıpsız hizalar: keel dosyaları
// yenilenir, proje malı dosyalar (AGENTS.md, CONTEXT.md, ekip, profil) korunur, agent.config.json
// geçmişi sürer ve etkilenen yollar .agents/keel-alignment.json'a yazılır.
import { enableSdlc } from './sdlc.mjs';
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, lstatSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildManifest, liteBytes, liteEntries, loadPayload, pathRewrites, rewritePaths } from './manifest.mjs';
import { keelBlock, replaceBlock } from './block.mjs';
import { lockProject } from './lock.mjs';
import { buildIndex } from './index.mjs';
import { projectProfile } from './profile.mjs';
import { workflowProfile } from './project-workflow.mjs';
import { docsInit } from './docs-site.mjs';
import { verify, formatFinding } from './verify.mjs';
import { alignmentBaseline, migrateLayout, writeAlignmentNote } from './align.mjs';
import { parentOf } from './identity.mjs';
import { normalizeCard } from './card.mjs';
import { isoLocal, makeHooksExecutable, readText, slugify, today } from './util.mjs';
import { chooseStrategy, readStrategy, setupBranches, writeStrategy } from './branch.mjs';
import { findMem0, memoryLine } from './memory-sink.mjs';
import { detectPacks, parsePacks, readCardPacks } from './packs.mjs';
import { stateFileFor } from './harness.mjs';
import { committerForBootstrap } from './committer.mjs';
import { missingIgnores, reconcile } from './reconcile.mjs';

const STACKS = ['auto', 'generic', 'rust', 'ts', 'py', 'delphi', 'go', 'dotnet'];
export { slugify };

export function renderTemplate(keelRoot, name, vars) {
  const file = path.join(keelRoot, 'payload', 'lite', name);
  const text = readText(file).replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => {
    if (!(k in vars)) throw new Error(`şablon değişkeni verilmedi: ${k} (${name})`);
    return String(vars[k]);
  });
  return text;
}

// Proje dokümanları (proje malı): init yoksa yazar, upgrade eski projede eksik olanı ekler (ADR 0024).
export const PROJECT_DOCS = [
  ['CONTEXT.md', 'CONTEXT.md.tpl'],
  ['CHANGELOG.md', 'CHANGELOG.md.tpl'],
  ['docs/handoff.md', 'handoff.md.tpl'],
  ['docs/adr/README.md', 'adr-README.md.tpl'],
  ['README.md', 'README.md.tpl'],
];

export function docVars(name, stack, prof, rewrites = []) {
  return {
    NAME: name, TODAY: today(), STACK: stack,
    STACK_DISPLAY: prof.stacks.length > 1 ? `${stack} (${prof.stacks.join(', ')})` : stack,
    KIND: prof.projectKind,
    TOP_DIRS_LINE: prof.topDirs.length ? '\n- **Üst Dizinler:** ' + prof.topDirs.join(', ') : '',
    KIND_NOTE: prof.topDirs.length ? ` (tür: \`${prof.projectKind}\`, dizinler: ${prof.topDirs.join(', ')})` : ` (tür: \`${prof.projectKind}\`)`,
    VERIFY_CMDS: rewritePaths(prof.verifyCommands.length ? prof.verifyCommands.join('\n') : defaultVerifyCommands(stack), rewrites),
  };
}

// Eski projede eksik proje dokümanları: [yol, metin]. Lite tümünü, full yalnız ADR listesini (diğerleri
// full şablonlarından init --align ile üretilir) döner.
export function missingProjectDocs(keelRoot, target, { profile = 'lite', name = '', stack = '' } = {}) {
  const missing = PROJECT_DOCS.filter(([rel, tpl]) => !existsSync(path.join(target, rel)) && existsSync(path.join(keelRoot, 'payload', 'lite', tpl)));
  if (!missing.length) return [];
  if (profile !== 'lite') return missing.filter(([rel]) => rel === 'docs/adr/README.md').map(([rel, tpl]) => [rel, renderTemplate(keelRoot, tpl, {}).replace(/\.agents\/bin\/keel\.mjs/g, 'scripts/keel.mjs')]);
  const prof = projectProfile(target);
  const st = stack && STACKS.includes(stack) && stack !== 'auto' ? stack : prof.primaryStack;
  const vars = docVars(name || path.basename(target), st, prof, pathRewrites(loadPayload(keelRoot)));
  return missing.map(([rel, tpl]) => [rel, renderTemplate(keelRoot, tpl, vars)]);
}

function defaultVerifyCommands(stack) {
  return {
    rust: 'cargo test\ncargo clippy --all-targets -- -D warnings\ncargo fmt --check',
    ts: 'npm test\nnpm run build',
    py: 'pytest\nruff check .',
    delphi: '# Delphi proje dosyasi (.groupproj / .dproj) ile build ve DUnitX calistir',
    go: 'go test ./...\ngo vet ./...',
    dotnet: 'dotnet test\ndotnet build',
  }[stack] ?? '# Projenin build / test komutlarini buraya ekle';
}

// Ekip ve kapı profili: tablo project-workflow.mjs'de (lite ve full init aynı kodu kullanır).
const DUTIES = {
  recovery: 'Yedekleme ve geri yükleme prosedürlerini doğrula.',
  coordination: 'Kapsamı, görev kimliğini ve sıradaki işi kaydet.',
  implementation: 'Değişikliği uygula ve doğrulama sonucunu kaydet.',
  review: 'Aynı revizyonu bağımsız olarak incele ve sonucu kaydet.',
  platform: 'Desteklenen işletim sistemlerinde yaşam döngüsünü doğrula.',
  release: 'Paket kimliğini, güncellemeyi ve geri alma sonucunu kaydet.',
  communications: 'Bağlantı, abonelik ve kapsam içindeki yetkileri doğrula.',
  interface: 'Kullanıcının normal giriş yolunu ve arayüz kabulünü doğrula.',
};

function writeIfMissing(file, text, force, log) {
  if (existsSync(file) && !force) return false;
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
  log?.(file);
  return true;
}

function git(cwd, args, opts = {}) {
  return spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
}

export function initCoordination(keelRoot, target) {
  const ignorePath = path.join(target, '.gitignore');
  const lines = existsSync(ignorePath) ? readText(ignorePath).split(/\r?\n/) : [];
  const missing = missingIgnores(lines);
  if (missing.length) appendFileSync(ignorePath, os.EOL + missing.join(os.EOL) + os.EOL);

  // Yerel geliştirici profili: Keel’de varsa projeye yalnız yolunu taşıyan bir başvuru yazılır (Git dışında).
  const rel = '.devin/developer.local.json';
  const source = path.join(keelRoot, rel), dest = path.join(target, rel);
  if (existsSync(source) && !existsSync(dest)) {
    const dir = path.dirname(dest);
    if (existsSync(dir) && lstatSync(dir).isSymbolicLink()) throw new Error('Yerel geliştirici profili yönlendirilmiş klasöre yazılamaz.');
    const inside = git(target, ['rev-parse', '--is-inside-work-tree']);
    if (inside.status === 0 && inside.stdout.trim() === 'true' && git(target, ['check-ignore', '--quiet', '--', rel]).status !== 0) {
      throw new Error(`Yerel geliştirici profili Git dışında olmalı: ${rel}`);
    }
    mkdirSync(dir, { recursive: true });
    writeFileSync(dest, JSON.stringify({ schema: 1, profilePath: source }, null, 4) + os.EOL);
  }

  // Mevcut AGENTS.md orkestrasyon kurallarını göstermiyorsa tek satırlık işaretçi eklenir.
  const agents = path.join(target, 'AGENTS.md');
  if (!existsSync(agents)) return;
  const body = readText(agents);
  if (/\.agents[/\\]workflows[/\\]orchestration\.md/.test(body)) return;
  const nl = body.includes('\r\n') ? '\r\n' : '\n';
  appendFileSync(agents, nl + 'İşe başlamadan ve devir alırken [orkestrasyon kurallarını](.agents/workflows/orchestration.md) oku. Araç keşfi, betik yeniden kullanımı, oturum ve devir adımlarını uygula.' + nl);
}

// Ekip sözleşmesi ve kapı profili; ikisi de yalnız yoksa yazılır (proje malıdır).
export function initWorkflow(keelRoot, target, stack, prof = projectProfile(target), log = console.log) {
  // Süreç dosyaları kiple çözülür: thin/attached'ta stateRoot altına yazılır, repo temiz kalır (ADR 0053).
  const wfFile = stateFileFor(target, '.agents/project-workflow.json');
  if (existsSync(wfFile)) { log('[korundu] .agents/project-workflow.json'); return false; }
  const wf = workflowProfile(target, stack === 'auto' ? 'generic' : stack, prof);
  const teamFile = stateFileFor(target, wf.team);
  if (!existsSync(teamFile)) {
    const rows = wf.roles.map((r) => `- **${r}** — ${DUTIES[r]}`).join(os.EOL);
    mkdirSync(path.dirname(teamFile), { recursive: true });
    let team = renderTemplate(keelRoot, 'team.md.tpl', { ROLES: rows });
    // Şablon keel yollarını yazar (full proje scripts/ taşır); lite projede betikler .agents/bin/ altında.
    if (existsSync(path.join(target, '.agents/bin/keel.mjs'))) team = rewritePaths(team, pathRewrites(loadPayload(keelRoot)));
    writeFileSync(teamFile, team + os.EOL);
  }
  mkdirSync(path.dirname(wfFile), { recursive: true });
  writeFileSync(wfFile, JSON.stringify(wf, null, 2) + os.EOL);
  log('[eklendi] .agents/project-workflow.json');
  return true;
}

// Künye: yeniden init'te initializedAt, answers ve geçmiş korunur; geçmişe satır eklenir (son 20).
function writeCard(target, { name, stack, keelRoot, packs }) {
  const file = path.join(target, 'agent.config.json');
  const prev = existsSync(file) ? JSON.parse(readText(file)) : null;
  const now = isoLocal();
  const versionFile = path.join(target, '.agents/VERSION');
  const keelVersion = existsSync(versionFile) ? readText(versionFile).trim() : '0.0.0';
  const history = [...(Array.isArray(prev?.history) ? prev.history.filter(Boolean) : []), { at: now, action: 'init', keelVersion }].slice(-20);
  const card = {
    schema: 1, kind: 'project', name, slug: path.basename(target), keelVersion,
    initializedAt: prev?.initializedAt ? String(prev.initializedAt) : now, updatedAt: now,
    answers: prev?.answers ? String(prev.answers) : '', templates: [],
    outputs: ['AGENTS.md', 'CONTEXT.md', 'CHANGELOG.md', 'docs/handoff.md'],
    history,
    profile: 'lite', stack, sourceKeel: keelRoot, parent: parentOf(keelRoot), skillPacks: packs,
    ...(prev?.brief && typeof prev.brief === 'object' ? { brief: prev.brief } : {}),
  };
  writeFileSync(file, JSON.stringify(card, null, 2));
}

// Git hook'ları depo bazlıdır (Q-050): projenin kendi .git'i yoksa ve üst bir deponun içindeyse
// core.hooksPath üst depoya yazılamaz — uyar ve geç. Kendi deposu varsa hook yolu ona yazılır;
// worktree/gitfile gibi toplevel hedeften farklıysa mutlak yol kullanılır.
export function setupGitHooks(target, { initGit = false, log = console.log } = {}) {
  const dotgit = path.join(target, '.git');
  if (initGit && !existsSync(dotgit)) {
    git(target, ['init', '-b', 'master', '-q']);
    log('[git]    git init -b master yapildi');
  }
  if (!existsSync(dotgit)) {
    const inside = git(target, ['rev-parse', '--is-inside-work-tree']);
    if (inside.status === 0 && inside.stdout.trim() === 'true') {
      log('[git][WARN] Proje, kendi .git deposu olmayan bir klasörün içinde bir deponun alt klasörü; git hook\'ları depo bazlı olduğundan Keel hook\'ları bağlanamadı. Çözüm: projeye ayrı repo aç (git init) ya da init --git.');
    }
    return;
  }
  // Hedef depo kökü mü? --show-cdup yol yazımından (8.3 kısa ad, büyük/küçük harf,
  // worktree) bağımsız olarak bunu söyler: kökte boş, alt klasörde '../' döner.
  const cdup = git(target, ['rev-parse', '--show-cdup']);
  const hooksPath = cdup.status === 0 && cdup.stdout.trim()
    ? path.join(target, '.githooks')
    : '.githooks';
  const hooks = git(target, ['config', '--get', 'core.hooksPath']);
  if (hooks.status === 0 && hooks.stdout.trim()) { log('[git]    mevcut core.hooksPath korundu'); return; }
  git(target, ['config', 'core.hooksPath', hooksPath]);
  log(`[git]    core.hooksPath = ${hooksPath} ayarlandı`);
}

export function initProject(keelRoot, { name, target, stack = 'auto', packs: packsIn = '', initGit = false, force = false, docs = false, align = false, branchStrategy = '', sdlc = true, log = console.log }) {
  if (!name || !slugify(name)) throw new Error(`Proje adı boş olamaz: '${name ?? ''}'`);
  if (!STACKS.includes(stack)) throw new Error(`stack şunlardan biri olmalı: ${STACKS.join(', ')}`);
  const strategyIn = chooseStrategy({ explicit: branchStrategy, previous: target ? readStrategy(path.resolve(target)).card?.branchStrategy : '' });
  const keelCard = path.join(keelRoot, 'agent.config.json');
  if (existsSync(keelCard) && normalizeCard(JSON.parse(readText(keelCard))).kind === 'project') {
    throw Object.assign(new Error(`init keel kökünden çalışır; bu klasör bir proje: ${keelRoot}`), { exitCode: 2 });
  }
  target = path.resolve(target || path.join(path.dirname(keelRoot), slugify(name)));
  const card = path.join(target, 'agent.config.json');
  if (existsSync(card)) {
    if (!align) {
      throw Object.assign(new Error(`hedef zaten bir proje (agent.config.json var): ${target}\n  Hizalama: node scripts/keel.mjs init "<Ad>" --path "${target}" --align`), { exitCode: 2 });
    }
    const kind = normalizeCard(JSON.parse(readText(card))).kind;
    if (kind === 'keel') throw Object.assign(new Error(`hedef bir keel kopyası (kind=keel); hizalama projeler içindir: ${target}`), { exitCode: 2 });
  }

  const prof = projectProfile(target);
  if (stack === 'auto') stack = prof.primaryStack;
  log(`[proje]  ${target}`);
  log(`[profil] lite · stack=${stack} · tur=${prof.projectKind}`);
  // Stack paketleri (ADR 0022): --packs verilmediyse künyedeki seçim, o da yoksa algılanan.
  const detected = detectPacks(target, { stack, profile: prof });
  const packs = packsIn ? parsePacks(packsIn, detected) : (readCardPacks(target) ?? detected);
  log(`[paket]  ${packs.join(', ')}${packsIn ? '' : ' (algılanan; değiştirmek: --packs ya da keel.mjs packs)'}`);
  // Hizalamada önce mevcut durumun ölçüsü alınır; yazılan yollar sonra kayda geçer.
  const before = align ? alignmentBaseline(keelRoot, target, 'lite') : null;

  for (const dir of ['.agents', '.agents/bin', '.agents/rules', '.agents/workflows', '.agents/adapters', '.agents/logs', 'skills', '.githooks', 'docs', 'docs/adr']) {
    mkdirSync(path.join(target, dir), { recursive: true });
  }

  // Keel dosyaları (lite): betikler .agents/bin/ altına; .md dosyalarında profil bölümleri çıkarılmış ve
  // keel yolları proje yollarına çevrilmiş bayt. Seed dosyaları yalnız yoksa.
  const payload = loadPayload(keelRoot);
  const rewrites = pathRewrites(payload);
  for (const [rel, srcRel] of liteEntries(payload, { keelRoot, packs })) {
    const src = path.join(keelRoot, srcRel);
    if (!existsSync(src)) continue;
    mkdirSync(path.dirname(path.join(target, rel)), { recursive: true });
    writeFileSync(path.join(target, rel), liteBytes(src, rewrites));
  }
  // Eski düzen (keel betikleri scripts/ altında): değişmemiş kopyalar kalkar, proje metnindeki yollar çevrilir.
  if (align) migrateLayout(keelRoot, target, log);
  for (const [rel, srcRel] of Object.entries(payload.lite.seed ?? {})) {
    const src = path.join(keelRoot, srcRel), dest = path.join(target, rel);
    if (existsSync(src) && !existsSync(dest)) { mkdirSync(path.dirname(dest), { recursive: true }); writeFileSync(dest, liteBytes(src, rewrites)); }
  }
  for (const c of reconcile(keelRoot, target)) log(`[araç]   ${c.path} — ${c.reason}`);

  const vars = docVars(name, stack, prof, rewrites);
  const t = (n) => renderTemplate(keelRoot, n, vars);
  writeIfMissing(path.join(target, '.agents/rules/audit.rules'), t('audit.rules.tpl'), false);
  // AGENTS.md proje malıdır; yalnız keel:begin/keel:end arası (yönetilen blok) her hizalamada yenilenir.
  const block = keelBlock(keelRoot);
  const agentsFile = path.join(target, 'AGENTS.md');
  if (!writeIfMissing(agentsFile, renderTemplate(keelRoot, 'AGENTS.md.tpl', { ...vars, KEEL_BLOCK: block }), force)) {
    const current = readFileSync(agentsFile, 'utf8');
    const next = replaceBlock(current, block);
    if (next === null) log('[manual] AGENTS.md yönetilen blok (keel:begin/keel:end) yok; keel metni bu dosyada güncellenmez (ADR 0016 adopt).');
    else if (next !== current) { writeFileSync(agentsFile, next); log('[keel]    AGENTS.md yönetilen blok yenilendi'); }
  }
  for (const [rel, tpl] of PROJECT_DOCS) writeIfMissing(path.join(target, rel), t(tpl), force);
  writeIfMissing(path.join(target, '.agents/logs/README.md'), t('logs-README.md.tpl'), force);
  if (stack === 'rust') writeIfMissing(path.join(target, 'clippy.toml'), t('clippy.toml.tpl'), false);

  initCoordination(keelRoot, target);

  // Ekip ve kapılar (.agents/project-workflow.json + teams/project-delivery/TEAM.md)
  initWorkflow(keelRoot, target, stack, prof, log);

  if (docs || prof.hasMkDocs) {
    docsInit(target, log);
  }

  setupGitHooks(target, { initGit, log });

  writeCard(target, { name, stack, keelRoot, packs });
  const strategy = writeStrategy(target, strategyIn);
  enableSdlc(target, { value: sdlc !== false });
  log(`[dal]    strateji: ${strategy} (ADR 0017)`);
  log(`[bellek] ${memoryLine(findMem0({ root: target }))}`);
  if (!readStrategy(target).card?.brief) log('[tarif]  hedef, alan ve bitiş ölçütü kayıtlı değil — ajan ilk oturumda skills/proje-tarifi/SKILL.md ile sorar (ADR 0020)');
  const locked = lockProject(keelRoot, target, { profile: 'lite' });
  log(locked.ok ? '[kilit]  .agents/keel.lock.json yazıldı' : `[kilit]  yazılmadı: ${locked.mismatches.length} keel dosyası farklı`);

  writeFileSync(path.join(target, 'INDEX.md'), buildIndex(target).markdown);
  if (before) writeAlignmentNote(keelRoot, target, before, log);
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
    git(target, [...who.args, 'commit', '-q', '-m', 'chore: bootstrap lite harness from Keel'], { env: { ...process.env, ...who.env } });
    setupBranches(target, strategy, log);
  }
  return { target, stack, fail: v.fail, warn: v.warn };
}

export async function runInitCli({ keelRoot, name, target, profile = 'lite', stack = 'auto', packs = '', initGit, force, docs, align, answers, branchStrategy = '', sdlc = true, nonInteractive = true }) {
  if (!['lite', 'full'].includes(profile)) { console.error(`init: profil lite veya full olmalı: ${profile}`); return 2; }
  if (profile === 'full') return runFullInit({ keelRoot, name, target, stack, initGit, force, docs, align, answers, branchStrategy, sdlc, nonInteractive });
  let r;
  try { r = initProject(keelRoot, { name, target, stack, packs, initGit, force, docs, align, branchStrategy, sdlc }); }
  catch (e) { console.error(`init: ${e.message}`); return e.exitCode ?? 1; }
  console.log('');
  if (r.fail) { console.log('Denetim FAIL verdi; yukarıdaki bulguları düzelt.'); return 1; }
  console.log('=== Devir ===');
  console.log(`Proje hazır: ${r.target}`);
  console.log('1) Ajanı bu klasörde aç; ilk komut: node .agents/bin/keel.mjs open --task "<istek>"');
  console.log(`2) Keel güncellenince: node "${path.join(keelRoot, 'scripts', 'keel.mjs')}" status --root "${r.target}"  (yükseltme: ADR 0016 dilim 3)`);
  return 0;
}

// Full profil: keel klasörlerinin kopyası + project şemasından dört doküman (init-full.mjs).
// Etkileşimli kurulumda project şemasının soruları sorulur; --non-interactive varsayılanları yazar.
async function runFullInit({ keelRoot, name, target, stack, initGit, force, docs, align, answers, branchStrategy, sdlc, nonInteractive }) {
  if (!STACKS.includes(stack)) { console.error(`init: stack şunlardan biri olmalı: ${STACKS.join(', ')}`); return 2; }
  const keelCard = path.join(keelRoot, 'agent.config.json');
  if (existsSync(keelCard) && normalizeCard(JSON.parse(readText(keelCard))).kind === 'project') {
    console.error(`init: init keel kökünden çalışır; bu klasör bir proje: ${keelRoot}`);
    return 2;
  }
  const { initFullProject } = await import('./init-full.mjs');
  const { createInterface } = await import('node:readline/promises');
  const rl = nonInteractive ? null : createInterface({ input: process.stdin, output: process.stdout });
  let r;
  try { r = await initFullProject(keelRoot, { name, target, stack, initGit, force, docs, align, answers, branchStrategy, sdlc, nonInteractive, prompt: (t) => rl.question(t) }); }
  catch (e) { console.error(`init: ${e.message}`); return e.exitCode ?? 1; }
  finally { rl?.close(); }
  console.log('');
  if (r.fail) { console.log('Denetim FAIL verdi; CONTEXT.md → Açık sorular bölümüne bak.'); return 1; }
  console.log('Proje hazır. Sonraki adım:');
  console.log(`  1) Workspace icinde bu klasoru ac: ${r.target}`);
  console.log('  2) node scripts/keel.mjs open --task "<istek>"');
  console.log('  3) node scripts/keel.mjs ask prd');
  return 0;
}

// keel.mjs init komutu: hedefi belirler, sonra runInitCli'yi çağırır.
//   --path <klasör>         hedefin kendisi
//   --destination <klasör>  hedefin üst klasörü; hedef <klasör>/<slug>
//   (ikisi de yoksa)        lite: etkileşimliyse sorar, değilse Keel’in yanındaki <slug>; full: Keel’in yanındaki <slug>
//   --new                   hedef zaten varsa kurmaz (eski new-project)
//   --replace               hedef varsa önce siler (eski new-project -Force); keel kökü ve Keel’in üst klasörleri silinmez
//   --align-if-project      hedefte agent.config.json varsa --align ile hizalar (eski init-project.ps1 davranışı)
export async function runInitCommand(keelRoot, o) {
  const name = o._?.[0] ?? (o.name === true ? '' : o.name);
  const profile = o.profile ? String(o.profile) : 'lite';
  const str = (v) => (v && v !== true ? String(v) : '');
  const slug = slugify(name ?? '');
  if (!slug) { console.error(`init: proje adı boş olamaz: '${name ?? ''}'`); return 2; }
  const explicitNonInteractive = !!(o['non-interactive'] || o.noninteractive);
  let target = str(o.path) ? path.resolve(str(o.path)) : str(o.destination) ? path.join(path.resolve(str(o.destination)), slug) : '';
  const fallback = path.join(path.dirname(keelRoot), slug);
  if (!target && profile === 'lite' && !explicitNonInteractive && process.stdin.isTTY) {
    const { createInterface } = await import('node:readline/promises');
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
      const answer = (await rl.question(`Hedef proje klasörü (keel dışı önerilir) [${fallback}]: `)).trim();
      target = answer ? path.resolve(answer) : fallback;
    } finally { rl.close(); }
  }
  if (o.new && !o.replace && existsSync(target || fallback)) {
    console.error(`init: hedef klasör zaten var: ${target || fallback}\n  Üzerine yazmak için --replace kullan.`);
    return 2;
  }
  if (o.replace && existsSync(target || fallback)) {
    const doomed = target || fallback;
    const rel = path.relative(doomed, keelRoot);
    if (!rel || !rel.startsWith('..')) { console.error(`init: --replace keel kökünü ya da onu içeren klasörü silmez: ${doomed}`); return 2; }
    rmSync(doomed, { recursive: true, force: true });
  }
  const align = !!o.align || (!!o['align-if-project'] && existsSync(path.join(target || fallback, 'agent.config.json')));
  return runInitCli({
    keelRoot, name, target, profile, stack: o.stack ? String(o.stack) : 'auto', packs: str(o.packs), initGit: !!o.git, force: !!o.force, docs: !!o.docs, align,
    answers: str(o.answers), branchStrategy: str(o['branch-strategy']), sdlc: !o['no-sdlc'], nonInteractive: profile !== 'full' || !process.stdin.isTTY || explicitNonInteractive,
  });
}

// Full init (init-project.ps1 -Profile full) ekip ve kapı profilini buradan yazar; metin tek yerde kalır.
export function runWorkflowInitCli({ keelRoot, root, stack = 'generic' }) {
  if (!STACKS.includes(stack)) { console.error(`workflow-init: stack şunlardan biri olmalı: ${STACKS.join(', ')}`); return 2; }
  if (!root || !existsSync(root)) { console.error(`workflow-init: proje klasörü yok: ${root}`); return 2; }
  try { initWorkflow(keelRoot, root, stack); } catch (e) { console.error(`workflow-init: ${e.message}`); return 1; }
  return 0;
}
