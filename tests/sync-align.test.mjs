// sync-align.test.mjs — kit.mjs sync (eski sync-kit.ps1), kit.mjs align (eski align-project.ps1)
// ve proje profil taraması (eski self-test.ps1 adım 5).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, appendFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { projectProfile } from '../scripts/lib/profile.mjs';
import { inspect } from '../scripts/lib/project-workflow.mjs';

const kit = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(kit, 'scripts/kit.mjs');
const run = (args, cwd = kit) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', cwd });
const git = (cwd, ...args) => spawnSync('git', ['-C', cwd, '-c', 'user.email=t@t', '-c', 'user.name=t', ...args], { encoding: 'utf8' });

function withTmp(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'kit-sync-'));
  try { return fn(tmp); } finally { rmSync(tmp, { recursive: true, force: true }); }
}

test('sync: künyeli proje upgrade ile, kit kopyası klasör kopyasıyla; dry-run fark varsa 2', () => withTmp((tmp) => {
  const lite = path.join(tmp, 'lite');
  const full = path.join(tmp, 'full');
  assert.equal(run(['init', 'Lite', '--path', lite]).status, 0);
  assert.equal(run(['init', 'Full', '--profile', 'full', '--path', full, '--non-interactive']).status, 0);
  const k = run(['new-kit', 'Kopya', '--destination', tmp, '--non-interactive']);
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
  assert.equal(readFileSync(path.join(copy, 'templates/adr.md'), 'utf8'), readFileSync(path.join(kit, 'templates/adr.md'), 'utf8'));
  assert.ok(existsSync(path.join(copy, 'templates/kopyaya-ozel.md')), 'kopyaya özel dosya silinmez');
  const card = JSON.parse(readFileSync(path.join(copy, 'agent.config.json'), 'utf8'));
  assert.equal(card.kind, 'kit');
  assert.equal(card.history.at(-1).action, 'sync');
  assert.equal(card.sourceKit, kit);
  assert.ok(existsSync(path.join(copy, '.agents/kit.lock.json')));

  assert.equal(run(['sync', '--external', ext, '--dry-run', '--skip-root-check', '--only', 'kopya']).status, 0, 'taşımadan sonra fark yok');
}));

test('align: eski projeye rapor, --apply kayıpsız hizalar ve dalları düzeltir; kit kopyası 2', () => withTmp((tmp) => {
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
  assert.ok(existsSync(path.join(p, '.agents/kit.lock.json')));
  assert.ok(existsSync(path.join(p, '.agents/kit-alignment.json')));
  assert.equal(git(p, 'branch', '--show-current').stdout.trim(), 'develop');
  assert.equal(git(p, 'show-ref', '--verify', '--quiet', 'refs/heads/master').status, 0);
  assert.match(apply.stdout, /Son kontrol: node \.agents\/bin\/kit\.mjs verify --compact/);

  const k = run(['new-kit', 'Kit', '--destination', tmp, '--non-interactive']);
  assert.equal(k.status, 0, k.stdout + k.stderr);
  assert.equal(run(['align', path.join(tmp, 'kit')]).status, 0);
  assert.equal(run(['align', path.join(tmp, 'kit'), '--apply']).status, 2, 'kit kopyası align ile hizalanmaz');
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
