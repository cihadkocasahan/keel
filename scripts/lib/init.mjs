// init.mjs — projeyi lite profille kurar veya hizalar (ADR 0015/0016). Etkileşimsizdir; soru sormaz.
//
//   node scripts/kit.mjs init "<Proje Adı>" [--path <klasör>] [--stack auto|generic|rust|ts|py|delphi|go|dotnet]
//                                          [--git] [--force] [--docs] [--align]
//
// Kaynaklar: yük listesi payload/payload.json, metin şablonları payload/lite/*.tpl. Lite kurulumun
// tek uygulaması budur; init-project.ps1 -Profile lite ve align-project.ps1 buraya devreder.
// Varsayılan yalnız YENİ proje kurar. --align mevcut projeyi kayıpsız hizalar: kit dosyaları
// yenilenir, proje malı dosyalar (AGENTS.md, CONTEXT.md, ekip, profil) korunur, agent.config.json
// geçmişi sürer ve etkilenen yollar .agents/kit-alignment.json'a yazılır.
import { spawnSync } from 'node:child_process';
import { appendFileSync, copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildManifest, liteBytes, loadPayload } from './manifest.mjs';
import { lockProject } from './lock.mjs';
import { buildIndex } from './index.mjs';
import { projectProfile } from './profile.mjs';
import { verify, formatFinding } from './verify.mjs';
import { alignmentBaseline, writeAlignmentNote } from './align.mjs';

const STACKS = ['auto', 'generic', 'rust', 'ts', 'py', 'delphi', 'go', 'dotnet'];
const readText = (p) => readFileSync(p, 'utf8').replace(/^﻿/, '');
const pad = (n) => String(n).padStart(2, '0');
const today = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const isoLocal = (d = new Date()) => `${today(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

// _lib.ps1 → ConvertTo-Slug ile aynı kural.
export function slugify(text) {
  const map = { 'ı': 'i', 'İ': 'i', 'ş': 's', 'Ş': 's', 'ğ': 'g', 'Ğ': 'g', 'ü': 'u', 'Ü': 'u', 'ö': 'o', 'Ö': 'o', 'ç': 'c', 'Ç': 'c' };
  const t = String(text).replace(/[ıİşŞğĞüÜöÖçÇ]/g, (c) => map[c]);
  // .NET ToCharArray UTF-16 birimi gezer: BMP dışı karakter iki tire üretir, sonra tek tireye iner.
  let out = '';
  for (const ch of t.split('')) out += /[A-Za-z0-9]/.test(ch) ? ch.toLowerCase() : '-';
  return out.replace(/-{2,}/g, '-').replace(/^-+|-+$/g, '').toLowerCase();
}

export function renderTemplate(kitRoot, name, vars) {
  const file = path.join(kitRoot, 'payload', 'lite', name);
  const text = readText(file).replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => {
    if (!(k in vars)) throw new Error(`şablon değişkeni verilmedi: ${k} (${name})`);
    return String(vars[k]);
  });
  return text;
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

// Ekip ve kapı profili: tek uygulama burada (lite ve full init aynı kodu kullanır).
// project-workflow.ps1 -Mode Inspect aynı sinyal tablosuyla önizleme gösterir.
const AREAS = [
  ['platform', ['src/service.rs', 'os/linux', 'os/freebsd', 'systemd']],
  ['release', ['setup.iss', 'setup-no-password.iss', 'scripts/publish-agent.ps1', 'Dockerfile', 'docker-compose.yml', 'docker-compose.yaml', 'installer']],
  ['communications', ['hub', 'proto', 'fileserver', 'mcp']],
  ['interface', ['webui', 'frontend', 'src-tauri', 'DESIGN.md', 'app/crates/gui', 'platform/desktop/src-tauri']],
  ['recovery', ['backups', 'nas-recovery']],
];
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

export function workflowProfile(target, stack, prof) {
  const signals = {};
  for (const [area, paths] of AREAS) {
    const found = paths.filter((p) => existsSync(path.join(target, p)));
    if (found.length) signals[area] = found;
  }
  const roles = ['coordination', 'implementation', 'review'];
  const gates = [
    { id: 'scope', stages: ['Review', 'Release'], area: 'core', independent: false },
    { id: 'verification', stages: ['Review', 'Release'], area: 'core', independent: false },
    { id: 'independent-review', stages: ['Review', 'Release'], area: 'core', independent: true },
    { id: 'product-acceptance', stages: ['Release'], area: 'core', independent: false },
  ];
  for (const area of Object.keys(signals)) {
    roles.push(area);
    gates.push({ id: `${area}-acceptance`, stages: ['Release'], area, independent: false });
  }
  return { schema: 1, stack, projectKind: prof.projectKind, stacks: prof.stacks, team: 'teams/project-delivery/TEAM.md', roles, signals, gates };
}

function writeIfMissing(file, text, force, log) {
  if (existsSync(file) && !force) return false;
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
  log?.(file);
  return true;
}

function git(cwd, args) {
  return spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8' });
}

function initCoordination(kitRoot, target) {
  const ignorePath = path.join(target, '.gitignore');
  const lines = existsSync(ignorePath) ? readText(ignorePath).split(/\r?\n/) : [];
  const wanted = ['.agents/sessions.json', '.agents/sessions.json.*.tmp', '.agents/logs/sessions.jsonl', '.agents/kit-alignment.json.*.tmp',
    '/.devin/developer.local.json', '/.devin/developer.local.json.*.tmp'];
  if (!lines.includes('.zwork/')) wanted.push('/.zwork/workflow-runs/');
  const missing = wanted.filter((l) => !lines.includes(l));
  if (missing.length) appendFileSync(ignorePath, os.EOL + missing.join(os.EOL) + os.EOL);

  // Yerel geliştirici profili: kitte varsa projeye yalnız yolunu taşıyan bir başvuru yazılır (Git dışında).
  const rel = '.devin/developer.local.json';
  const source = path.join(kitRoot, rel), dest = path.join(target, rel);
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
export function initWorkflow(kitRoot, target, stack, prof = projectProfile(target), log = console.log) {
  const wfFile = path.join(target, '.agents/project-workflow.json');
  if (existsSync(wfFile)) { log('[korundu] .agents/project-workflow.json'); return false; }
  const wf = workflowProfile(target, stack === 'auto' ? 'generic' : stack, prof);
  const teamFile = path.join(target, wf.team);
  if (!existsSync(teamFile)) {
    const rows = wf.roles.map((r) => `- **${r}** — ${DUTIES[r]}`).join(os.EOL);
    mkdirSync(path.dirname(teamFile), { recursive: true });
    writeFileSync(teamFile, renderTemplate(kitRoot, 'team.md.tpl', { ROLES: rows }) + os.EOL);
  }
  mkdirSync(path.dirname(wfFile), { recursive: true });
  writeFileSync(wfFile, JSON.stringify(wf, null, 2) + os.EOL);
  log('[eklendi] .agents/project-workflow.json');
  return true;
}

// Künye: yeniden init'te initializedAt, answers ve geçmiş korunur; geçmişe satır eklenir (son 20).
function writeCard(target, { name, stack, kitRoot }) {
  const file = path.join(target, 'agent.config.json');
  const prev = existsSync(file) ? JSON.parse(readText(file)) : null;
  const now = isoLocal();
  const versionFile = path.join(target, '.agents/VERSION');
  const kitVersion = existsSync(versionFile) ? readText(versionFile).trim() : '0.0.0';
  const history = [...(Array.isArray(prev?.history) ? prev.history.filter(Boolean) : []), { at: now, action: 'init', kitVersion }].slice(-20);
  const card = {
    schema: 1, kind: 'project', name, slug: path.basename(target), kitVersion,
    initializedAt: prev?.initializedAt ? String(prev.initializedAt) : now, updatedAt: now,
    answers: prev?.answers ? String(prev.answers) : '', templates: [],
    outputs: ['AGENTS.md', 'CONTEXT.md', 'CHANGELOG.md', 'docs/handoff.md'],
    history,
    profile: 'lite', stack, sourceKit: kitRoot,
  };
  writeFileSync(file, JSON.stringify(card, null, 2));
}

export function initProject(kitRoot, { name, target, stack = 'auto', initGit = false, force = false, docs = false, align = false, log = console.log }) {
  if (!name || !slugify(name)) throw new Error(`Proje adı boş olamaz: '${name ?? ''}'`);
  if (!STACKS.includes(stack)) throw new Error(`stack şunlardan biri olmalı: ${STACKS.join(', ')}`);
  const kitCard = path.join(kitRoot, 'agent.config.json');
  if (existsSync(kitCard) && JSON.parse(readText(kitCard)).kind === 'project') {
    throw Object.assign(new Error(`init kit kökünden çalışır; bu klasör bir proje: ${kitRoot}`), { exitCode: 2 });
  }
  target = path.resolve(target || path.join(path.dirname(kitRoot), slugify(name)));
  const card = path.join(target, 'agent.config.json');
  if (existsSync(card)) {
    if (!align) {
      throw Object.assign(new Error(`hedef zaten bir proje (agent.config.json var): ${target}\n  Hizalama: .\\scripts\\align-project.ps1 -Path "${target}" -DryRun  veya  node scripts/kit.mjs init "<Ad>" --path "${target}" --align`), { exitCode: 2 });
    }
    const kind = JSON.parse(readText(card)).kind;
    if (kind === 'kit') throw Object.assign(new Error(`hedef bir kit kopyası (kind=kit); hizalama projeler içindir: ${target}`), { exitCode: 2 });
  }

  const prof = projectProfile(target);
  if (stack === 'auto') stack = prof.primaryStack;
  log(`[proje]  ${target}`);
  log(`[profil] lite · stack=${stack} · tur=${prof.projectKind}`);
  // Hizalamada önce mevcut durumun ölçüsü alınır; yazılan yollar sonra kayda geçer.
  const before = align ? alignmentBaseline(kitRoot, target, 'lite') : null;

  for (const dir of ['.agents', '.agents/rules', '.agents/workflows', '.agents/adapters', '.agents/logs', 'skills', '.githooks', 'scripts', 'docs', 'docs/adr']) {
    mkdirSync(path.join(target, dir), { recursive: true });
  }

  // Kit dosyaları (lite): profil bölümleri çıkarılmış bayt; seed dosyaları yalnız yoksa.
  const payload = loadPayload(kitRoot);
  for (const rel of payload.lite.files) {
    const src = path.join(kitRoot, rel);
    if (!existsSync(src)) continue;
    mkdirSync(path.dirname(path.join(target, rel)), { recursive: true });
    writeFileSync(path.join(target, rel), liteBytes(src));
  }
  for (const [rel, srcRel] of Object.entries(payload.lite.seed ?? {})) {
    const src = path.join(kitRoot, srcRel), dest = path.join(target, rel);
    if (existsSync(src) && !existsSync(dest)) { mkdirSync(path.dirname(dest), { recursive: true }); copyFileSync(src, dest); }
  }

  const vars = {
    NAME: name, TODAY: today(), STACK: stack,
    STACK_DISPLAY: prof.stacks.length > 1 ? `${stack} (${prof.stacks.join(', ')})` : stack,
    KIND: prof.projectKind,
    TOP_DIRS_LINE: prof.topDirs.length ? '\n- **Üst Dizinler:** ' + prof.topDirs.join(', ') : '',
    KIND_NOTE: prof.topDirs.length ? ` (tür: \`${prof.projectKind}\`, dizinler: ${prof.topDirs.join(', ')})` : ` (tür: \`${prof.projectKind}\`)`,
    VERIFY_CMDS: prof.verifyCommands.length ? prof.verifyCommands.join('\n') : defaultVerifyCommands(stack),
  };
  const t = (n) => renderTemplate(kitRoot, n, vars);
  writeIfMissing(path.join(target, '.agents/rules/audit.rules'), t('audit.rules.tpl'), false);
  writeIfMissing(path.join(target, 'AGENTS.md'), t('AGENTS.md.tpl'), force);
  writeIfMissing(path.join(target, 'CONTEXT.md'), t('CONTEXT.md.tpl'), force);
  writeIfMissing(path.join(target, 'CHANGELOG.md'), t('CHANGELOG.md.tpl'), force);
  writeIfMissing(path.join(target, 'docs/handoff.md'), t('handoff.md.tpl'), force);
  writeIfMissing(path.join(target, 'docs/adr/README.md'), t('adr-README.md.tpl'), force);
  writeIfMissing(path.join(target, '.agents/logs/README.md'), t('logs-README.md.tpl'), force);
  if (stack === 'rust') writeIfMissing(path.join(target, 'clippy.toml'), t('clippy.toml.tpl'), false);

  initCoordination(kitRoot, target);

  // Ekip ve kapılar (.agents/project-workflow.json + teams/project-delivery/TEAM.md)
  initWorkflow(kitRoot, target, stack, prof, log);

  if (docs || prof.hasMkDocs) {
    const ps = spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(target, 'scripts/docs-site.ps1'), '-Action', 'Init', '-Path', target], { stdio: 'inherit' });
    if (ps.error) log('[UYARI] dokümantasyon sitesi kurulmadı: PowerShell yok (scripts/docs-site.ps1 -Action Init sonra çalıştırılmalı).');
    else if (ps.status !== 0) throw new Error(`docs-site init başarısız: ${ps.status}`);
  }

  // Git: istenirse init; varsa hook yolu (mevcut core.hooksPath korunur).
  if (initGit && !existsSync(path.join(target, '.git'))) {
    git(target, ['init', '-b', 'master', '-q']);
    log('[git]    git init -b master yapildi');
  }
  if (existsSync(path.join(target, '.git'))) {
    const hooks = git(target, ['config', '--get', 'core.hooksPath']);
    if (hooks.status === 0 && hooks.stdout.trim()) log('[git]    mevcut core.hooksPath korundu');
    else { git(target, ['config', 'core.hooksPath', '.githooks']); log('[git]    core.hooksPath = .githooks ayarlandı'); }
  }

  writeCard(target, { name, stack, kitRoot });
  const locked = lockProject(kitRoot, target, { profile: 'lite' });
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
    git(target, ['-c', 'user.name=agent-kit', '-c', 'user.email=agent@local', 'commit', '-q', '-m', 'chore: bootstrap lite harness from agent-env-setup']);
    git(target, ['checkout', '-b', 'develop', '-q']);
    log('[git]    master + develop dallari olusturuldu (aktif: develop)');
  }
  return { target, stack, fail: v.fail, warn: v.warn };
}

export function runInitCli({ kitRoot, name, target, profile = 'lite', stack = 'auto', initGit, force, docs, align }) {
  if (profile !== 'lite') {
    console.error('init: Node yalnız lite profili kurar. Full profil: .\\scripts\\init-project.ps1 -Profile full.');
    return 2;
  }
  let r;
  try { r = initProject(kitRoot, { name, target, stack, initGit, force, docs, align }); }
  catch (e) { console.error(`init: ${e.message}`); return e.exitCode ?? 1; }
  console.log('');
  if (r.fail) { console.log('Denetim FAIL verdi; yukarıdaki bulguları düzelt.'); return 1; }
  console.log('=== Devir ===');
  console.log(`Proje hazır: ${r.target}`);
  console.log('1) Ajanı bu klasörde aç; ilk komut: node scripts/kit.mjs open --task "<istek>"');
  console.log(`2) Kit güncellenince: node "${path.join(kitRoot, 'scripts', 'kit.mjs')}" status --root "${r.target}"  (yükseltme: ADR 0016 dilim 3)`);
  return 0;
}

// Full init (init-project.ps1 -Profile full) ekip ve kapı profilini buradan yazar; metin tek yerde kalır.
export function runWorkflowInitCli({ kitRoot, root, stack = 'generic' }) {
  if (!STACKS.includes(stack)) { console.error(`workflow-init: stack şunlardan biri olmalı: ${STACKS.join(', ')}`); return 2; }
  if (!root || !existsSync(root)) { console.error(`workflow-init: proje klasörü yok: ${root}`); return 2; }
  try { initWorkflow(kitRoot, root, stack); } catch (e) { console.error(`workflow-init: ${e.message}`); return 1; }
  return 0;
}
