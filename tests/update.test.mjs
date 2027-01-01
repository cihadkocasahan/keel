// update.test.mjs — keel update planlama ve CLI testleri (ağ çağrısı mock'lu).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterUpdateLines, installedVersionOf, pickLatestTag, resolveUpdatePlan, runUpdateCli } from '../scripts/lib/update.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KEEL_ROOT = path.resolve(__dirname, '..');

describe('keel update', () => {
  it('picks the highest SemVer tag and ignores peeled/non-version refs', () => {
    const sample = [
      'aaa\trefs/tags/v0.56.0',
      'bbb\trefs/tags/v0.58.0',
      'ccc\trefs/tags/v0.58.0^{}',
      'ddd\trefs/tags/v0.57.1',
      'eee\trefs/tags/notes-only',
    ].join('\n');
    assert.equal(pickLatestTag(sample), 'v0.58.0');
    assert.equal(pickLatestTag(''), '');
  });

  it('builds GitHub latest-tag, explicit --tag, --branch, and --local plans', () => {
    const latest = resolveUpdatePlan({
      exec: () => ({ status: 0, stdout: 'aaa\trefs/tags/v0.57.0\nbbb\trefs/tags/v0.58.0\n' }),
    });
    assert.equal(latest.mode, 'github');
    assert.equal(latest.ref, 'v0.58.0');
    assert.equal(latest.source, 'git+https://github.com/cihadkocasahan/keel.git#v0.58.0');

    const byTag = resolveUpdatePlan({ tag: 'v0.58.0' });
    assert.equal(byTag.source, 'git+https://github.com/cihadkocasahan/keel.git#v0.58.0');

    const byBranch = resolveUpdatePlan({ branch: 'develop' });
    assert.equal(byBranch.source, 'git+https://github.com/cihadkocasahan/keel.git#develop');

    const local = resolveUpdatePlan({ local: KEEL_ROOT });
    assert.equal(local.mode, 'local');
    assert.deepEqual(local.args, ['run', 'release:local']);
  });

  it('reads the installed package version and names the projects linked by an older Keel', (t) => {
    const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-update-'));
    t.after(() => rmSync(tmp, { recursive: true, force: true }));
    const pkg = path.join(tmp, 'keel-kit', '.agents');
    mkdirSync(pkg, { recursive: true }); writeFileSync(path.join(pkg, 'VERSION'), '9.1.0\n');
    assert.equal(installedVersionOf({ exec: () => ({ status: 0, stdout: `${tmp}\n` }) }), '9.1.0');
    assert.equal(installedVersionOf({ exec: () => ({ status: 1, stdout: '' }) }), '');

    const env = { ...process.env, KEEL_STATE_DIR: path.join(tmp, 'state') };
    const ws = (name, keelVersion, projectRoot = tmp) => ({ id: name, name, projectRoot, mode: 'attached', keelVersion });
    mkdirSync(env.KEEL_STATE_DIR);
    writeFileSync(path.join(env.KEEL_STATE_DIR, 'registry.json'), JSON.stringify({ schema: 1, workspaces: { old: ws('old', '9.0.0'), now: ws('now', '9.1.0'), gone: ws('gone', '1.0.0', path.join(tmp, 'yok')) } }));
    const lines = afterUpdateLines('9.1.0', env);
    assert.match(lines[0], /^1 proje .*: old$/); assert.match(lines[1], /keel upgrade --all --dry-run/);
    assert.match(afterUpdateLines('9.0.0', env)[0], /ek işlem gerekmez/);
    assert.match(afterUpdateLines('master', env)[0], /ek işlem gerekmez/);
  });

  it('retries a failed global install once before giving up (Q-131)', () => {
    const installs = [];
    const exec = (cmd, args) => {
      if (typeof args === 'object' && args?.shell) return { status: 0, stdout: os.tmpdir() + '\n' }; // npm root -g
      installs.push(args);
      return { status: installs.length === 1 ? 1 : 0, stderr: installs.length === 1 ? 'baglanti hatasi' : '' };
    };
    const logs = [];
    const origLog = console.log, origErr = console.error;
    console.log = (...a) => logs.push(a.join(' ')); console.error = (...a) => logs.push(a.join(' '));
    try {
      assert.equal(runUpdateCli({ tag: 'v9.9.9', exec, json: true }), 0);
      assert.equal(installs.length, 2, 'ilk hata sonrasi bir kez daha denemeli');
      assert.deepEqual(installs[0], ['install', '-g', 'git+https://github.com/cihadkocasahan/keel.git#v9.9.9']);
    } finally { console.log = origLog; console.error = origErr; }

    installs.length = 0;
    const alwaysFail = (cmd, args) => (typeof args === 'object' && args?.shell ? { status: 0, stdout: os.tmpdir() } : (installs.push(args), { status: 1, stderr: 'x' }));
    console.log = () => {}; console.error = () => {};
    try {
      assert.equal(runUpdateCli({ tag: 'v9.9.9', exec: alwaysFail, json: true }), 1);
      assert.equal(installs.length, 2, 'iki denemeden sonra durmalı');
    } finally { console.log = origLog; console.error = origErr; }
  });
});
