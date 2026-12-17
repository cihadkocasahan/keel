// install.test.mjs — makine kurulumu (ADR 0021): kit klasörünün kaydı, araçlara global skill, geri alma ve npm paketi.
// Testler sahte HOME ile çalışır; Windows ortam yazımı sahte fonksiyona gider, gerçek kullanıcı ortamına dokunulmaz.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { configPath, detectTools, install, uninstall } from '../scripts/lib/install.mjs';
import { findKit } from '../scripts/lib/util.mjs';

const kit = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function withHome(fn) {
  const home = mkdtempSync(path.join(os.tmpdir(), 'kit-home-'));
  return Promise.resolve(fn(home)).finally(() => rmSync(home, { recursive: true, force: true }));
}
const unix = (home, extra = {}) => ({ home, env: { HOME: home, PATH: '' }, platform: 'linux', ...extra });

test('install kit klasörünü kaydeder, seçilen araçlara skill kurar; ikinci çalıştırma değiştirmez', () => withHome((home) => {
  writeFileSync(path.join(home, '.bashrc'), 'export X=1\n');
  const r = install(kit, { ...unix(home), tools: ['claude', 'codex'] });
  assert.deepEqual(r.tools, ['agents', 'claude', 'codex']);
  for (const dir of ['.agents/skills', '.claude/skills', '.codex/skills']) {
    const skill = readFileSync(path.join(home, dir, 'project-bootstrap/SKILL.md'), 'utf8');
    assert.ok(skill.includes(`node "${kit.split(path.sep).join('/')}/scripts/kit.mjs" init`), 'komut kurulu kitin mutlak yolunu taşır');
    assert.ok(existsSync(path.join(home, dir, 'kit-kurulum/SKILL.md')));
  }
  assert.ok(!existsSync(path.join(home, '.kiro')), 'seçilmeyen araca dokunulmaz');
  for (const f of ['.profile', '.bashrc']) assert.match(readFileSync(path.join(home, f), 'utf8'), new RegExp(`export AGENT_KIT_DIR="${kit.replace(/[\\]/g, '\\\\')}"`));
  assert.match(readFileSync(path.join(home, '.bashrc'), 'utf8'), /^export X=1\n/, 'mevcut satırlar korunur');
  assert.match(readFileSync(path.join(home, '.local/bin/kit'), 'utf8'), /exec node ".*scripts\/kit\.mjs" "\$@"/);
  const cfg = JSON.parse(readFileSync(configPath(unix(home)), 'utf8'));
  assert.equal(cfg.kitDir, kit);
  assert.equal(cfg.files.length, 6);

  const again = install(kit, { ...unix(home), tools: ['claude', 'codex'] });
  assert.ok(again.actions.filter((a) => a.kind !== 'yapılandırma').every((a) => a.note === 'güncel'), JSON.stringify(again.actions));
  assert.equal((readFileSync(path.join(home, '.bashrc'), 'utf8').match(/AGENT_KIT_DIR=/g) ?? []).length, 1, 'blok çiftlenmez');
}));

test('bayrak yoksa makinede bulunan araçlar seçilir; uninstall hepsini geri alır', () => withHome((home) => {
  mkdirSync(path.join(home, '.kiro'));
  assert.deepEqual(detectTools({ home, env: { PATH: '' } }), ['agents', 'kiro']);
  install(kit, unix(home));
  assert.ok(existsSync(path.join(home, '.kiro/skills/kit-kurulum/SKILL.md')));
  const r = uninstall(unix(home));
  assert.ok(r.actions.length >= 5);
  assert.ok(!existsSync(path.join(home, '.kiro/skills/kit-kurulum')));
  assert.ok(!existsSync(path.join(home, '.local/bin/kit')));
  assert.ok(!existsSync(path.join(home, '.profile')), 'kurulumun açtığı boş profil kalmaz');
  assert.ok(!existsSync(configPath(unix(home))));
  assert.ok(existsSync(path.join(kit, 'scripts/kit.mjs')), 'kit klasörüne dokunulmaz');
}));

test('Windows: AGENT_KIT_DIR kullanıcı ortamına, yapılandırma APPDATA altına yazılır', () => withHome((home) => {
  const calls = [];
  const opts = { home, env: { APPDATA: path.join(home, 'Roaming'), PATH: '' }, platform: 'win32', setWinEnv: (n, v) => { calls.push([n, v]); return true; } };
  install(kit, { ...opts, tools: ['claude'] });
  assert.deepEqual(calls, [['AGENT_KIT_DIR', kit]]);
  assert.ok(existsSync(path.join(home, 'Roaming/agent-env-setup/config.json')));
  assert.ok(!existsSync(path.join(home, '.local/bin/kit')), 'Windows komut kısayolu yazmaz (npm i -g ile gelir)');
  uninstall(opts);
  assert.deepEqual(calls.at(-1), ['AGENT_KIT_DIR', null]);
}));

test('proje kiti makine kurulumunun yapılandırmasından bulur', () => withHome((home) => {
  const project = path.join(home, 'p');
  mkdirSync(project);
  writeFileSync(path.join(project, 'agent.config.json'), JSON.stringify({ kind: 'project', sourceKit: path.join(home, 'yok') }));
  const env = { HOME: home, PATH: '' };
  assert.equal(findKit(project, env), null);
  // Yapılandırma bu platformun yerinde aranır (Windows'ta APPDATA yoksa ~/AppData/Roaming).
  install(kit, { home, env, platform: process.platform, tools: ['claude'], noEnv: true, noShim: true });
  assert.equal(findKit(project, env), kit);
}));

test('npx önbelleğindeki kit kalıcı klasöre kopyalanır, yeni sürüm eskisinin yerine geçer', () => withHome((home) => {
  const fake = (dir, version) => {
    for (const f of ['scripts/kit.mjs', 'payload/payload.json']) { mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); writeFileSync(path.join(dir, f), '{}'); }
    mkdirSync(path.join(dir, '.agents'), { recursive: true });
    writeFileSync(path.join(dir, '.agents/VERSION'), version + '\n');
    for (const s of ['project-bootstrap', 'kit-kurulum']) { mkdirSync(path.join(dir, 'skills', s), { recursive: true }); writeFileSync(path.join(dir, 'skills', s, 'SKILL.md'), `---\nname: ${s}\n---\nnode scripts/kit.mjs open\n`); }
  };
  const npx1 = path.join(home, 'cache/_npx/a/node_modules/agent-env-setup');
  fake(npx1, '1.0.0');
  const r = install(npx1, { ...unix(home), tools: ['claude'], noEnv: true });
  const stable = path.join(home, '.agent-env-setup');
  assert.equal(r.kitDir, stable);
  assert.equal(readFileSync(path.join(stable, '.agents/VERSION'), 'utf8').trim(), '1.0.0');
  assert.match(readFileSync(path.join(home, '.claude/skills/kit-kurulum/SKILL.md'), 'utf8'), new RegExp(`node "${stable.split(path.sep).join('/')}/scripts/kit\\.mjs" open`));
  const npx2 = path.join(home, 'cache/_npx/b/node_modules/agent-env-setup');
  fake(npx2, '1.1.0');
  install(npx2, { ...unix(home), tools: ['claude'], noEnv: true });
  assert.equal(readFileSync(path.join(stable, '.agents/VERSION'), 'utf8').trim(), '1.1.0');
}));

test('npm paketi hazır: sürüm kitle aynı, bin var, kendiliğinden çalışan kurulum betiği yok', () => {
  const pkg = JSON.parse(readFileSync(path.join(kit, 'package.json'), 'utf8'));
  assert.equal(pkg.version, readFileSync(path.join(kit, '.agents/VERSION'), 'utf8').trim());
  assert.equal(pkg.name, 'agent-env-setup');
  for (const bin of Object.values(pkg.bin)) assert.ok(existsSync(path.join(kit, bin)));
  assert.match(readFileSync(path.join(kit, pkg.bin.kit), 'utf8'), /^#!\/usr\/bin\/env node/);
  for (const hook of ['preinstall', 'install', 'postinstall', 'prepare']) assert.equal(pkg.scripts?.[hook], undefined, hook);
  assert.ok(pkg.files.includes('!.agents/user-profile.md'), 'kişisel profil pakete girmez');
});

test('install/uninstall bilinmeyen bayrak ve konumsal argümanda hiçbir şey yazmadan çıkış 2 verir', async () => {
  const { spawnSync } = await import('node:child_process');
  const cli = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'kit.mjs');
  const home = mkdtempSync(path.join(os.tmpdir(), 'kit-inst-flag-'));
  try {
    const env = { ...process.env, HOME: home, USERPROFILE: home, APPDATA: path.join(home, 'AppData'), XDG_CONFIG_HOME: path.join(home, '.config') };
    for (const args of [['install', '--status'], ['install', 'status'], ['uninstall', '--force']]) {
      const r = spawnSync(process.execPath, [cli, ...args], { env, encoding: 'utf8' });
      assert.equal(r.status, 2, args.join(' '));
      assert.match(r.stderr, /bilinmeyen argüman/);
    }
    assert.ok(!existsSync(path.join(home, 'AppData')) && !existsSync(path.join(home, '.claude')), 'hiçbir şey yazılmadı');
  } finally { rmSync(home, { recursive: true, force: true }); }
});
