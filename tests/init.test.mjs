// init.test.mjs — lite kurulum ve hizalama (ADR 0016 dilim 2b). Lite kurulumun tek uygulaması
// scripts/lib/init.mjs; bu testler gerçek keel kökünden geçici klasörlere kurar.
import './isolate.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initProject } from '../scripts/lib/init.mjs';
import { liteBytes, loadPayload, pathRewrites, sha256 } from '../scripts/lib/manifest.mjs';
import { KEEL_BEGIN, KEEL_END, findBlock, replaceBlock } from '../scripts/lib/block.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const quiet = () => {};
const read = (f) => readFileSync(f, 'utf8');
const json = (f) => JSON.parse(read(f));
const git = (cwd, ...args) => spawnSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@local', ...args], { encoding: 'utf8' });

function withTemp(fn) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'keel-init-'));
  try { return fn(dir); } finally { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

process.env.KEEL_DELEGATED ??= '1'; // testler motor kökünü doğrudan çalıştırır (eski kit.mjs shim'i)
test('yeni lite proje: keel dosyaları, künye, kilit, ekip ve denetim', () => withTemp((tmp) => {
  const target = path.join(tmp, 'yeni');
  const r = initProject(keel, { name: 'Yeni Proje', target, stack: 'generic', log: quiet });
  assert.equal(r.fail, 0);
  for (const rel of ['AGENTS.md', 'CONTEXT.md', 'INDEX.md', '.agents/bin/keel.mjs', '.agents/bin/lib/verify.mjs', '.agents/keel.lock.json',
    '.agents/project-workflow.json', 'teams/project-delivery/TEAM.md', '.agents/rules/audit.rules']) {
    assert.ok(existsSync(path.join(target, rel)), rel);
  }
  assert.ok(!existsSync(path.join(target, 'payload')), 'Keel’in yük klasörü projeye gitmez');
  assert.ok(!existsSync(path.join(target, 'scripts')), 'keel betikleri scripts/ altına yazılmaz');
  const agentsText = read(path.join(target, 'AGENTS.md'));
  assert.ok(findBlock(agentsText), 'AGENTS.md yönetilen blok taşır');
  assert.doesNotMatch(agentsText, /\bscripts[\\/](keel\.mjs|verify\.ps1)/, 'proje metni keel yolunu göstermez');
  const card = json(path.join(target, 'agent.config.json'));
  assert.equal(card.profile, 'lite');
  assert.equal(card.history.length, 1);
  assert.match(read(path.join(target, 'teams/project-delivery/TEAM.md')), /- \*\*review\*\* — /);
  assert.ok(!existsSync(path.join(target, '.agents/keel-alignment.json')), 'yeni projede hizalama kaydı yok');
}));

test('projenin keel.mjs\'i kökünü .agents/bin konumundan bulur', () => withTemp((tmp) => {
  const target = path.join(tmp, 'p');
  initProject(keel, { name: 'P', target, stack: 'generic', log: quiet });
  const r = spawnSync(process.execPath, [path.join(target, '.agents/bin/keel.mjs'), 'verify'], { cwd: tmp, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, new RegExp('verify: ' + target.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')));
}));

test('mevcut proje --align olmadan reddedilir', () => withTemp((tmp) => {
  const target = path.join(tmp, 'p');
  initProject(keel, { name: 'P', target, stack: 'generic', log: quiet });
  assert.throws(() => initProject(keel, { name: 'P', target, log: quiet }), (e) => e.exitCode === 2 && /--align/.test(e.message));
}));

test('--align: keel dosyası yenilenir, proje malı ve künye geçmişi korunur', () => withTemp((tmp) => {
  const target = path.join(tmp, 'p');
  initProject(keel, { name: 'P', target, stack: 'generic', log: quiet });
  const cardFile = path.join(target, 'agent.config.json');
  const first = json(cardFile);
  const agents = path.join(target, 'AGENTS.md');
  writeFileSync(agents, read(agents) + '\nProjeye özel satır.\n');
  const ownAgents = read(agents);
  const keelFile = path.join(target, '.agents/bin/verify.ps1');
  writeFileSync(keelFile, '# bozuldu\n');
  const wf = path.join(target, '.agents/project-workflow.json');
  writeFileSync(wf, JSON.stringify({ schema: 1, team: 'teams/project-delivery/TEAM.md', gates: [{ id: 'ozel' }] }));
  const ownWf = read(wf);

  const r = initProject(keel, { name: 'P', target, align: true, log: quiet });
  assert.equal(r.fail, 0);
  assert.equal(read(agents), ownAgents, 'AGENTS.md korunmalı');
  assert.equal(read(wf), ownWf, 'iş akışı profili korunmalı');
  assert.equal(read(keelFile), liteBytes(path.join(keel, 'scripts/verify.ps1'), pathRewrites(loadPayload(keel))).toString('utf8'), 'keel dosyası yenilenmeli');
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

  initProject(keel, { name: 'Eski', target, align: true, log: quiet });
  const agents = read(path.join(target, 'AGENTS.md'));
  assert.ok(agents.startsWith('# Eski proje\n\nKendi kurallarımız.\n'), 'mevcut metin korunmalı');
  assert.match(agents, /\.agents\/workflows\/orchestration\.md/);
  assert.equal(read(path.join(target, 'README.md')), 'okuyun\n');
  assert.equal(git(target, 'config', '--get', 'core.hooksPath').stdout.trim(), 'ozel-hooks');

  const note = json(path.join(target, '.agents/keel-alignment.json'));
  assert.equal(note.schema, 1);
  const paths = note.files.map((f) => f.path);
  for (const p of ['AGENTS.md', '.agents/bin/keel.mjs', 'agent.config.json']) assert.ok(paths.includes(p), p);
  for (const f of note.files) assert.match(f.sha256, /^[0-9A-F]{64}$/);
  assert.equal(note.files.find((f) => f.path === 'AGENTS.md').reviewRequired, false);
}));

test('alt klasör deposu: hook yolu üst depoya yazılmaz, uyarı verilir (Q-050)', () => withTemp((tmp) => {
  const parent = path.join(tmp, 'buyuk-depo');
  mkdirSync(parent);
  assert.equal(git(parent, 'init', '-q', '-b', 'master').status, 0);
  const target = path.join(parent, 'proje');
  const lines = [];
  const r = initProject(keel, { name: 'Alt', target, stack: 'generic', log: (s) => lines.push(s) });
  assert.equal(r.fail, 0);
  assert.equal(git(parent, 'config', '--get', 'core.hooksPath').status, 1, 'üst depo hooksPath yazılmamalı');
  assert.ok(!existsSync(path.join(target, '.git')), 'kendi deposu açılmamalı');
  assert.ok(lines.some((l) => /hook'ları bağlanamadı/.test(l)), lines.join('\n'));
}));

test('alt klasörde --git: kendi deposu açılır, hook yolu ona yazılır', () => withTemp((tmp) => {
  const parent = path.join(tmp, 'buyuk-depo');
  mkdirSync(parent);
  assert.equal(git(parent, 'init', '-q', '-b', 'master').status, 0);
  const target = path.join(parent, 'proje');
  initProject(keel, { name: 'Alt', target, stack: 'generic', initGit: true, log: quiet });
  assert.equal(git(target, 'config', '--get', 'core.hooksPath').stdout.trim(), '.githooks');
  assert.equal(git(parent, 'config', '--get', 'core.hooksPath').status, 1, 'üst depo hooksPath yazılmamalı');
}));

test('workflow-init: ekip ve profil yazılır, ikinci çalıştırmada korunur', () => withTemp((tmp) => {
  mkdirSync(path.join(tmp, 'installer'));
  const cli = (...a) => spawnSync(process.execPath, [path.join(keel, 'scripts/keel.mjs'), 'workflow-init', '--root', tmp, ...a], { encoding: 'utf8' });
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

test('--align eski düzen: değişmemiş scripts/ kopyaları kalkar, elle değişen korunur, yollar çevrilir', () => withTemp((tmp) => {
  const target = path.join(tmp, 'eski');
  initProject(keel, { name: 'Eski', target, stack: 'generic', log: quiet });
  const put = (rel, text) => { mkdirSync(path.dirname(path.join(target, rel)), { recursive: true }); writeFileSync(path.join(target, rel), text); };
  put('scripts/verify.ps1', read(path.join(keel, 'scripts/verify.ps1')));
  put('scripts/lib/util.mjs', read(path.join(keel, 'scripts/lib/util.mjs')));
  put('scripts/session.ps1', read(path.join(keel, 'scripts/session.ps1')) + '# elle\n');
  const agentsFile = path.join(target, 'AGENTS.md');
  writeFileSync(agentsFile, read(agentsFile) + '\nİlk komut: `node scripts/keel.mjs open`\n');
  put('.agents/adapters/README.md', 'Bağlam: `scripts/sync-context.ps1` ve `.\\scripts\\verify.ps1`\n');

  const lines = [];
  const r = initProject(keel, { name: 'Eski', target, align: true, log: (s) => lines.push(s) });
  assert.equal(r.fail, 0);
  assert.ok(!existsSync(path.join(target, 'scripts/verify.ps1')), 'değişmemiş kopya kalkar');
  assert.ok(!existsSync(path.join(target, 'scripts/lib')), 'boş scripts/lib kalkar');
  assert.ok(existsSync(path.join(target, 'scripts/session.ps1')), 'elle değişen korunur');
  assert.ok(lines.some((l) => /^\[manual\] scripts\/session\.ps1 elle değiştirilmiş/.test(l)), lines.join('\n'));
  assert.match(read(agentsFile), /`node \.agents\/bin\/keel\.mjs open`/);
  assert.equal(read(path.join(target, '.agents/adapters/README.md')), 'Bağlam: `.agents/bin/sync-context.ps1` ve `.\\.agents\\bin\\verify.ps1`\n');
}));

test('yönetilen blok: --align bloğu yeniler, dışını korur; blok yoksa dokunmaz ve [manual] yazar', () => withTemp((tmp) => {
  const target = path.join(tmp, 'p');
  initProject(keel, { name: 'P', target, stack: 'generic', log: quiet });
  const agentsFile = path.join(target, 'AGENTS.md');
  const fresh = read(agentsFile);
  const b = findBlock(fresh);
  const tampered = fresh.slice(0, b.begin) + `${KEEL_BEGIN}\nelle bozuldu\n${KEEL_END}` + fresh.slice(b.end) + '\nProje satırı.\n';
  writeFileSync(agentsFile, tampered);
  initProject(keel, { name: 'P', target, align: true, log: quiet });
  assert.equal(read(agentsFile), fresh + '\nProje satırı.\n');

  writeFileSync(agentsFile, '# Elle yazılmış\n');
  const lines = [];
  initProject(keel, { name: 'P', target, align: true, log: (s) => lines.push(s) });
  const own = read(agentsFile);
  assert.ok(own.startsWith('# Elle yazılmış\n') && !own.includes(KEEL_BEGIN), 'blok kendiliğinden eklenmez (adopt işi)');
  assert.ok(lines.some((l) => /^\[manual\] AGENTS\.md yönetilen blok/.test(l)));
  assert.equal(replaceBlock('blok yok', 'x'), null);
  assert.throws(() => findBlock(`${KEEL_BEGIN}\nkapanmadı\n`));
}));
