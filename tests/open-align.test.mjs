// open-align.test.mjs — oturum açılışında keel hizası: keel bulunursa yükseltme planı kuru çalışır; keel bilinmiyorsa
// ajan kullanıcıya sorar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatAlignment, keelAlignment } from '../scripts/lib/open.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function withLite(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-align-'));
  const root = path.join(tmp, 'p');
  try {
    const r = spawnSync(process.execPath, [path.join(keel, 'scripts/keel.mjs'), 'init', 'Hiza', '--path', root, '--non-interactive'], { cwd: keel, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    return await fn(root, tmp);
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

process.env.KEEL_DELEGATED ??= '1'; // testler motor kökünü doğrudan çalıştırır (eski kit.mjs shim'i)
test('keel bulunursa hizalı / bekleyen değişiklik; open çıktısında Keel hizası satırı', () => withLite(async (root) => {
  const env = { ...process.env, AGENT_KIT_DIR: '', KEEL_HOME: '', KEEL_KIT_DIR: '' };
  assert.equal((await keelAlignment(root, { env })).state, 'aligned');
  appendFileSync(path.join(root, '.agents/bin/lib/team.mjs'), '// elle\n');
  const a = await keelAlignment(root, { env });
  assert.equal(a.state, 'behind');
  assert.ok(a.changes >= 1 && a.manual >= 1);
  assert.match(formatAlignment(a, '.agents/bin'), /^Keel hizası: \d+ değişiklik, \d+ manual bekliyor/);
  const out = spawnSync(process.execPath, [path.join(root, '.agents/bin/keel.mjs'), 'open'], { cwd: root, encoding: 'utf8', env });
  assert.match(out.stdout, /\nKeel hizası: \d+ değişiklik/);
}));

test('keel klasörü bilinmiyorsa ajan kullanıcıya sorar', () => withLite(async (root, tmp) => {
  const card = path.join(root, 'agent.config.json');
  writeFileSync(card, JSON.stringify({ ...JSON.parse(readFileSync(card, 'utf8')), sourceKeel: '' }, null, 2));
  const env = { ...process.env, AGENT_KIT_DIR: '', KEEL_HOME: '', KEEL_KIT_DIR: '', HOME: tmp, USERPROFILE: tmp, APPDATA: path.join(tmp, 'AppData'), XDG_CONFIG_HOME: path.join(tmp, '.config'), KEEL_CONFIG: '', AGENT_KIT_CONFIG: '' };
  const a = await keelAlignment(root, { env });
  assert.equal(a.state, 'unknown');
  assert.match(formatAlignment(a, '.agents/bin'), /kullanıcıya keel klasörünü sor; KEEL_HOME=<keel>/);
  assert.equal((await keelAlignment(root, { env: { ...env, KEEL_HOME: keel } })).state, 'aligned');
}));

test('keel kökünde hizalama ölçülmez', async () => {
  assert.equal(await keelAlignment(keel), null);
});
