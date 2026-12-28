// branch.test.mjs — dal stratejisi (ADR 0017): künye alanı, kurulum, verify R34, open notu, lite göçü.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chooseStrategy, checkBranches, normalizeStrategy, readStrategy } from '../scripts/lib/branch.mjs';
import { addMissingRules } from '../migrations/0.35.0.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const keelCli = path.join(keel, 'scripts/keel.mjs');
const node = (cli, args, cwd) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', cwd });
const git = (cwd, args) => spawnSync('git', args, { cwd, encoding: 'utf8' });
const branches = (root) => git(root, ['branch', '--format=%(refname:short)']).stdout.split('\n').filter(Boolean).sort();
const current = (root) => git(root, ['branch', '--show-current']).stdout.trim();

async function withTmp(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-branch-'));
  try { return await fn(tmp); } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
const initLite = (root, extra = []) => {
  const r = node(keelCli, ['init', 'Dal Proje', '--path', root, '--git', '--non-interactive', ...extra], keel);
  assert.equal(r.status, 0, r.stdout + r.stderr);
};
const card = (root) => JSON.parse(readFileSync(path.join(root, 'agent.config.json'), 'utf8'));

process.env.KEEL_DELEGATED ??= '1'; // testler motor kökünü doğrudan çalıştırır (eski kit.mjs shim'i)
test('strateji adları ve takma adlar; seçim sırası açık > cevap > önceki > varsayılan', () => withTmp((tmp) => {
  assert.equal(normalizeStrategy('R8'), 'develop-master');
  assert.equal(normalizeStrategy('trunk-based'), 'trunk');
  assert.equal(normalizeStrategy('Git-Flow'), 'gitflow');
  assert.equal(normalizeStrategy('yok'), null);
  const ans = path.join(tmp, 'a.json');
  writeFileSync(ans, JSON.stringify({ BRANCH_STRATEGY: 'gitflow' }));
  assert.equal(chooseStrategy({ explicit: 'trunk', answersFile: ans, previous: 'develop-master' }), 'trunk');
  assert.equal(chooseStrategy({ answersFile: ans, previous: 'trunk' }), 'gitflow');
  assert.equal(chooseStrategy({ previous: 'trunk' }), 'trunk');
  assert.equal(chooseStrategy({}), 'develop-master');
  assert.throws(() => chooseStrategy({ explicit: 'yanlis' }), /branch-strategy/);
}));

test('init varsayılanı master + develop kurar, künyeye ve kilide yazar', () => withTmp((tmp) => {
  const root = path.join(tmp, 'p');
  initLite(root);
  assert.equal(card(root).branchStrategy, 'develop-master');
  assert.equal(JSON.parse(readFileSync(path.join(root, '.agents/keel.lock.json'), 'utf8')).answers.branchStrategy, 'develop-master');
  assert.deepEqual(branches(root), ['develop', 'master']);
  assert.equal(current(root), 'develop');
  assert.deepEqual(checkBranches(root), []);
}));

test('trunk tek dal kurar; develop açılınca verify R34 uyarır', () => withTmp((tmp) => {
  const root = path.join(tmp, 'p');
  initLite(root, ['--branch-strategy', 'trunk']);
  assert.deepEqual(branches(root), ['master']);
  assert.equal(current(root), 'master');
  let r = node(path.join(root, '.agents/bin/keel.mjs'), ['verify', '--strict'], root);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  git(root, ['branch', 'develop']);
  r = node(path.join(root, '.agents/bin/keel.mjs'), ['verify'], root);
  assert.match(r.stdout, /R34 .*trunk stratejisinde 'develop'/);
}));

test('gitflow master + develop kurar; geçersiz değer FAIL, eksik dal yalnız open notu', () => withTmp((tmp) => {
  const root = path.join(tmp, 'p');
  initLite(root, ['--branch-strategy', 'gitflow']);
  assert.deepEqual(branches(root), ['develop', 'master']);
  git(root, ['checkout', '-q', 'master']);
  git(root, ['branch', '-D', 'develop']);
  let r = node(path.join(root, '.agents/bin/keel.mjs'), ['verify', '--strict'], root);
  assert.equal(r.status, 0, 'eksik dal sıkı denetimi durdurmaz\n' + r.stdout);
  r = node(path.join(root, '.agents/bin/keel.mjs'), ['open'], root);
  assert.match(r.stdout, /Dal stratejisi: gitflow — gitflow stratejisi 'develop' dalını ister/);

  const c = card(root);
  c.branchStrategy = 'yanlis';
  writeFileSync(path.join(root, 'agent.config.json'), JSON.stringify(c, null, 2));
  assert.equal(readStrategy(root).invalid, 'yanlis');
  r = node(path.join(root, '.agents/bin/keel.mjs'), ['verify'], root);
  assert.notEqual(r.status, 0);
  assert.match(r.stdout, /\[FAIL\] R34 .*geçersiz: 'yanlis'/);
}));

test('align --normalize-branches stratejiyi izler: trunk develop açmaz', () => withTmp((tmp) => {
  const root = path.join(tmp, 'p');
  initLite(root, ['--branch-strategy', 'trunk']);
  const r = node(keelCli, ['align', root, '--apply', '--normalize-branches'], keel);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /Dal stratejisi: trunk/);
  assert.deepEqual(branches(root), ['master']);
  assert.equal(card(root).branchStrategy, 'trunk', 'hizalama seçimi korur');
}));

test('0.35.0 göçü lite audit.rules dosyasına eksik kuralları ekler, olanı yinelemez', () => withTmp((tmp) => {
  const root = path.join(tmp, 'p');
  initLite(root);
  const file = path.join(root, '.agents/rules/audit.rules');
  const full = readFileSync(file, 'utf8');
  writeFileSync(file, full.split(/\r?\n/).filter((l) => !l.startsWith('R34\t')).join('\n') + '\n');
  assert.deepEqual(addMissingRules(keel, root, { dryRun: true }), ['.agents/rules/audit.rules']);
  assert.doesNotMatch(readFileSync(file, 'utf8'), /^R34\t/m, 'dry-run yazmaz');
  addMissingRules(keel, root);
  assert.equal((readFileSync(file, 'utf8').match(/^R34\t/gm) ?? []).length, 1);
  assert.deepEqual(addMissingRules(keel, root), []);
}));
