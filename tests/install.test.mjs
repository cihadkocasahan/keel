// install.test.mjs — makine kurulumu (ADR 0021): kit klasörünün kaydı, araçlara global skill, geri alma ve npm paketi.
// Testler sahte HOME ile çalışır; Windows ortam yazımı sahte fonksiyona gider, gerçek kullanıcı ortamına dokunulmaz.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { configPath, detectTools, install, installed, uninstall } from '../scripts/lib/install.mjs';
import { legacyConfigPath, readConfig } from '../scripts/lib/util.mjs';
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
  for (const f of ['.profile', '.bashrc']) for (const v of ['KEEL_KIT_DIR', 'AGENT_KIT_DIR']) assert.match(readFileSync(path.join(home, f), 'utf8'), new RegExp(`export ${v}="${kit.replace(/[\\]/g, '\\\\')}"`));
  assert.match(readFileSync(path.join(home, '.bashrc'), 'utf8'), /^export X=1\n/, 'mevcut satırlar korunur');
  for (const b of ['keel', 'kit']) assert.match(readFileSync(path.join(home, '.local/bin', b), 'utf8'), /exec node '.*scripts[\\/]keel\.mjs' "\$@"/);
  const cfg = JSON.parse(readFileSync(configPath(unix(home)), 'utf8'));
  assert.equal(cfg.kitDir, kit);
  assert.equal(cfg.files.length, 6);

  const again = install(kit, { ...unix(home), tools: ['claude', 'codex'] });
  assert.ok(again.actions.filter((a) => a.kind !== 'yapılandırma').every((a) => a.note === 'güncel'), JSON.stringify(again.actions));
  assert.equal((readFileSync(path.join(home, '.bashrc'), 'utf8').match(/KEEL_KIT_DIR=/g) ?? []).length, 1, 'blok çiftlenmez');
}));

test('bayrak yoksa makinede bulunan araçlar seçilir; uninstall hepsini geri alır', () => withHome((home) => {
  mkdirSync(path.join(home, '.kiro'));
  assert.deepEqual(detectTools({ home, env: { PATH: '' } }), ['agents', 'kiro']);
  install(kit, unix(home));
  assert.ok(existsSync(path.join(home, '.kiro/skills/kit-kurulum/SKILL.md')));
  const r = uninstall(unix(home));
  assert.ok(r.actions.length >= 5);
  assert.ok(!existsSync(path.join(home, '.kiro/skills/kit-kurulum')));
  assert.ok(!existsSync(path.join(home, '.local/bin/kit')) && !existsSync(path.join(home, '.local/bin/keel')));
  assert.ok(!existsSync(path.join(home, '.profile')), 'kurulumun açtığı boş profil kalmaz');
  assert.ok(!existsSync(configPath(unix(home))) && !existsSync(legacyConfigPath(unix(home))), 'yeni ve eski yapılandırma silinir');
  assert.ok(existsSync(path.join(kit, 'scripts/kit.mjs')), 'kit klasörüne dokunulmaz');
}));

test('Windows: KEEL_KIT_DIR ve eski AGENT_KIT_DIR kullanıcı ortamına, yapılandırma APPDATA altına yazılır', () => withHome((home) => {
  const calls = [];
  const opts = { home, env: { APPDATA: path.join(home, 'Roaming'), PATH: '' }, platform: 'win32', setWinEnv: (n, v) => { calls.push([n, v]); return true; } };
  install(kit, { ...opts, tools: ['claude'] });
  assert.deepEqual(calls, [['KEEL_KIT_DIR', kit], ['AGENT_KIT_DIR', kit]]);
  for (const n of ['keel', 'agent-env-setup']) assert.ok(existsSync(path.join(home, 'Roaming', n, 'config.json')), n);
  assert.ok(existsSync(path.join(home, '.local/bin/keel.cmd')));
  uninstall(opts);
  assert.deepEqual(calls.slice(-2), [['KEEL_KIT_DIR', null], ['AGENT_KIT_DIR', null]]);
  for (const n of ['keel', 'agent-env-setup']) assert.ok(!existsSync(path.join(home, 'Roaming', n, 'config.json')), n);
}));

test('Windows: keel komutu cmd ve Git Bash için yazılır, çalışır, uninstall siler', () => withHome((home) => {
  const opts = { home, env: { APPDATA: path.join(home, 'Roaming'), PATH: '' }, platform: 'win32', setWinEnv: () => true, tools: ['claude'] };
  const bin = path.join(home, '.local/bin');
  const r = install(kit, opts);
  for (const f of ['keel.cmd', 'keel', 'kit.cmd', 'kit']) assert.ok(existsSync(path.join(bin, f)), f);
  assert.ok(r.actions.some((x) => x.kind === 'uyarı' && x.path === bin), 'klasör PATH üzerinde değilse söyler');
  if (process.platform === 'win32') {
    const out = spawnSync(`"${path.join(bin, 'keel.cmd')}" help`, { shell: true, encoding: 'utf8' });
    assert.equal(out.status, 0, out.stderr);
    assert.match(out.stdout, /checkpoint/);
    assert.equal(spawnSync(`"${path.join(bin, 'keel.cmd')}" yok-boyle-komut`, { shell: true }).status, 2, 'çıkış kodu geçer');
  }
  assert.ok(install(kit, opts).actions.filter((x) => x.kind === 'komut').every((x) => x.note === 'güncel'));
  install(kit, { ...opts, noShim: true });
  uninstall(opts);
  for (const f of ['keel.cmd', 'keel', 'kit.cmd', 'kit']) assert.ok(!existsSync(path.join(bin, f)), `${f} kaldı`);
}));

test('keel komutu bulunulan projenin kendi kitini çalıştırır; proje yoksa kayıt yazmaz', () => withHome((home) => {
  const keel = (cwd, ...a) => spawnSync(process.execPath, [path.join(kit, 'scripts/keel.mjs'), ...a], { cwd, encoding: 'utf8' });
  for (const [ad, yer] of [['lite', '.agents/bin'], ['full', 'scripts']]) {
    const p = path.join(home, ad);
    mkdirSync(path.join(p, yer), { recursive: true });
    mkdirSync(path.join(p, 'src/ic'), { recursive: true });
    writeFileSync(path.join(p, 'agent.config.json'), '{}');
    writeFileSync(path.join(p, yer, 'kit.mjs'), "console.log('PROJE', ...process.argv.slice(2)); process.exit(7);");
    const r = keel(path.join(p, 'src/ic'), 'queue', 'add', 'iki sözcük');
    assert.equal(r.stdout.trim(), 'PROJE queue add iki sözcük', ad);
    assert.equal(r.status, 7, 'çıkış kodu geçer');
    assert.doesNotMatch(keel(p, 'install', '--list').stdout, /PROJE/, 'makine kurulumu kurulu kitten koşar');
  }
  // Hedef verilen yolun projesidir; içinde durulan proje ya da kurulu kit değil.
  const proje = path.join(home, 'lite');
  for (const k of ['--path', '--project', '--root']) assert.equal(keel(home, 'queue', 'add', 'x', k, proje).stdout.trim(), `PROJE queue add x ${k} ${proje}`);
  assert.equal(keel(home, 'queue', 'add', 'x', '--path=lite').stdout.trim(), 'PROJE queue add x --path=lite');
  assert.equal(keel(home, 'talimat', 'add', '--path', '.').status, 2, 'projesiz yol kitin kaydına yazmaz');
  assert.equal(keel(home, 'adim', 'kos', '--', 'x', '--path', proje).status, 2, '-- sonrası komuta aittir');
  assert.equal(keel(path.join(proje, 'src/ic'), 'session', 'list').stdout.trim(), `PROJE session list --path ${proje}`, 'alt klasörde oturum projenin köküne yazılır');
  const alt = path.join(proje, 'src/ic');
  assert.equal(keel(home, 'session', 'start', '--root', proje).stdout.trim(), `PROJE session start --root ${proje} --path ${proje}`, 'session yalnız --path okur');
  assert.equal(keel(alt, 'session', 'start', '-Path', path.join(home, 'full')).stdout.trim(), `PROJE session start -Path ${path.join(home, 'full')}`, 'kullanıcının yolu ezilmez');
  assert.equal(keel(alt, 'project-workflow', 'inspect').stdout.trim(), `PROJE project-workflow inspect --path ${proje}`);
  assert.equal(keel(path.join(home, 'full'), 'rebuild', '--project', proje).stdout.trim(), `PROJE rebuild --project ${proje}`);
  mkdirSync(path.join(proje, 'ic-proje'));
  writeFileSync(path.join(proje, 'ic-proje/agent.config.json'), '{}');
  const ic = keel(path.join(proje, 'ic-proje'), 'queue', 'add', 'x');
  assert.equal(ic.status, 2, 'kiti olmayan iç proje üst projeye yazmaz');
  assert.match(ic.stderr, /kit kopyası yok/);
  assert.equal(keel(path.join(proje, 'ic-proje'), 'help').status, 0);
  const out = keel(home, 'queue', 'add', 'x');
  assert.equal(out.status, 2);
  assert.match(out.stderr, /burada Keel projesi yok/);
  assert.equal(keel(home, 'help').status, 0);
}));

test('Windows: komut PATH üzerindeki klasöre yazılır; başkasının dosyası ezilmez', () => withHome((home) => {
  const npm = path.join(home, 'Roaming', 'npm');
  mkdirSync(npm, { recursive: true });
  writeFileSync(path.join(npm, 'kit.cmd'), 'baska program');
  const opts = { home, env: { APPDATA: path.join(home, 'Roaming'), PATH: npm }, platform: 'win32', setWinEnv: () => true, tools: ['claude'] };
  const r = install(kit, opts);
  assert.ok(existsSync(path.join(npm, 'keel.cmd')));
  assert.ok(!existsSync(path.join(home, '.local/bin/keel.cmd')));
  assert.ok(!r.actions.some((x) => x.kind === 'uyarı' && x.path === npm));
  uninstall(opts);
  assert.equal(readFileSync(path.join(npm, 'kit.cmd'), 'utf8'), 'baska program');
}));

test('Linux/macOS: başka programın kit ya da keel dosyası ezilmez ve silinmez', () => withHome((home) => {
  const f = path.join(home, '.local/bin/kit');
  mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(f, '#!/bin/sh\necho baska\n');
  install(kit, { ...unix(home), tools: ['claude'] });
  uninstall(unix(home));
  assert.equal(readFileSync(f, 'utf8'), '#!/bin/sh\necho baska\n');
}));

test('komutun yerine sonradan npm dosyası geçtiyse uninstall onu silmez', () => withHome((home) => {
  const f = path.join(home, '.local/bin/keel');
  install(kit, { ...unix(home), tools: ['claude'] });
  writeFileSync(f, '#!/bin/sh\nexec node "x/node_modules/keel-kit/scripts/keel.mjs" "$@"\n');
  install(kit, { ...unix(home), tools: ['claude'] });
  assert.ok(!JSON.parse(readFileSync(configPath(unix(home)), 'utf8')).shims.includes(f));
  uninstall(unix(home));
  assert.ok(existsSync(f));
}));

test('Türkçe ve özel karakterli kit klasöründe komut çalışır', () => withHome((home) => {
  const dir = path.join(home, "kıt şğ `x' &");
  for (const f of ['payload/payload.json', '.agents/VERSION', 'scripts/kit.mjs', 'scripts/keel.mjs', 'skills/project-bootstrap/SKILL.md', 'skills/kit-kurulum/SKILL.md']) {
    mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    writeFileSync(path.join(dir, f), f === 'scripts/kit.mjs' ? "console.log('KIT', ...process.argv.slice(2));" : readFileSync(path.join(kit, f)));
  }
  const win = process.platform === 'win32';
  const opts = { home, env: { APPDATA: path.join(home, 'Roaming'), HOME: home, PATH: '' }, platform: process.platform, setWinEnv: () => true, tools: ['claude'] };
  install(dir, opts);
  const bin = path.join(home, '.local/bin');
  if (win) assert.equal(spawnSync(`"${path.join(bin, 'keel.cmd')}" help "iki söz"`, { cwd: home, shell: true, encoding: 'utf8' }).stdout.trim(), 'KIT help iki söz');
  const sh = spawnSync('sh', [path.join(bin, 'keel'), 'help', 'a'], { cwd: home, encoding: 'utf8' });
  if (!sh.error) assert.equal(sh.stdout.trim(), 'KIT help a', sh.stderr);
  uninstall(opts);
  assert.ok(!existsSync(bin) || !readdirSync(bin).length, 'geride dosya kalmaz');
}));

test('bozuk makine kaydı sessizce ezilmez: kopyası saklanır', () => withHome((home) => {
  const f = configPath(unix(home));
  mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(f, '{"committer": {"name": "Ad"');
  const r = install(kit, { ...unix(home), tools: ['claude'] });
  assert.ok(r.actions.some((x) => x.kind === 'uyarı' && x.path === `${f}.bozuk`));
  assert.equal(readFileSync(`${f}.bozuk`, 'utf8'), '{"committer": {"name": "Ad"');
}));

test('install yeniden koşunca makine kaydındaki commit kimliği ve diğer alanlar kalır', () => withHome((home) => {
  install(kit, { ...unix(home), tools: ['claude'] });
  const f = configPath(unix(home));
  const who = { name: 'Ad Soyad', email: 'ad@example.com' };
  writeFileSync(f, JSON.stringify({ ...JSON.parse(readFileSync(f, 'utf8')), committer: who, gizli: { adlar: ['x-proje'] } }));
  install(kit, { ...unix(home), tools: ['claude'] });
  const cfg = JSON.parse(readFileSync(f, 'utf8'));
  assert.deepEqual(cfg.committer, who);
  assert.deepEqual(cfg.gizli, { adlar: ['x-proje'] });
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
  const stable = path.join(home, '.keel');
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
  assert.equal(pkg.name, 'keel-kit');
  assert.ok(pkg.bin.keel && pkg.bin.kit, 'keel komutu ve eski kit komutu');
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

test('Keel geçişi: eski adlı kabuk bloğu yenisiyle değişir, eski yapılandırma ve AGENT_KIT_DIR hâlâ okunur', () => withHome((home) => {
  writeFileSync(path.join(home, '.bashrc'), 'export X=1\n# >>> agent-env-setup >>>\nexport AGENT_KIT_DIR="/eski"\n# <<< agent-env-setup <<<\n');
  install(kit, { ...unix(home), tools: ['claude'], noShim: true });
  const rc = readFileSync(path.join(home, '.bashrc'), 'utf8');
  assert.ok(!rc.includes('# >>> agent-env-setup') && !rc.includes('"/eski"'), rc);
  assert.equal((rc.match(/# >>> keel >>>/g) ?? []).length, 1);
  // Yalnız eski yapılandırma varsa o okunur (eski kurulum, yeni kit).
  rmSync(configPath(unix(home)), { force: true });
  assert.equal(readConfig({ ...unix(home) }).kitDir, kit);
  const project = path.join(home, 'p');
  mkdirSync(project);
  writeFileSync(path.join(project, 'agent.config.json'), JSON.stringify({ kind: 'project', sourceKit: path.join(home, 'yok') }));
  assert.equal(findKit(project, { AGENT_KIT_DIR: kit }), kit, 'eski ortam değişkeni');
  assert.equal(findKit(project, { KEEL_KIT_DIR: kit, AGENT_KIT_DIR: path.join(home, 'yok') }), kit, 'yeni ortam değişkeni önce');
}));

test('install --list: bulunan araç ve skill durumu; hiçbir şey yazmaz', () => withHome((home) => {
  const state = (id) => installed(kit, unix(home)).tools.find((t) => t.id === id).skills;
  assert.equal(state('claude'), 'yok');
  assert.ok(!existsSync(path.join(home, '.claude')));
  install(kit, { ...unix(home), tools: ['claude'] });
  assert.equal(state('claude'), 'güncel'); assert.equal(state('kiro'), 'yok');
  writeFileSync(path.join(home, '.claude/skills/kit-kurulum/SKILL.md'), 'eski');
  assert.equal(state('claude'), 'eski');
}));

test('README install örneklerindeki bayraklar CLI\'da tanımlı', () => {
  const allowed = readFileSync(path.join(kit, 'scripts/kit.mjs'), 'utf8').match(/INSTALL_FLAGS = \[([^\]]+)\]/)[1];
  for (const f of ['README.md', 'README.en.md', 'skills/kit-kurulum/SKILL.md']) {
    for (const line of readFileSync(path.join(kit, f), 'utf8').matchAll(/kit\.mjs install ([^`\n]*)/g)) for (const m of line[1].split('uninstall')[0].matchAll(/--([a-z][\w-]*)/g)) assert.ok(allowed.includes(`'${m[1]}'`), `${f}: --${m[1]}`);
  }
});

test('hook: kapıları açık projede Node yoksa commit durur, kapalıysa geçer', { skip: process.platform === 'win32' && !process.env.MSYSTEM && 'sh yok' }, () => withHome((home) => {
  const sh = (...a) => spawnSync('sh', a, { cwd: home, encoding: 'utf8' });
  spawnSync('git', ['init', '-q', home]);
  writeFileSync(path.join(home, 'msg'), 'feat: x\n');
  const run = (enforce) => {
    writeFileSync(path.join(home, 'agent.config.json'), JSON.stringify({ sdlc: { enforce } }, null, 2));
    // Node'u gizle: `command -v node` başarısız olsun, geri kalan komutlar çalışsın.
    const hook = path.join(kit, '.githooks/commit-msg').split(path.sep).join('/');
    return sh('-c', `command() { [ "$2" = node ] && return 1; builtin command "$@" 2>/dev/null; }; set -- msg; . "${hook}"`);
  };
  const r = run(true); assert.equal(r.status, 1, r.stdout + r.stderr); assert.match(r.stdout, /Node bulunamadi/);
  assert.equal(run(false).status, 0);
}));
