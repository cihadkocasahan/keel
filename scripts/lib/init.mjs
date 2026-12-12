// init.mjs — yeni projeyi lite profille kurar (ADR 0015/0016). Etkileşimsizdir; soru sormaz.
//
//   node scripts/kit.mjs init "<Proje Adı>" [--path <klasör>] [--stack auto|generic|rust|ts|py|delphi|go|dotnet]
//                                          [--git] [--force] [--docs]
//
// Kaynaklar: yük listesi scripts/lib/payload.json, metin şablonları scripts/lib/lite/*.tpl
// (init-project.ps1 aynı şablonları okur; metin iki yerde tutulmaz).
// Yalnız YENİ proje kurar: hedefte agent.config.json varsa mevcut projedir; hizalama
// align-project.ps1 ile (ileride kit.mjs adopt/upgrade) yapılır.
import { spawnSync } from 'node:child_process';
import { appendFileSync, copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildManifest, liteBytes, loadPayload } from './manifest.mjs';
import { lockProject } from './lock.mjs';
import { buildIndex } from './index.mjs';
import { projectProfile } from './profile.mjs';
import { verify, formatFinding } from './verify.mjs';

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
  const file = path.join(kitRoot, 'scripts', 'lib', 'lite', name);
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

// project-workflow.ps1 -Mode Initialize ile aynı profil ve ekip sözleşmesi.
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
}

function writeCard(target, { name, stack, kitRoot }) {
  const file = path.join(target, 'agent.config.json');
  const now = isoLocal();
  const versionFile = path.join(target, '.agents/VERSION');
  const kitVersion = existsSync(versionFile) ? readText(versionFile).trim() : '0.0.0';
  const card = {
    schema: 1, kind: 'project', name, slug: path.basename(target), kitVersion,
    initializedAt: now, updatedAt: now, answers: '', templates: [],
    outputs: ['AGENTS.md', 'CONTEXT.md', 'CHANGELOG.md', 'docs/handoff.md'],
    history: [{ at: now, action: 'init', kitVersion }],
    profile: 'lite', stack, sourceKit: kitRoot,
  };
  writeFileSync(file, JSON.stringify(card, null, 2));
}

export function initProject(kitRoot, { name, target, stack = 'auto', initGit = false, force = false, docs = false, log = console.log }) {
  if (!name || !slugify(name)) throw new Error(`Proje adı boş olamaz: '${name ?? ''}'`);
  if (!STACKS.includes(stack)) throw new Error(`stack şunlardan biri olmalı: ${STACKS.join(', ')}`);
  const kitCard = path.join(kitRoot, 'agent.config.json');
  if (existsSync(kitCard) && JSON.parse(readText(kitCard)).kind === 'project') {
    throw Object.assign(new Error(`init kit kökünden çalışır; bu klasör bir proje: ${kitRoot}`), { exitCode: 2 });
  }
  target = path.resolve(target || path.join(path.dirname(kitRoot), slugify(name)));
  if (existsSync(path.join(target, 'agent.config.json'))) {
    throw Object.assign(new Error(`hedef zaten bir proje (agent.config.json var): ${target}\n  Hizalama: .\\scripts\\align-project.ps1 -Path "${target}" -DryRun  (ADR 0016: ileride kit.mjs adopt/upgrade)`), { exitCode: 2 });
  }

  const prof = projectProfile(target);
  if (stack === 'auto') stack = prof.primaryStack;
  log(`[proje]  ${target}`);
  log(`[profil] lite · stack=${stack} · tur=${prof.projectKind}`);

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
  const wfFile = path.join(target, '.agents/project-workflow.json');
  if (existsSync(wfFile)) log('[korundu] .agents/project-workflow.json');
  else {
    const wf = workflowProfile(target, stack === 'auto' ? 'generic' : stack, prof);
    const teamFile = path.join(target, wf.team);
    if (!existsSync(teamFile)) {
      const rows = wf.roles.map((r) => `- **${r}** — ${DUTIES[r]}`).join(os.EOL);
      mkdirSync(path.dirname(teamFile), { recursive: true });
      writeFileSync(teamFile, renderTemplate(kitRoot, 'team.md.tpl', { ROLES: rows }) + os.EOL);
    }
    writeFileSync(wfFile, JSON.stringify(wf, null, 2) + os.EOL);
    log('[eklendi] .agents/project-workflow.json');
  }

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

export function runInitCli({ kitRoot, name, target, profile = 'lite', stack = 'auto', initGit, force, docs }) {
  if (profile !== 'lite') {
    console.error('init: Node yalnız lite profili kurar. Full profil: .\\scripts\\init-project.ps1 -Profile full (ADR 0016 dilim 2b).');
    return 2;
  }
  let r;
  try { r = initProject(kitRoot, { name, target, stack, initGit, force, docs }); }
  catch (e) { console.error(`init: ${e.message}`); return e.exitCode ?? 1; }
  console.log('');
  if (r.fail) { console.log('Denetim FAIL verdi; yukarıdaki bulguları düzelt.'); return 1; }
  console.log('=== Devir ===');
  console.log(`Proje hazır: ${r.target}`);
  console.log('1) Ajanı bu klasörde aç; ilk komut: node scripts/kit.mjs open --task "<istek>"');
  console.log(`2) Kit güncellenince: node "${path.join(kitRoot, 'scripts', 'kit.mjs')}" status --root "${r.target}"  (yükseltme: ADR 0016 dilim 3)`);
  return 0;
}
