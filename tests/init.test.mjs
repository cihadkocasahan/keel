// init.test.mjs — lite kurulum ve hizalama (ADR 0016 dilim 2b). Lite kurulumun tek uygulaması
// scripts/lib/init.mjs; bu testler gerçek kit kökünden geçici klasörlere kurar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initProject } from '../scripts/lib/init.mjs';

const kit = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const quiet = () => {};
const read = (f) => readFileSync(f, 'utf8');
const json = (f) => JSON.parse(read(f));
const git = (cwd, ...args) => spawnSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@local', ...args], { encoding: 'utf8' });

function withTemp(fn) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'kit-init-'));
  try { return fn(dir); } finally { rmSync(dir, { recursive: true, force: true }); }
}

test('yeni lite proje: kit dosyaları, künye, kilit, ekip ve denetim', () => withTemp((tmp) => {
  const target = path.join(tmp, 'yeni');
  const r = initProject(kit, { name: 'Yeni Proje', target, stack: 'generic', log: quiet });
  assert.equal(r.fail, 0);
  for (const rel of ['AGENTS.md', 'CONTEXT.md', 'INDEX.md', 'scripts/kit.mjs', '.agents/kit.lock.json',
    '.agents/project-workflow.json', 'teams/project-delivery/TEAM.md', '.agents/rules/audit.rules']) {
    assert.ok(existsSync(path.join(target, rel)), rel);
  }
  assert.ok(!existsSync(path.join(target, 'payload')), 'kitin yük klasörü projeye gitmez');
  const card = json(path.join(target, 'agent.config.json'));
  assert.equal(card.profile, 'lite');
  assert.equal(card.history.length, 1);
  assert.match(read(path.join(target, 'teams/project-delivery/TEAM.md')), /- \*\*review\*\* — /);
  assert.ok(!existsSync(path.join(target, '.agents/kit-alignment.json')), 'yeni projede hizalama kaydı yok');
}));

test('mevcut proje --align olmadan reddedilir', () => withTemp((tmp) => {
  const target = path.join(tmp, 'p');
  initProject(kit, { name: 'P', target, stack: 'generic', log: quiet });
  assert.throws(() => initProject(kit, { name: 'P', target, log: quiet }), (e) => e.exitCode === 2 && /--align/.test(e.message));
}));

test('--align: kit dosyası yenilenir, proje malı ve künye geçmişi korunur', () => withTemp((tmp) => {
  const target = path.join(tmp, 'p');
  initProject(kit, { name: 'P', target, stack: 'generic', log: quiet });
  const cardFile = path.join(target, 'agent.config.json');
  const first = json(cardFile);
  const agents = path.join(target, 'AGENTS.md');
  writeFileSync(agents, read(agents) + '\nProjeye özel satır.\n');
  const ownAgents = read(agents);
  const kitFile = path.join(target, 'scripts/verify.ps1');
  writeFileSync(kitFile, '# bozuldu\n');
  const wf = path.join(target, '.agents/project-workflow.json');
  writeFileSync(wf, JSON.stringify({ schema: 1, team: 'teams/project-delivery/TEAM.md', gates: [{ id: 'ozel' }] }));
  const ownWf = read(wf);

  const r = initProject(kit, { name: 'P', target, align: true, log: quiet });
  assert.equal(r.fail, 0);
  assert.equal(read(agents), ownAgents, 'AGENTS.md korunmalı');
  assert.equal(read(wf), ownWf, 'iş akışı profili korunmalı');
  assert.equal(read(kitFile), read(path.join(kit, 'scripts/verify.ps1')), 'kit dosyası yenilenmeli');
  const card = json(cardFile);
  assert.equal(card.initializedAt, first.initializedAt);
  assert.equal(card.history.length, 2);
}));

test('--align (brownfield, Git): işaretçi eklenir, hook yolu korunur, hizalama kaydı yazılır', () => withTemp((tmp) => {
  const target = path.join(tmp, 'eski');
  mkdirSync(target);
  writeFileSync(path.join(target, 'AGENTS.md'), '# Eski proje\n\nKendi kurallarımız.\n');
  writeFileSync(path.join(target, 'README.md'), 'okuyun\n');
  assert.equal(git(target, 'init', '-q', '-b', 'master').status, 0);
  git(target, 'config', 'core.hooksPath', 'ozel-hooks');
  git(target, 'add', '-A');
  assert.equal(git(target, 'commit', '-q', '-m', 'ilk').status, 0);

  initProject(kit, { name: 'Eski', target, align: true, log: quiet });
  const agents = read(path.join(target, 'AGENTS.md'));
  assert.ok(agents.startsWith('# Eski proje\n\nKendi kurallarımız.\n'), 'mevcut metin korunmalı');
  assert.match(agents, /\.agents\/workflows\/orchestration\.md/);
  assert.equal(read(path.join(target, 'README.md')), 'okuyun\n');
  assert.equal(git(target, 'config', '--get', 'core.hooksPath').stdout.trim(), 'ozel-hooks');

  const note = json(path.join(target, '.agents/kit-alignment.json'));
  assert.equal(note.schema, 1);
  const paths = note.files.map((f) => f.path);
  for (const p of ['AGENTS.md', 'scripts/kit.mjs', 'agent.config.json']) assert.ok(paths.includes(p), p);
  for (const f of note.files) assert.match(f.sha256, /^[0-9A-F]{64}$/);
  assert.equal(note.files.find((f) => f.path === 'AGENTS.md').reviewRequired, false);
}));

test('workflow-init: ekip ve profil yazılır, ikinci çalıştırmada korunur', () => withTemp((tmp) => {
  mkdirSync(path.join(tmp, 'installer'));
  const cli = (...a) => spawnSync(process.execPath, [path.join(kit, 'scripts/kit.mjs'), 'workflow-init', '--root', tmp, ...a], { encoding: 'utf8' });
  assert.equal(cli('--stack', 'rust').status, 0);
  const wf = json(path.join(tmp, '.agents/project-workflow.json'));
  assert.equal(wf.stack, 'rust');
  assert.ok(wf.gates.some((g) => g.id === 'release-acceptance'));
  writeFileSync(path.join(tmp, 'teams/project-delivery/TEAM.md'), 'elle\n');
  const again = cli();
  assert.equal(again.status, 0);
  assert.match(again.stdout, /korundu/);
  assert.equal(read(path.join(tmp, 'teams/project-delivery/TEAM.md')), 'elle\n');
  assert.equal(cli('--stack', 'cobol').status, 2);
}));
