// tools.test.mjs — ajan araçlarının tanımları (ADR 0018): skill köprüleri ve oturum açılış hook'u; kurulum ve
// yükseltme kurar, var olan ayarı korur, agentTools seçimini izler.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chatLevel, ensureChatHooks, ensureSessionHook, hiddenHook, toolSurfaces, TOOLS } from '../scripts/lib/tools.mjs';
import { planUpgrade, upgradeProject } from '../scripts/lib/upgrade.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const json = (p) => JSON.parse(readFileSync(p, 'utf8'));
const hookCmds = (file) => json(file).hooks.SessionStart.flatMap((g) => g.hooks.map((h) => h.command));

async function withTmp(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-tools-'));
  try { return await fn(tmp); } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
function initLite(root) {
  const r = spawnSync(process.execPath, [path.join(keel, 'scripts/keel.mjs'), 'init', 'Arac', '--path', root, '--non-interactive'], { cwd: keel, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
}

// chatHooks opt-in'dir: kurulum bekleyen testler ayarı açıkça açar.
function chatOn(dir) {
  const stateDir = path.join(dir, 'state');
  mkdirSync(stateDir, { recursive: true });
  writeFileSync(path.join(stateDir, 'settings.json'), JSON.stringify({ chatHooks: true }), 'utf8');
  const prev = process.env.KEEL_STATE_DIR;
  process.env.KEEL_STATE_DIR = stateDir;
  return () => { if (prev === undefined) delete process.env.KEEL_STATE_DIR; else process.env.KEEL_STATE_DIR = prev; };
}

process.env.KEEL_DELEGATED ??= '1'; // testler motor kökünü doğrudan çalıştırır (eski kit.mjs shim'i)
test('lite kurulum skill köprülerini ve Claude Code / Codex oturum hook\'unu kurar, köprüler git dışı', () => withTmp((tmp) => {
  const root = path.join(tmp, 'p');
  initLite(root);
  for (const b of ['.claude/skills', '.agents/skills', '.kiro/skills']) {
    assert.ok(lstatSync(path.join(root, b)).isSymbolicLink(), b);
    assert.equal(realpathSync(path.join(root, b)), realpathSync(path.join(root, 'skills')));
  }
  // Windows'ta gizli sarmalayıcı varsa (wscript+keel-hidden.js birincil, pythonw+keel-hidden.py yedek)
  // hook'lar onunla kurulur; konsol flash yok.
  const h = hiddenHook(root);
  const openCmd = h ? `${h.cmd} "${h.file}" open --hook` : 'node .agents/bin/keel.mjs open --hook';
  assert.deepEqual(hookCmds(path.join(root, '.claude/settings.json')), [openCmd]);
  assert.deepEqual(hookCmds(path.join(root, '.codex/hooks.json')), [openCmd]);
  const gi = readFileSync(path.join(root, '.gitignore'), 'utf8');
  for (const b of ['/.claude/skills', '/.agents/skills', '/.kiro/skills']) assert.ok(gi.includes(b), b);
  const hook = spawnSync(process.execPath, [path.join(root, '.agents/bin/keel.mjs'), 'open', '--hook'], { cwd: root, encoding: 'utf8' });
  assert.equal(hook.status, 0);
  assert.match(hook.stdout, /Keel hizası: hizalı/);
}));

test('var olan ayar korunur; yönetilen komut güncellenir; bozuk JSON elle bırakılır', () => withTmp((root) => {
  mkdirSync(path.join(root, '.claude'));
  const file = path.join(root, '.claude/settings.json');
  writeFileSync(file, JSON.stringify({ permissions: { allow: ['Bash(ls)'] }, hooks: { SessionStart: [{ hooks: [{ type: 'command', command: 'echo merhaba' }] }] } }));
  assert.ok(ensureSessionHook(root, '.claude/settings.json'));
  let data = json(file);
  assert.deepEqual(data.permissions, { allow: ['Bash(ls)'] });
  assert.deepEqual(hookCmds(file), ['echo merhaba', 'node scripts/keel.mjs open --hook']);
  assert.equal(ensureSessionHook(root, '.claude/settings.json'), null);
  data.hooks.SessionStart[1].hooks[0].command = 'node eski/keel.mjs open';
  writeFileSync(file, JSON.stringify(data));
  assert.match(ensureSessionHook(root, '.claude/settings.json').reason, /güncellendi/);
  assert.deepEqual(hookCmds(file), ['echo merhaba', 'node scripts/keel.mjs open --hook']);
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
  const plan = await planUpgrade(keel, root, { git: false });
  assert.deepEqual(plan.reconcile.map((c) => c.path).sort(), ['.claude/settings.json', '.claude/skills']);
  await upgradeProject(keel, root, { git: false });
  assert.ok(existsSync(path.join(root, '.claude/settings.json')));
  assert.deepEqual((await planUpgrade(keel, root, { git: false })).reconcile, []);
}));

test('sohbet hook\'ları: arka planda, bir kez kurulur, kullanıcının hook\'u kalır; olmayan hook otomatik sayılmaz', () => withTmp((root) => {
  const restore = chatOn(root);
  try {
  mkdirSync(path.join(root, '.claude'));
  const file = path.join(root, '.claude/settings.json');
  writeFileSync(file, JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: 'command', command: 'echo bitti' }] }] } }));
  assert.equal(chatLevel(root, 'claude-code'), 'hook kurulu değil');
  assert.ok(ensureChatHooks(root, '.claude/settings.json'));
  assert.equal(ensureChatHooks(root, '.claude/settings.json'), null);
  const { Stop, PreCompact, SessionEnd } = json(file).hooks;
  assert.equal(Stop[0].hooks[0].command, 'echo bitti');
  assert.equal(Stop[1].hooks[0].command, 'node "${CLAUDE_PROJECT_DIR}/scripts/keel.mjs" sohbet hook');
  assert.equal(Stop[1].hooks[0].async, true);
  assert.equal(PreCompact[0].hooks[0].async, true);
  assert.equal(SessionEnd[0].hooks[0].timeout, 10);
  assert.equal(chatLevel(root, 'claude-code'), 'otomatik');
  const twice = json(file);
  twice.hooks.Stop.push({ hooks: [{ type: 'command', command: 'node scripts/keel.mjs chat hook' }, { type: 'command', command: 'echo iki' }] }, { hooks: [{ type: 'command', command: 'node scripts/keel.mjs chat hook' }] });
  writeFileSync(file, JSON.stringify(twice));
  assert.ok(ensureChatHooks(root, '.claude/settings.json'));
  assert.deepEqual(json(file).hooks.Stop.flatMap((g) => g.hooks.map((h) => h.command)), ['echo bitti', 'node "${CLAUDE_PROJECT_DIR}/scripts/keel.mjs" sohbet hook', 'echo iki'], 'yinelenen kalkar, kullanıcınınki kalır');
  assert.equal(ensureChatHooks(root, '.claude/settings.json'), null);
  assert.equal(chatLevel(root, 'kiro'), 'hatırlatmalı');
  } finally { restore(); }
}));

test('chatHooks=false: kendi sohbet hook\'ları sökülür, yenisi kurulmaz', () => withTmp((tmp) => {
  const stateDir = path.join(tmp, 'state');
  mkdirSync(stateDir, { recursive: true });
  writeFileSync(path.join(stateDir, 'settings.json'), JSON.stringify({ chatHooks: false }), 'utf8');
  const prev = process.env.KEEL_STATE_DIR;
  process.env.KEEL_STATE_DIR = stateDir;
  try {
    const root = path.join(tmp, 'p');
    mkdirSync(path.join(root, '.claude'), { recursive: true });
    const file = path.join(root, '.claude/settings.json');
    writeFileSync(file, JSON.stringify({
      hooks: {
        Stop: [{ hooks: [{ type: 'command', command: 'node "${CLAUDE_PROJECT_DIR}/scripts/keel.mjs" sohbet hook' }, { type: 'command', command: 'echo bitti' }] }],
        SessionEnd: [{ hooks: [{ type: 'command', command: 'pythonw ".agents/keel-hidden.py" chat hook --bg' }] }],
      },
    }));
    const r = ensureChatHooks(root, '.claude/settings.json');
    assert.ok(r, 'kendi hook\'ları sökülünce değişiklik bildirilir');
    const data = json(file).hooks;
    assert.deepEqual(data.Stop.flatMap((g) => g.hooks.map((h) => h.command)), ['echo bitti'], 'kullanıcının hook\'u kalır');
    assert.equal(data.SessionEnd, undefined, 'SessionEnd sohbet hook\'u da sökülür');
    assert.equal(ensureChatHooks(root, '.claude/settings.json'), null, 'ikinci kez değişiklik yok');
  } finally { process.env.KEEL_STATE_DIR = prev; }
}));

test('devin sohbet hook\'u: yalnız SessionEnd kurulur, eski Stop kaydı temizlenir (konsol flash)', () => withTmp((root) => {
  const restore = chatOn(root);
  try {
  const file = path.join(root, '.devin/hooks.v1.json');
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({
    Stop: [{ hooks: [{ type: 'command', command: 'node scripts/keel.mjs sohbet hook', timeout: 10 }] }],
    SessionEnd: [{ hooks: [{ type: 'command', command: 'node scripts/keel.mjs sohbet hook', timeout: 10 }] }],
  }));
  assert.ok(ensureChatHooks(root, '.devin/hooks.v1.json'));
  const data = json(file);
  assert.equal(data.Stop, undefined, 'Stop hook\'u kaldırılır');
  assert.equal(data.SessionEnd[0].hooks[0].command, 'node scripts/keel.mjs sohbet hook');
  assert.equal(ensureChatHooks(root, '.devin/hooks.v1.json'), null);
  } finally { restore(); }
}));

test('her adaptör sohbet kaydı düzeyini yazar ve kodla aynı düzeyi söyler', () => {
  const dir = path.join(keel, '.agents/adapters');
  const files = readdirSync(dir).filter((f) => f.endsWith('.md') && !['README.md', '_template.md'].includes(f));
  assert.deepEqual(files.map((f) => f.slice(0, -3)).sort(), Object.keys(TOOLS).sort());
  for (const f of files) {
    const level = /^- \*\*Sohbet kaydı:\*\* `(otomatik|hatırlatmalı|yok)` — \S/m.exec(readFileSync(path.join(dir, f), 'utf8'))?.[1];
    assert.equal(level, TOOLS[f.slice(0, -3)].chat, f);
  }
});
