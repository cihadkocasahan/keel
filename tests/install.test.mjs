// install.test.mjs — makine kurulumu (ADR 0021): keel klasörünün kaydı, araçlara global skill, geri alma ve npm paketi.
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
import { findKeel } from '../scripts/lib/util.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function withHome(fn) {
  const home = mkdtempSync(path.join(os.tmpdir(), 'keel-home-'));
  return Promise.resolve(fn(home)).finally(() => rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
}
const unix = (home, extra = {}) => ({ home, env: { HOME: home, PATH: '' }, platform: 'linux', ...extra });

test('install keel klasörünü kaydeder, seçilen araçlara skill kurar; ikinci çalıştırma değiştirmez', () => withHome((home) => {
  writeFileSync(path.join(home, '.bashrc'), 'export X=1\n');
  const r = install(keel, { ...unix(home), tools: ['claude', 'codex'] });
  assert.deepEqual(r.tools, ['agents', 'claude', 'codex']);
  for (const dir of ['.agents/skills', '.claude/skills', '.codex/skills']) {
    const skill = readFileSync(path.join(home, dir, 'project-bootstrap/SKILL.md'), 'utf8');
    assert.ok(skill.includes(`node "${keel.split(path.sep).join('/')}/scripts/keel.mjs" init`), 'komut kurulu Keel’in mutlak yolunu taşır');
    assert.ok(existsSync(path.join(home, dir, 'keel-kurulum/SKILL.md')));
  }
  assert.ok(!existsSync(path.join(home, '.kiro')), 'seçilmeyen araca dokunulmaz');
  for (const f of ['.profile', '.bashrc']) for (const v of ['KEEL_HOME', 'AGENT_KIT_DIR']) assert.match(readFileSync(path.join(home, f), 'utf8'), new RegExp(`export ${v}="${keel.replace(/[\\]/g, '\\\\')}"`));
  assert.match(readFileSync(path.join(home, '.bashrc'), 'utf8'), /^export X=1\n/, 'mevcut satırlar korunur');
  for (const b of ['keel', 'kit']) assert.match(readFileSync(path.join(home, '.local/bin', b), 'utf8'), /exec node '.*scripts[\\/]keel\.mjs' "\$@"/);
  const cfg = JSON.parse(readFileSync(configPath(unix(home)), 'utf8'));
  assert.equal(cfg.keelDir, keel);
  assert.equal(cfg.files.length, 6);

  const again = install(keel, { ...unix(home), tools: ['claude', 'codex'] });
  assert.ok(again.actions.filter((a) => a.kind !== 'yapılandırma').every((a) => a.note === 'güncel'), JSON.stringify(again.actions));
  assert.equal((readFileSync(path.join(home, '.bashrc'), 'utf8').match(/KEEL_HOME=/g) ?? []).length, 1, 'blok çiftlenmez');
}));

test('bayrak yoksa makinede bulunan araçlar seçilir; uninstall hepsini geri alır', () => withHome((home) => {
  mkdirSync(path.join(home, '.kiro'));
  assert.deepEqual(detectTools({ home, env: { PATH: '' } }), ['agents', 'kiro']);
  install(keel, unix(home));
  assert.ok(existsSync(path.join(home, '.kiro/skills/keel-kurulum/SKILL.md')));
  const r = uninstall(unix(home));
  assert.ok(r.actions.length >= 5);
  assert.ok(!existsSync(path.join(home, '.kiro/skills/keel-kurulum')));
  assert.ok(!existsSync(path.join(home, '.local/bin/keel')) && !existsSync(path.join(home, '.local/bin/keel')));
  assert.ok(!existsSync(path.join(home, '.profile')), 'kurulumun açtığı boş profil kalmaz');
  assert.ok(!existsSync(configPath(unix(home))) && !existsSync(legacyConfigPath(unix(home))), 'yeni ve eski yapılandırma silinir');
  assert.ok(existsSync(path.join(keel, 'scripts/keel.mjs')), 'keel klasörüne dokunulmaz');
}));

test('Windows: KEEL_HOME ve eski AGENT_KIT_DIR kullanıcı ortamına, yapılandırma APPDATA altına yazılır', () => withHome((home) => {
  const calls = [];
  const opts = { home, env: { APPDATA: path.join(home, 'Roaming'), PATH: '' }, platform: 'win32', setWinEnv: (n, v) => { calls.push([n, v]); return true; } };
  install(keel, { ...opts, tools: ['claude'] });
  assert.deepEqual(calls, [['KEEL_HOME', keel], ['AGENT_KIT_DIR', keel]]);
  for (const n of ['keel', 'agent-env-setup']) assert.ok(existsSync(path.join(home, 'Roaming', n, 'config.json')), n);
  assert.ok(existsSync(path.join(home, '.local/bin/keel.cmd')));
  uninstall(opts);
  assert.deepEqual(calls.slice(-2), [['KEEL_HOME', null], ['AGENT_KIT_DIR', null]]);
  for (const n of ['keel', 'agent-env-setup']) assert.ok(!existsSync(path.join(home, 'Roaming', n, 'config.json')), n);
}));

test('Windows: keel komutu cmd ve Git Bash için yazılır, çalışır, uninstall siler', () => withHome((home) => {
  const opts = { home, env: { APPDATA: path.join(home, 'Roaming'), PATH: '' }, platform: 'win32', setWinEnv: () => true, tools: ['claude'] };
  const bin = path.join(home, '.local/bin');
  const r = install(keel, opts);
  for (const f of ['keel.cmd', 'keel', 'keel.cmd', 'keel']) assert.ok(existsSync(path.join(bin, f)), f);
  assert.ok(r.actions.some((x) => x.kind === 'uyarı' && x.path === bin), 'klasör PATH üzerinde değilse söyler');
  if (process.platform === 'win32') {
    const out = spawnSync(`"${path.join(bin, 'keel.cmd')}" help`, { shell: true, encoding: 'utf8' });
    assert.equal(out.status, 0, out.stderr);
    assert.match(out.stdout, /checkpoint/);
    assert.equal(spawnSync(`"${path.join(bin, 'keel.cmd')}" yok-boyle-komut`, { shell: true }).status, 2, 'çıkış kodu geçer');
  }
  assert.ok(install(keel, opts).actions.filter((x) => x.kind === 'komut').every((x) => x.note === 'güncel'));
  install(keel, { ...opts, noShim: true });
  uninstall(opts);
  for (const f of ['keel.cmd', 'keel', 'keel.cmd', 'keel']) assert.ok(!existsSync(path.join(bin, f)), `${f} kaldı`);
}));

test('keel komutu bulunulan projenin kendi kitini çalıştırır; proje yoksa kayıt yazmaz', () => withHome((home) => {
  const keelCmd = (cwd, ...a) => spawnSync(process.execPath, [path.join(keel, 'scripts/keel.mjs'), ...a], { cwd, encoding: 'utf8' });
  for (const [ad, yer] of [['lite', '.agents/bin'], ['full', 'scripts']]) {
    const p = path.join(home, ad);
    mkdirSync(path.join(p, yer), { recursive: true });
    mkdirSync(path.join(p, 'src/ic'), { recursive: true });
    writeFileSync(path.join(p, 'agent.config.json'), '{}');
    writeFileSync(path.join(p, yer, 'keel.mjs'), "console.log('PROJE', ...process.argv.slice(2)); process.exit(7);");
    const r = keelCmd(path.join(p, 'src/ic'), 'queue', 'add', 'iki sözcük');
    assert.equal(r.stdout.trim(), 'PROJE queue add iki sözcük', ad);
    assert.equal(r.status, 7, 'çıkış kodu geçer');
    assert.doesNotMatch(keelCmd(p, 'install', '--list').stdout, /PROJE/, 'makine kurulumu kurulu Keel’den koşar');
  }
  // Hedef verilen yolun projesidir; içinde durulan proje ya da kurulu keel değil.
  const proje = path.join(home, 'lite');
  for (const k of ['--path', '--project', '--root']) assert.equal(keelCmd(home, 'queue', 'add', 'x', k, proje).stdout.trim(), `PROJE queue add x ${k} ${proje}`);
  assert.equal(keelCmd(home, 'queue', 'add', 'x', '--path=lite').stdout.trim(), 'PROJE queue add x --path=lite');
  assert.equal(keelCmd(home, 'talimat', 'add', '--path', '.').status, 2, 'projesiz yol Keel’in kaydına yazmaz');
  assert.equal(keelCmd(home, 'adim', 'kos', '--', 'x', '--path', proje).status, 2, '-- sonrası komuta aittir');
  assert.equal(keelCmd(path.join(proje, 'src/ic'), 'session', 'list').stdout.trim(), `PROJE session list --path ${proje}`, 'alt klasörde oturum projenin köküne yazılır');
  const alt = path.join(proje, 'src/ic');
  assert.equal(keelCmd(home, 'session', 'start', '--root', proje).stdout.trim(), `PROJE session start --root ${proje} --path ${proje}`, 'session yalnız --path okur');
  assert.equal(keelCmd(alt, 'session', 'start', '-Path', path.join(home, 'full')).stdout.trim(), `PROJE session start -Path ${path.join(home, 'full')}`, 'kullanıcının yolu ezilmez');
  assert.equal(keelCmd(alt, 'project-workflow', 'inspect').stdout.trim(), `PROJE project-workflow inspect --path ${proje}`);
  assert.equal(keelCmd(path.join(home, 'full'), 'rebuild', '--project', proje).stdout.trim(), `PROJE rebuild --project ${proje}`);
  mkdirSync(path.join(proje, 'ic-proje'));
  writeFileSync(path.join(proje, 'ic-proje/agent.config.json'), '{}');
  const ic = keelCmd(path.join(proje, 'ic-proje'), 'queue', 'add', 'x');
  assert.equal(ic.status, 2, 'Keel’i olmayan iç proje üst projeye yazmaz');
  assert.match(ic.stderr, /keel kopyası yok/);
  assert.equal(keelCmd(path.join(proje, 'ic-proje'), 'help').status, 0);
  const out = keelCmd(home, 'queue', 'add', 'x');
  assert.equal(out.status, 2);
  assert.match(out.stderr, /burada Keel projesi yok/);
  assert.equal(keelCmd(home, 'help').status, 0);
}));

test('Windows: komut PATH üzerindeki klasöre yazılır; başkasının dosyası ezilmez', () => withHome((home) => {
  const npm = path.join(home, 'Roaming', 'npm');
  mkdirSync(npm, { recursive: true });
  writeFileSync(path.join(npm, 'keel.cmd'), 'baska program');
  const opts = { home, env: { APPDATA: path.join(home, 'Roaming'), PATH: npm }, platform: 'win32', setWinEnv: () => true, tools: ['claude'] };
  const r = install(keel, opts);
  assert.ok(existsSync(path.join(npm, 'keel.cmd')));
  assert.ok(!existsSync(path.join(home, '.local/bin/keel.cmd')));
  assert.ok(!r.actions.some((x) => x.kind === 'uyarı' && x.path === npm));
  uninstall(opts);
  assert.equal(readFileSync(path.join(npm, 'keel.cmd'), 'utf8'), 'baska program');
}));

test('Linux/macOS: başka programın keel ya da keel dosyası ezilmez ve silinmez', () => withHome((home) => {
  const f = path.join(home, '.local/bin/keel');
  mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(f, '#!/bin/sh\necho baska\n');
  install(keel, { ...unix(home), tools: ['claude'] });
  uninstall(unix(home));
  assert.equal(readFileSync(f, 'utf8'), '#!/bin/sh\necho baska\n');
}));

test('komutun yerine sonradan npm dosyası geçtiyse uninstall onu silmez', () => withHome((home) => {
  const f = path.join(home, '.local/bin/keel');
  install(keel, { ...unix(home), tools: ['claude'] });
  writeFileSync(f, '#!/bin/sh\nexec node "x/node_modules/keel-kit/scripts/keel.mjs" "$@"\n');
  install(keel, { ...unix(home), tools: ['claude'] });
  assert.ok(!JSON.parse(readFileSync(configPath(unix(home)), 'utf8')).shims.includes(f));
  uninstall(unix(home));
  assert.ok(existsSync(f));
}));

test('Türkçe ve özel karakterli keel klasöründe komut çalışır', () => withHome((home) => {
  const dir = path.join(home, "kıt şğ `x' &");
  for (const f of ['payload/payload.json', '.agents/VERSION', 'scripts/keel.mjs', 'skills/project-bootstrap/SKILL.md', 'skills/keel-kurulum/SKILL.md']) {
    mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    writeFileSync(path.join(dir, f), f === 'scripts/keel.mjs' ? "console.log('KEEL', ...process.argv.slice(2));" : readFileSync(path.join(keel, f)));
  }
  const win = process.platform === 'win32';
  const opts = { home, env: { APPDATA: path.join(home, 'Roaming'), HOME: home, PATH: '' }, platform: process.platform, setWinEnv: () => true, tools: ['claude'] };
  install(dir, opts);
  const bin = path.join(home, '.local/bin');
  if (win) assert.equal(spawnSync(`"${path.join(bin, 'keel.cmd')}" help "iki söz"`, { cwd: home, shell: true, encoding: 'utf8' }).stdout.trim(), 'KEEL help iki söz');
  const sh = spawnSync('sh', [path.join(bin, 'keel'), 'help', 'a'], { cwd: home, encoding: 'utf8' });
  if (!sh.error) assert.equal(sh.stdout.trim(), 'KEEL help a', sh.stderr);
  uninstall(opts);
  assert.ok(!existsSync(bin) || !readdirSync(bin).length, 'geride dosya kalmaz');
}));

test('bozuk makine kaydı sessizce ezilmez: kopyası saklanır', () => withHome((home) => {
  const f = configPath(unix(home));
  mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(f, '{"committer": {"name": "Ad"');
  const r = install(keel, { ...unix(home), tools: ['claude'] });
  assert.ok(r.actions.some((x) => x.kind === 'uyarı' && x.path === `${f}.bozuk`));
  assert.equal(readFileSync(`${f}.bozuk`, 'utf8'), '{"committer": {"name": "Ad"');
}));

test('install yeniden koşunca makine kaydındaki commit kimliği ve diğer alanlar kalır', () => withHome((home) => {
  install(keel, { ...unix(home), tools: ['claude'] });
  const f = configPath(unix(home));
  const who = { name: 'Ad Soyad', email: 'ad@example.com' };
  writeFileSync(f, JSON.stringify({ ...JSON.parse(readFileSync(f, 'utf8')), committer: who, gizli: { adlar: ['x-proje'] } }));
  install(keel, { ...unix(home), tools: ['claude'] });
  const cfg = JSON.parse(readFileSync(f, 'utf8'));
  assert.deepEqual(cfg.committer, who);
  assert.deepEqual(cfg.gizli, { adlar: ['x-proje'] });
}));

test('proje Keel’i makine kurulumunun yapılandırmasından bulur', () => withHome((home) => {
  const project = path.join(home, 'p');
  mkdirSync(project);
  writeFileSync(path.join(project, 'agent.config.json'), JSON.stringify({ kind: 'project', sourceKeel: path.join(home, 'yok') }));
  const env = { HOME: home, PATH: '' };
  assert.equal(findKeel(project, env), null);
  // Yapılandırma bu platformun yerinde aranır (Windows'ta APPDATA yoksa ~/AppData/Roaming).
  install(keel, { home, env, platform: process.platform, tools: ['claude'], noEnv: true, noShim: true });
  assert.equal(findKeel(project, env), keel);
}));

test('npx önbelleğindeki keel kalıcı klasöre kopyalanır, yeni sürüm eskisinin yerine geçer', () => withHome((home) => {
  const fake = (dir, version) => {
    for (const f of ['scripts/keel.mjs', 'payload/payload.json']) { mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); writeFileSync(path.join(dir, f), '{}'); }
    mkdirSync(path.join(dir, '.agents'), { recursive: true });
    writeFileSync(path.join(dir, '.agents/VERSION'), version + '\n');
    for (const s of ['project-bootstrap', 'keel-kurulum']) { mkdirSync(path.join(dir, 'skills', s), { recursive: true }); writeFileSync(path.join(dir, 'skills', s, 'SKILL.md'), `---\nname: ${s}\n---\nnode scripts/keel.mjs open\n`); }
  };
  const npx1 = path.join(home, 'cache/_npx/a/node_modules/agent-env-setup');
  fake(npx1, '1.0.0');
  const r = install(npx1, { ...unix(home), tools: ['claude'], noEnv: true });
  const stable = path.join(home, '.keel');
  assert.equal(r.keelDir, stable);
  assert.equal(readFileSync(path.join(stable, '.agents/VERSION'), 'utf8').trim(), '1.0.0');
  assert.match(readFileSync(path.join(home, '.claude/skills/keel-kurulum/SKILL.md'), 'utf8'), new RegExp(`node "${stable.split(path.sep).join('/')}/scripts/keel\\.mjs" open`));
  const npx2 = path.join(home, 'cache/_npx/b/node_modules/agent-env-setup');
  fake(npx2, '1.1.0');
  install(npx2, { ...unix(home), tools: ['claude'], noEnv: true });
  assert.equal(readFileSync(path.join(stable, '.agents/VERSION'), 'utf8').trim(), '1.1.0');
}));

test('npm paketi hazır: sürüm Keel’le aynı, bin var, kendiliğinden çalışan kurulum betiği yok', () => {
  const pkg = JSON.parse(readFileSync(path.join(keel, 'package.json'), 'utf8'));
  assert.equal(pkg.version, readFileSync(path.join(keel, '.agents/VERSION'), 'utf8').trim());
  assert.equal(pkg.name, 'keel-kit');
  assert.ok(pkg.bin.keel && pkg.bin.keel, 'keel komutu ve eski keel komutu');
  for (const bin of Object.values(pkg.bin)) assert.ok(existsSync(path.join(keel, bin)));
  assert.match(readFileSync(path.join(keel, pkg.bin.keel), 'utf8'), /^#!\/usr\/bin\/env node/);
  for (const hook of ['preinstall', 'install', 'postinstall', 'prepare']) assert.equal(pkg.scripts?.[hook], undefined, hook);
  assert.ok(pkg.files.includes('!.agents/user-profile.md'), 'kişisel profil pakete girmez');
});

test('install/uninstall bilinmeyen bayrak ve konumsal argümanda hiçbir şey yazmadan çıkış 2 verir', async () => {
  const { spawnSync } = await import('node:child_process');
  const cli = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'keel.mjs');
  const home = mkdtempSync(path.join(os.tmpdir(), 'keel-inst-flag-'));
  try {
    const env = { ...process.env, HOME: home, USERPROFILE: home, APPDATA: path.join(home, 'AppData'), XDG_CONFIG_HOME: path.join(home, '.config') };
    for (const args of [['install', '--status'], ['install', 'status'], ['uninstall', '--force']]) {
      const r = spawnSync(process.execPath, [cli, ...args], { env, encoding: 'utf8' });
      assert.equal(r.status, 2, args.join(' '));
      assert.match(r.stderr, /bilinmeyen argüman/);
    }
    assert.ok(!existsSync(path.join(home, 'AppData')) && !existsSync(path.join(home, '.claude')), 'hiçbir şey yazılmadı');
  } finally { rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});

test('Keel geçişi: eski adlı kabuk bloğu yenisiyle değişir, eski yapılandırma ve AGENT_KIT_DIR hâlâ okunur', () => withHome((home) => {
  writeFileSync(path.join(home, '.bashrc'), 'export X=1\n# >>> agent-env-setup >>>\nexport AGENT_KIT_DIR="/eski"\n# <<< agent-env-setup <<<\n');
  install(keel, { ...unix(home), tools: ['claude'], noShim: true });
  const rc = readFileSync(path.join(home, '.bashrc'), 'utf8');
  assert.ok(!rc.includes('# >>> agent-env-setup') && !rc.includes('"/eski"'), rc);
  assert.equal((rc.match(/# >>> keel >>>/g) ?? []).length, 1);
  // Yalnız eski yapılandırma varsa o okunur (eski kurulum, yeni keel).
  rmSync(configPath(unix(home)), { force: true });
  assert.equal(readConfig({ ...unix(home) }).keelDir, keel);
  const project = path.join(home, 'p');
  mkdirSync(project);
  writeFileSync(path.join(project, 'agent.config.json'), JSON.stringify({ kind: 'project', sourceKeel: path.join(home, 'yok') }));
  assert.equal(findKeel(project, { AGENT_KIT_DIR: keel }), keel, 'eski ortam değişkeni');
  assert.equal(findKeel(project, { KEEL_HOME: keel, AGENT_KIT_DIR: path.join(home, 'yok') }), keel, 'yeni ortam değişkeni önce');
}));

test('install --list: bulunan araç ve skill durumu; hiçbir şey yazmaz', () => withHome((home) => {
  const state = (id) => installed(keel, unix(home)).tools.find((t) => t.id === id).skills;
  assert.equal(state('claude'), 'yok');
  assert.ok(!existsSync(path.join(home, '.claude')));
  install(keel, { ...unix(home), tools: ['claude'] });
  assert.equal(state('claude'), 'güncel'); assert.equal(state('kiro'), 'yok');
  writeFileSync(path.join(home, '.claude/skills/keel-kurulum/SKILL.md'), 'eski');
  assert.equal(state('claude'), 'eski');
}));

test('README install örneklerindeki bayraklar CLI\'da tanımlı', () => {
  const allowed = readFileSync(path.join(keel, 'scripts/keel.mjs'), 'utf8').match(/INSTALL_FLAGS = \[([^\]]+)\]/)[1];
  for (const f of ['README.md', 'README.en.md', 'skills/keel-kurulum/SKILL.md']) {
    for (const line of readFileSync(path.join(keel, f), 'utf8').matchAll(/keel\.mjs install ([^`\n]*)/g)) for (const m of line[1].split('uninstall')[0].matchAll(/--([a-z][\w-]*)/g)) assert.ok(allowed.includes(`'${m[1]}'`), `${f}: --${m[1]}`);
  }
});

test('hook: kapıları açık projede Node yoksa commit durur, kapalıysa geçer', { skip: process.platform === 'win32' && !process.env.MSYSTEM && 'sh yok' }, () => withHome((home) => {
  const sh = (...a) => spawnSync('sh', a, { cwd: home, encoding: 'utf8' });
  spawnSync('git', ['init', '-q', home]);
  writeFileSync(path.join(home, 'msg'), 'feat: x\n');
  const run = (enforce) => {
    writeFileSync(path.join(home, 'agent.config.json'), JSON.stringify({ sdlc: { enforce } }, null, 2));
    // Node'u gizle: `command -v node` başarısız olsun, geri kalan komutlar çalışsın.
    const hook = path.join(keel, '.githooks/commit-msg').split(path.sep).join('/');
    return sh('-c', `command() { [ "$2" = node ] && return 1; builtin command "$@" 2>/dev/null; }; set -- msg; . "${hook}"`);
  };
  const r = run(true); assert.equal(r.status, 1, r.stdout + r.stderr); assert.match(r.stdout, /Node bulunamadi/);
  assert.equal(run(false).status, 0);
}));
