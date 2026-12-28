// backup-setup.test.mjs — keel setup, keel export (--all & single project) ve keel import testleri.
import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KEEL_ROOT = path.resolve(__dirname, '..');
const KEEL_CLI = path.join(KEEL_ROOT, 'scripts', 'keel.mjs');

const tmpRoot = mkdtempSync(path.join(os.tmpdir(), 'keel-backup-setup-'));
const stateA = path.join(tmpRoot, 'pc-a-state');
const stateB = path.join(tmpRoot, 'pc-b-state');
after(() => { try { rmSync(tmpRoot, { recursive: true, force: true }); } catch {} });

function runKeel(args, { cwd = KEEL_ROOT, stateDir = stateA } = {}) {
  return spawnSync(process.execPath, [KEEL_CLI, ...args], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, KEEL_STATE_DIR: stateDir },
    windowsHide: true,
  });
}

describe('Keel Setup, Export and Import', () => {
  it('setup: saves parameterized settings and attach honors defaultMode', () => {
    const res = runKeel(['setup', '--default-mode', 'attached', '--lang', 'tr', '--strict-hooks', '--chat-hooks', '--json'], { stateDir: stateA });
    assert.equal(res.status, 0, res.stderr + res.stdout);
    const out = JSON.parse(res.stdout);
    assert.equal(out.settings.defaultMode, 'attached');
    assert.equal(out.settings.lang, 'tr');
    assert.equal(out.settings.strictHooks, true);
    assert.equal(out.settings.chatHooks, true);

    const off = runKeel(['setup', '--no-chat-hooks', '--json'], { stateDir: stateA });
    assert.equal(off.status, 0);
    assert.equal(JSON.parse(off.stdout).settings.chatHooks, false);

    const show = runKeel(['setup', '--show', '--json'], { stateDir: stateA });
    assert.equal(show.status, 0);
    assert.equal(JSON.parse(show.stdout).defaultMode, 'attached');

    // Q-105: Windows npm kurulumunda PowerShell betik izni durumu JSON'da raporlanır.
    const ps = JSON.parse(res.stdout).psPolicy;
    assert.ok('psPolicy' in JSON.parse(res.stdout));
    if (process.platform === 'win32') {
      assert.equal(typeof ps.shim, 'boolean');
      assert.equal(typeof ps.blocked, 'boolean');
      assert.ok(ps.policy === null || typeof ps.policy === 'string');
    } else assert.equal(ps, null);

    // attach --mode verilmezse settings.defaultMode ('attached') kullanılır
    const proj = path.join(tmpRoot, 'auto-attached');
    mkdirSync(proj, { recursive: true });
    const att = runKeel(['attach', proj, '--vcs', 'none', '--json'], { stateDir: stateA });
    assert.equal(att.status, 0, att.stderr + att.stdout);
    assert.equal(JSON.parse(att.stdout).mode, 'attached');
  });

  it('export & import (single project): migrates project state to a new PC path without data loss', () => {
    const oldProj = path.join(tmpRoot, 'pc-a-proj');
    const newProj = path.join(tmpRoot, 'pc-b-proj');
    mkdirSync(oldProj, { recursive: true });
    mkdirSync(newProj, { recursive: true });
    writeFileSync(path.join(oldProj, 'README.md'), '# Demo\n', 'utf8');
    writeFileSync(path.join(newProj, 'README.md'), '# Demo\n', 'utf8');

    const att = runKeel(['attach', oldProj, '--mode', 'thin', '--vcs', 'none', '--name', 'Demo App', '--json'], { stateDir: stateA });
    assert.equal(att.status, 0, att.stderr + att.stdout);

    const qAdd = runKeel(['queue', 'add', 'Yeni PCye taşınacak iş', '--p', 'P0'], { cwd: oldProj, stateDir: stateA });
    assert.equal(qAdd.status, 0, qAdd.stderr + qAdd.stdout);

    const backupDir = path.join(tmpRoot, 'single-backup');
    const exp = runKeel(['export', oldProj, '--out', backupDir, '--json'], { stateDir: stateA });
    assert.equal(exp.status, 0, exp.stderr + exp.stdout);
    assert.ok(existsSync(path.join(backupDir, 'keel-backup.json')));

    // PC B'de farklı klasör yoluna import et
    const imp = runKeel(['import', backupDir, '--project', newProj, '--json'], { stateDir: stateB });
    assert.equal(imp.status, 0, imp.stderr + imp.stdout);
    const impJson = JSON.parse(imp.stdout);
    assert.equal(impJson.restored[0].status, 'linked');

    // PC B'de queue.md eksiksiz okunabilmeli
    const qList = runKeel(['queue', 'list'], { cwd: newProj, stateDir: stateB });
    assert.equal(qList.status, 0, qList.stderr + qList.stdout);
    assert.match(qList.stdout, /Yeni PCye taşınacak iş/);
  });

  it('export --all & setup --from-backup: restores full machine backup on a fresh PC', () => {
    const allBackup = path.join(tmpRoot, 'full-backup');
    const exp = runKeel(['export', '--all', '--out', allBackup, '--json'], { stateDir: stateA });
    assert.equal(exp.status, 0, exp.stderr + exp.stdout);
    const expJson = JSON.parse(exp.stdout);
    assert.ok(expJson.workspaces >= 2);

    const freshState = path.join(tmpRoot, 'pc-c-state');
    const setupRes = runKeel(['setup', '--from-backup', allBackup, '--non-interactive', '--json'], { stateDir: freshState });
    assert.equal(setupRes.status, 0, setupRes.stderr + setupRes.stdout);
    const setupJson = JSON.parse(setupRes.stdout);
    assert.ok(setupJson.imported.restored.length >= 2);

    const wsRes = runKeel(['workspaces', '--json'], { stateDir: freshState });
    assert.equal(wsRes.status, 0);
    assert.ok(JSON.parse(wsRes.stdout).length >= 2);
  });
});
