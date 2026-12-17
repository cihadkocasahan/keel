// open-align.test.mjs — oturum açılışında kit hizası: kit bulunursa yükseltme planı kuru çalışır; kit bilinmiyorsa
// ajan kullanıcıya sorar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatAlignment, kitAlignment } from '../scripts/lib/open.mjs';

const kit = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function withLite(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'kit-align-'));
  const root = path.join(tmp, 'p');
  try {
    const r = spawnSync(process.execPath, [path.join(kit, 'scripts/kit.mjs'), 'init', 'Hiza', '--path', root, '--non-interactive'], { cwd: kit, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    return await fn(root, tmp);
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

test('kit bulunursa hizalı / bekleyen değişiklik; open çıktısında Kit hizası satırı', () => withLite(async (root) => {
  const env = { ...process.env, AGENT_KIT_DIR: '', KEEL_KIT_DIR: '' };
  assert.equal((await kitAlignment(root, { env })).state, 'aligned');
  appendFileSync(path.join(root, '.agents/bin/lib/team.mjs'), '// elle\n');
  const a = await kitAlignment(root, { env });
  assert.equal(a.state, 'behind');
  assert.ok(a.changes >= 1 && a.manual >= 1);
  assert.match(formatAlignment(a, '.agents/bin'), /^Kit hizası: \d+ değişiklik, \d+ manual bekliyor/);
  const out = spawnSync(process.execPath, [path.join(root, '.agents/bin/kit.mjs'), 'open'], { cwd: root, encoding: 'utf8', env });
  assert.match(out.stdout, /\nKit hizası: \d+ değişiklik/);
}));

test('kit klasörü bilinmiyorsa ajan kullanıcıya sorar', () => withLite(async (root, tmp) => {
  const card = path.join(root, 'agent.config.json');
  writeFileSync(card, JSON.stringify({ ...JSON.parse(readFileSync(card, 'utf8')), sourceKit: '' }, null, 2));
  const env = { ...process.env, AGENT_KIT_DIR: '', KEEL_KIT_DIR: '', HOME: tmp, USERPROFILE: tmp, APPDATA: path.join(tmp, 'AppData'), XDG_CONFIG_HOME: path.join(tmp, '.config'), KEEL_KIT_CONFIG: '', AGENT_KIT_CONFIG: '' };
  const a = await kitAlignment(root, { env });
  assert.equal(a.state, 'unknown');
  assert.match(formatAlignment(a, '.agents/bin'), /kullanıcıya kit klasörünü sor; KEEL_KIT_DIR=<kit>/);
  assert.equal((await kitAlignment(root, { env: { ...env, AGENT_KIT_DIR: kit } })).state, 'aligned');
}));

test('kit kökünde hizalama ölçülmez', async () => {
  assert.equal(await kitAlignment(kit), null);
});
