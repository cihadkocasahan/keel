// hooks.test.mjs — Keel’in kurduğu git hook'u çalıştırılabilir: dosya izni (Linux/macOS) ve git dizinindeki kip
// (Windows'ta core.fileMode=false iken `git add` 100644 yazar). Kurulum, yükseltme ve Keel’in kendi deposu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { planUpgrade, upgradeProject } from '../scripts/lib/upgrade.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const git = (cwd, args) => spawnSync('git', args, { cwd, encoding: 'utf8' });
const indexMode = (root) => git(root, ['ls-files', '-s', '--', '.githooks/pre-commit']).stdout.split(' ')[0];
const execBit = (root) => (statSync(path.join(root, '.githooks/pre-commit')).mode & 0o111) === 0o111;
const unix = process.platform !== 'win32';

async function withLite(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-hooks-'));
  const root = path.join(tmp, 'p');
  try {
    const r = spawnSync(process.execPath, [path.join(keel, 'scripts/keel.mjs'), 'init', 'Hook Proje', '--path', root, '--git', '--non-interactive'], { cwd: keel, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    return await fn(root);
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

process.env.KEEL_DELEGATED ??= '1'; // testler motor kökünü doğrudan çalıştırır (eski kit.mjs shim'i)
test('Keel’in kendi deposunda pre-commit çalıştırılabilir kaydedilmiş', () => {
  const mode = indexMode(keel);
  if (mode) assert.equal(mode, '100755');
});

test('lite init --git hook\'u çalıştırılabilir kurar ve öyle commit eder', () => withLite((root) => {
  assert.equal(indexMode(root), '100755');
  assert.equal(git(root, ['ls-tree', 'HEAD', '.githooks/pre-commit']).stdout.split(' ')[0], '100755');
  if (unix) assert.ok(execBit(root));
}));

test('yükseltme izni kaybolmuş hook\'u yeniden çalıştırılabilir yapar', () => withLite(async (root) => {
  if (unix) chmodSync(path.join(root, '.githooks/pre-commit'), 0o644);
  git(root, ['update-index', '--chmod=-x', '--', '.githooks/pre-commit']);
  assert.equal(indexMode(root), '100644');
  await upgradeProject(keel, root, { git: false });
  assert.equal(indexMode(root), '100755');
  if (unix) assert.ok(execBit(root));
}));

test('yükseltme eksik .gitignore satırlarını (yerel bellek) ekler, planda gösterir; ikinci kez bir şey yapmaz', () => withLite(async (root) => {
  const gi = path.join(root, '.gitignore');
  writeFileSync(gi, readFileSync(gi, 'utf8').split(/\r?\n/).filter((l) => !l.includes('.agentwork') && !l.includes('.zwork')).join('\n'));
  const plan = await planUpgrade(keel, root, { git: false });
  assert.ok(plan.reconcile.some((c) => c.path === '.gitignore' && c.reason.includes('/.agentwork/')));
  await upgradeProject(keel, root, { git: false });
  assert.ok(readFileSync(gi, 'utf8').includes('/.agentwork/'));
  assert.deepEqual((await planUpgrade(keel, root, { git: false })).reconcile, []);
}));
