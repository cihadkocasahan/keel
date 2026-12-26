// push-gate-repo.mjs — push kapısı testlerinin ortak deposu: lite proje, yerel çıplak uzak depo.
import './isolate.mjs';
import { after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initProject } from '../scripts/lib/init.mjs';

export const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const KEY = ['gh', 'p_', 'aB3dE5gH7jK9mN1pQ3sT5vX7zA9cE1gH3jK5'].join('');
export const run = (cwd, ...a) => spawnSync('git', ['-C', cwd, ...a], { encoding: 'utf8' });
export const git = (cwd, ...a) => { const r = run(cwd, ...a); assert.equal(r.status, 0, `git ${a.join(' ')}\n${r.stdout}${r.stderr}`); return r.stdout.trim(); };
export const put = (root, f, t) => { mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); writeFileSync(path.join(root, f), t); };
// Hook'suz commit: --no-verify ile atılmış ya da başka bilgisayardan gelmiş commit'in karşılığı.
export const raw = (root, f, t, msg = 'chore: x') => { put(root, f, t); git(root, 'add', '--', f); git(root, 'commit', '-q', '--no-verify', '-m', msg); };

// Kurulum yavaştır: bir kez yapılır, her test kendi kopyasında çalışır.
const base = mkdtempSync(path.join(os.tmpdir(), 'keel-gonderim-'));
after(() => rmSync(base, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
{
  const root = path.join(base, 'taban/p');
  initProject(keel, { name: 'Gonderim', target: root, stack: 'generic', log: () => {} });
  git(base, 'init', '-q', '--bare', '-b', 'master', 'taban/uzak.git');
  git(root, 'init', '-q', '-b', 'master');
  for (const [k, v] of [['user.name', 'Deneme Kisi'], ['user.email', 'kisi@ornek.com'], ['core.autocrlf', 'false']]) git(root, 'config', k, v);
  git(root, 'add', '-A'); git(root, 'commit', '-q', '-m', 'init');
  git(root, 'switch', '-q', '-c', 'develop');
  git(root, 'remote', 'add', 'origin', '../uzak.git');
  git(root, 'push', '-q', 'origin', 'master', 'develop');
  git(root, 'config', 'core.hooksPath', '.githooks');
}
let no = 0;
export function withRemote(fn) {
  const tmp = path.join(base, `t${++no}`);
  cpSync(path.join(base, 'taban'), tmp, { recursive: true });
  return fn({ tmp, root: path.join(tmp, 'p') });
}
export const blocked = (r, re, why) => { assert.notEqual(r.status, 0, why); assert.match(r.stderr + r.stdout, re, why); };

export const keelRun = (root, ...a) => spawnSync(process.execPath, [path.join(root, '.agents/bin/keel.mjs'), ...a], { cwd: root, encoding: 'utf8', env: { ...process.env, KEEL_SOHBET: '0', KEEL_HOME: keel } });
