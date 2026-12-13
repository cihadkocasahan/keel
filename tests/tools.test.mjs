// tools.test.mjs — ajan araçlarının tanımları (ADR 0018): skill köprüleri ve oturum açılış hook'u; kurulum ve
// yükseltme kurar, var olan ayarı korur, agentTools seçimini izler.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureSessionHook, toolSurfaces } from '../scripts/lib/tools.mjs';
import { planUpgrade, upgradeProject } from '../scripts/lib/upgrade.mjs';

const kit = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const json = (p) => JSON.parse(readFileSync(p, 'utf8'));
const hookCmds = (file) => json(file).hooks.SessionStart.flatMap((g) => g.hooks.map((h) => h.command));

async function withTmp(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'kit-tools-'));
  try { return await fn(tmp); } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
function initLite(root) {
  const r = spawnSync(process.execPath, [path.join(kit, 'scripts/kit.mjs'), 'init', 'Arac', '--path', root, '--non-interactive'], { cwd: kit, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
}

test('lite kurulum skill köprülerini ve Claude Code / Codex oturum hook\'unu kurar, köprüler git dışı', () => withTmp((tmp) => {
  const root = path.join(tmp, 'p');
  initLite(root);
  for (const b of ['.claude/skills', '.agents/skills', '.kiro/skills']) {
    assert.ok(lstatSync(path.join(root, b)).isSymbolicLink(), b);
    assert.equal(realpathSync(path.join(root, b)), realpathSync(path.join(root, 'skills')));
  }
  assert.deepEqual(hookCmds(path.join(root, '.claude/settings.json')), ['node .agents/bin/kit.mjs open --hook']);
  assert.deepEqual(hookCmds(path.join(root, '.codex/hooks.json')), ['node .agents/bin/kit.mjs open --hook']);
  const gi = readFileSync(path.join(root, '.gitignore'), 'utf8');
  for (const b of ['/.claude/skills', '/.agents/skills', '/.kiro/skills']) assert.ok(gi.includes(b), b);
  const hook = spawnSync(process.execPath, [path.join(root, '.agents/bin/kit.mjs'), 'open', '--hook'], { cwd: root, encoding: 'utf8' });
  assert.equal(hook.status, 0);
  assert.match(hook.stdout, /Kit hizası: hizalı/);
}));

test('var olan ayar korunur; yönetilen komut güncellenir; bozuk JSON elle bırakılır', () => withTmp((root) => {
  mkdirSync(path.join(root, '.claude'));
  const file = path.join(root, '.claude/settings.json');
  writeFileSync(file, JSON.stringify({ permissions: { allow: ['Bash(ls)'] }, hooks: { SessionStart: [{ hooks: [{ type: 'command', command: 'echo merhaba' }] }] } }));
  assert.ok(ensureSessionHook(root, '.claude/settings.json'));
  let data = json(file);
  assert.deepEqual(data.permissions, { allow: ['Bash(ls)'] });
  assert.deepEqual(hookCmds(file), ['echo merhaba', 'node scripts/kit.mjs open --hook']);
  assert.equal(ensureSessionHook(root, '.claude/settings.json'), null);
  data.hooks.SessionStart[1].hooks[0].command = 'node eski/kit.mjs open';
  writeFileSync(file, JSON.stringify(data));
  assert.match(ensureSessionHook(root, '.claude/settings.json').reason, /güncellendi/);
  assert.deepEqual(hookCmds(file), ['echo merhaba', 'node scripts/kit.mjs open --hook']);
  writeFileSync(file, '{ bozuk');
  assert.equal(ensureSessionHook(root, '.claude/settings.json').manual, true);
  assert.equal(readFileSync(file, 'utf8'), '{ bozuk');
}));

test('agentTools yalnız seçilen araçları kurar; gerçek skill dizini ezilmez', () => withTmp((root) => {
  mkdirSync(path.join(root, 'skills'));
  mkdirSync(path.join(root, '.kiro/skills'), { recursive: true });
  writeFileSync(path.join(root, '.kiro/skills/x.md'), 'x');
  writeFileSync(path.join(root, 'agent.config.json'), JSON.stringify({ agentTools: ['kiro', 'claude-code'] }));
  const changes = toolSurfaces(root).map((c) => c.path);
  assert.deepEqual(changes, ['.claude/skills', '.claude/settings.json']);
  assert.ok(!existsSync(path.join(root, '.codex')));
  assert.ok(!lstatSync(path.join(root, '.kiro/skills')).isSymbolicLink());
}));

test('yükseltme silinen araç tanımlarını geri kurar ve planda gösterir', () => withTmp(async (tmp) => {
  const root = path.join(tmp, 'p');
  initLite(root);
  rmSync(path.join(root, '.claude'), { recursive: true, force: true });
  const plan = await planUpgrade(kit, root, { git: false });
  assert.deepEqual(plan.reconcile.map((c) => c.path).sort(), ['.claude/settings.json', '.claude/skills']);
  await upgradeProject(kit, root, { git: false });
  assert.ok(existsSync(path.join(root, '.claude/settings.json')));
  assert.deepEqual((await planUpgrade(kit, root, { git: false })).reconcile, []);
}));
