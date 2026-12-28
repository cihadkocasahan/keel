// sync-align.test.mjs — keel.mjs sync (eski sync-keel.ps1), keel.mjs align (eski align-project.ps1)
// ve proje profil taraması (eski self-test.ps1 adım 5).
import './isolate.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, appendFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { projectProfile } from '../scripts/lib/profile.mjs';
import { inspect } from '../scripts/lib/project-workflow.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(keel, 'scripts/keel.mjs');
const run = (args, cwd = keel) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', cwd });
const git = (cwd, ...args) => spawnSync('git', ['-C', cwd, '-c', 'user.email=t@t', '-c', 'user.name=t', ...args], { encoding: 'utf8' });

function withTmp(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-sync-'));
  try { return fn(tmp); } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

process.env.KEEL_DELEGATED ??= '1'; // testler motor kökünü doğrudan çalıştırır (eski kit.mjs shim'i)
test('sync: künyeli proje upgrade ile, keel kopyası klasör kopyasıyla; dry-run fark varsa 2', () => withTmp((tmp) => {
  const lite = path.join(tmp, 'lite');
  const full = path.join(tmp, 'full');
  assert.equal(run(['init', 'Lite', '--path', lite]).status, 0);
  assert.equal(run(['init', 'Full', '--profile', 'full', '--path', full, '--non-interactive']).status, 0);
  const k = run(['new-keel', 'Kopya', '--destination', tmp, '--non-interactive']);
  assert.equal(k.status, 0, k.stdout + k.stderr);
  const copy = path.join(tmp, 'kopya');
  appendFileSync(path.join(copy, 'templates/adr.md'), '\nyerel değişiklik\n');
  writeFileSync(path.join(copy, 'templates/kopyaya-ozel.md'), '# özel\n');
  const ext = `${lite},${full},${copy}`;

  const dry = run(['sync', '--external', ext, '--dry-run', '--skip-root-check']);
  assert.equal(dry.status, 2, dry.stdout + dry.stderr);
  assert.match(dry.stdout, /\[.*lite\]  lite · upgrade · sürüm .* · 0 değişiklik, 0 manual/);
  assert.match(dry.stdout, /\[.*full\]  full · upgrade/);
  assert.match(dry.stdout, /güncellenecek: templates\/adr\.md/);
  assert.ok(readFileSync(path.join(copy, 'templates/adr.md'), 'utf8').includes('yerel değişiklik'), 'dry-run dosya yazmaz');

  const real = run(['sync', '--external', ext, '--skip-root-check']);
  assert.equal(real.status, 0, real.stdout + real.stderr);
  assert.match(real.stdout, /korunan özel dosyalar → templates:1/);
  assert.equal(readFileSync(path.join(copy, 'templates/adr.md'), 'utf8'), readFileSync(path.join(keel, 'templates/adr.md'), 'utf8'));
  assert.ok(existsSync(path.join(copy, 'templates/kopyaya-ozel.md')), 'kopyaya özel dosya silinmez');
  const card = JSON.parse(readFileSync(path.join(copy, 'agent.config.json'), 'utf8'));
  assert.equal(card.kind, 'keel');
  assert.equal(card.history.at(-1).action, 'sync');
  assert.equal(card.sourceKeel, keel);
  assert.ok(existsSync(path.join(copy, '.agents/keel.lock.json')));

  assert.equal(run(['sync', '--external', ext, '--dry-run', '--skip-root-check', '--only', 'kopya']).status, 0, 'taşımadan sonra fark yok');
}));

test('align: eski projeye rapor, --apply kayıpsız hizalar ve dalları düzeltir; keel kopyası 2', () => withTmp((tmp) => {
  const p = path.join(tmp, 'eski');
  mkdirSync(path.join(p, 'src'), { recursive: true });
  writeFileSync(path.join(p, 'AGENTS.md'), '# Eski\n\nkendi metnim\n');
  writeFileSync(path.join(p, 'CLAUDE.md'), 'x\n');
  writeFileSync(path.join(p, 'Cargo.toml'), '[package]\nname = "a"\n');
  writeFileSync(path.join(p, 'src/main.rs'), 'fn main() {}\n');
  git(tmp, 'init', '-q', '-b', 'main', p);
  git(p, 'add', '-A');
  git(p, 'commit', '-qm', 'ilk');

  const report = run(['align', p]);
  assert.equal(report.status, 0, report.stdout + report.stderr);
  assert.match(report.stdout, /stack : rust/);
  assert.match(report.stdout, /\[EKSIK\] agent\.config\.json/);
  assert.match(report.stdout, /\[NOT\]   AGENTS\.md eksik basliklar/);
  assert.match(report.stdout, /\[DIGER\] Tespit edilen ajan\/hook dosyalari: CLAUDE\.md/);
  assert.match(report.stdout, /'main' dali tespit edildi/);
  assert.ok(!existsSync(path.join(p, 'agent.config.json')), 'rapor dosya yazmaz');

  const apply = run(['align', p, '--apply', '--normalize-branches']);
  assert.equal(apply.status, 0, apply.stdout + apply.stderr);
  const agents = readFileSync(path.join(p, 'AGENTS.md'), 'utf8');
  assert.ok(agents.includes('kendi metnim'), 'proje metni korunur');
  assert.ok(existsSync(path.join(p, '.agents/keel.lock.json')));
  assert.ok(existsSync(path.join(p, '.agents/keel-alignment.json')));
  assert.equal(git(p, 'branch', '--show-current').stdout.trim(), 'develop');
  assert.equal(git(p, 'show-ref', '--verify', '--quiet', 'refs/heads/master').status, 0);
  assert.match(apply.stdout, /Son kontrol: node \.agents\/bin\/keel\.mjs verify --compact/);

  const k = run(['new-keel', 'Keel', '--destination', tmp, '--non-interactive']);
  assert.equal(k.status, 0, k.stdout + k.stderr);
  assert.equal(run(['align', path.join(tmp, 'keel')]).status, 0);
  assert.equal(run(['align', path.join(tmp, 'keel'), '--apply']).status, 2, 'keel kopyası align ile hizalanmaz');
}));

test('profil taraması: Delphi kurulumu, Tauri monorepo, ops/altyapı', () => withTmp((tmp) => {
  const write = (rel, text) => { const f = path.join(tmp, rel); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, text); };
  const wf = (dir) => { const out = []; inspect(dir, { stack: projectProfile(dir).primaryStack }, (l) => out.push(l)); return out.join('\n'); };

  mkdirSync(path.join(tmp, 'delphi/installer'), { recursive: true });
  write('delphi/App.groupproj', '<Project/>');
  const d = projectProfile(path.join(tmp, 'delphi'));
  assert.equal(d.primaryStack, 'delphi');
  assert.equal(d.projectKind, 'desktop-delphi');
  assert.match(wf(path.join(tmp, 'delphi')), /release-acceptance/);

  mkdirSync(path.join(tmp, 'mono/platform/desktop/src-tauri'), { recursive: true });
  write('mono/backend/Cargo.toml', '[package]');
  write('mono/webui/package.json', '{"name":"ui","scripts":{"check":"tsc","test":"vitest"}}');
  const t = projectProfile(path.join(tmp, 'mono'));
  assert.ok(t.isMonorepo);
  assert.equal(t.projectKind, 'desktop-tauri');
  assert.ok(t.stacks.includes('rust') && t.stacks.includes('ts'));
  assert.ok(t.verifyCommands.includes('npm --prefix webui run check'));
  assert.ok(t.verifyCommands.includes('npm --prefix webui test'));

  mkdirSync(path.join(tmp, 'ops/backups'), { recursive: true });
  write('ops/OPNsense-Rehber.md', '# Rehber');
  const o = projectProfile(path.join(tmp, 'ops'));
  assert.equal(o.primaryStack, 'generic');
  assert.equal(o.projectKind, 'ops-infra');
  assert.match(wf(path.join(tmp, 'ops')), /recovery-acceptance/);
}));

// Eski project-workflow-test.ps1'in PowerShell'e bağlı olmayan kısmı: mevcut projeyi hizalama, tekrar hizalamada
// proje malının korunması, yerel koşuların Git dışında kalması ve hizalama sonrası sync'in fark görmemesi.
test('mevcut proje: önizleme yazmaz, hizalama hook/profil/ekip/tarif/koşuyu korur, sonra sync fark görmez', () => withTmp((tmp) => {
  const p = path.join(tmp, 'existing');
  mkdirSync(p);
  writeFileSync(path.join(p, 'setup.iss'), 'fixture');
  const preview = run(['align', p]);
  assert.equal(preview.status, 0, preview.stdout + preview.stderr);
  assert.match(preview.stdout, /release-acceptance/, 'kurulum sinyali release-acceptance kapısı ister');
  assert.match(preview.stdout, /\.agents\/bin\/workflow\.mjs/);
  assert.deepEqual(readdirSync(p), ['setup.iss'], 'önizleme projeye yazmaz');

  assert.equal(git(p, 'init', '-q').status, 0);
  mkdirSync(path.join(p, 'custom-hooks'));
  writeFileSync(path.join(p, 'custom-hooks/pre-commit'), '# fixture');
  git(p, 'config', 'core.hooksPath', 'custom-hooks');
  const first = run(['align', p, '--apply']);
  assert.equal(first.status, 0, first.stdout + first.stderr);
  assert.equal(git(p, 'config', '--get', 'core.hooksPath').stdout.trim(), 'custom-hooks', 'hook yolu korunur');
  assert.equal(readFileSync(path.join(p, 'setup.iss'), 'utf8'), 'fixture');

  const profileFile = path.join(p, '.agents/project-workflow.json');
  const profile = JSON.parse(readFileSync(profileFile, 'utf8'));
  const teamFile = path.join(p, profile.team);
  const before = { profile: readFileSync(profileFile), team: readFileSync(teamFile) };
  mkdirSync(path.join(p, '.devin/workflows'), { recursive: true });
  const recipe = path.join(p, '.devin/workflows/custom.json');
  writeFileSync(recipe, '{"schema":1,"stages":[[{"id":"check","role":"reviewer"}]]}');
  const wf = (...args) => spawnSync(process.execPath, [path.join(p, '.agents/bin/workflow.mjs'), ...args, '--root', p], { encoding: 'utf8' });
  const started = wf('start', '--file', recipe);
  assert.equal(started.status, 0, started.stderr);
  const runInfo = JSON.parse(started.stdout);
  assert.equal(runInfo.steps[0].id, 'check');
  assert.equal(git(p, 'check-ignore', '-q', '--', `.agentwork/workflow-runs/${runInfo.id}/0000000001.json`).status, 0, 'yerel koşular Git dışında');

  assert.equal(run(['align', p, '--apply']).status, 0);
  assert.ok(readFileSync(profileFile).equals(before.profile), 'profil korunur');
  assert.ok(readFileSync(teamFile).equals(before.team), 'ekip korunur');
  assert.equal(readFileSync(recipe, 'utf8'), '{"schema":1,"stages":[[{"id":"check","role":"reviewer"}]]}', 'tarif korunur');
  const saved = wf('inspect', '--run', runInfo.id);
  assert.equal(saved.status, 0, saved.stderr);
  assert.equal(JSON.parse(saved.stdout).revision, runInfo.revision, 'koşu korunur');

  const sync = run(['sync', '--external', p, '--only', p, '--dry-run', '--skip-root-check']);
  assert.equal(sync.status, 0, sync.stdout + sync.stderr);
}));
