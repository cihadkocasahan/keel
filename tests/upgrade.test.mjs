// upgrade.test.mjs — keel.mjs upgrade karar tablosu, yönetilen blok, göçler (ADR 0016, dilim 3).
// Küçük bir fikstür keel iki sürümde kurulur: 1.0.0 ile projeye yazılır, 1.1.0'a yükseltilir.
import './isolate.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildManifest, liteBytes, loadPayload, pathRewrites } from '../scripts/lib/manifest.mjs';
import { lockProject, readLock } from '../scripts/lib/lock.mjs';
import { KEEL_BEGIN, KEEL_END } from '../scripts/lib/block.mjs';
import { ARCHIVE_KEEP, planUpgrade, pruneUpgradeArchives, semverCmp, upgradeProject } from '../scripts/lib/upgrade.mjs';

const realKeel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function put(root, rel, text) {
  const abs = path.join(root, rel);
  mkdirSync(path.dirname(abs), { recursive: true });
  writeFileSync(abs, text);
}
const read = (root, rel) => readFileSync(path.join(root, rel), 'utf8');

function writeKeel(keel, version, files, { seed = {}, block = 'Keel kuralı v1', migrations = {} } = {}) {
  rmSync(keel, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  const map = Object.fromEntries(Object.keys(files).map((src) => [src.replace(/^scripts\//, '.agents/bin/'), src]));
  put(keel, 'payload/payload.json', JSON.stringify({
    schema: 2,
    lite: { files: map, seed: Object.fromEntries(Object.keys(seed).map((p) => [p, p])) },
    full: { dirs: [], files: [] },
    local: '^$',
  }));
  put(keel, 'payload/lite/agents-block.md.tpl', block + '\n');
  put(keel, '.agents/VERSION', version + '\n');
  put(keel, 'agent.config.json', JSON.stringify({ kind: 'keel', name: 'fikstur', slug: 'fikstur' }));
  for (const [rel, text] of Object.entries({ ...files, ...seed })) put(keel, rel, text);
  for (const [v, src] of Object.entries(migrations)) put(keel, `migrations/${v}.mjs`, src);
}

function installProject(keel, project) {
  const m = buildManifest(keel, { profile: 'lite', git: false });
  const rw = pathRewrites(loadPayload(keel));
  for (const [rel, f] of Object.entries(m.files)) put(project, rel, liteBytes(path.join(keel, f.source ?? rel), rw));
  put(project, 'agent.config.json', JSON.stringify({ kind: 'project', name: 'P', slug: 'p', profile: 'lite', keelVersion: m.keel.version, history: [] }, null, 2));
  put(project, 'AGENTS.md', `# P\n\nProje satırı.\n\n${KEEL_BEGIN}\nKeel kuralı v1\n${KEEL_END}\n\nSon satır.\n`);
  const r = lockProject(keel, project, { profile: 'lite' });
  assert.equal(r.ok, true, JSON.stringify(r.mismatches));
}

function snapshot(root) {
  const out = {};
  const walk = (abs, rel) => {
    for (const e of readdirSync(abs, { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(path.join(abs, e.name), r);
      else out[r] = readFileSync(path.join(abs, e.name), 'utf8');
    }
  };
  walk(root, '');
  return out;
}

function withFixture(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-up-'));
  const keel = path.join(tmp, 'keel');
  const project = path.join(tmp, 'proje');
  const v1 = {
    'scripts/a.ps1': 'a v1\n',
    'scripts/b.ps1': 'b v1\n',
    'scripts/eski.ps1': 'eski v1\n',
    'scripts/lib/tek.mjs': 'tek v1\n',
    'scripts/elle-silinen.ps1': 'x v1\n',
  };
  writeKeel(keel, '1.0.0', v1, { seed: { '.agents/claims.md': '# claims v1\n' } });
  installProject(keel, project);
  return Promise.resolve(fn({ tmp, keel, project, v1 })).finally(() => rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
}

const v2Files = {
  'scripts/a.ps1': 'a v2\n',
  'scripts/b.ps1': 'b v2\n',
  'scripts/yeni.ps1': 'yeni v2\n',
  // eski.ps1, lib/tek.mjs ve elle-silinen.ps1 Keel’den kalktı
};
const migration = `import { appendFileSync } from 'node:fs';
import path from 'node:path';
export const description = 'işaret dosyası';
export function after({ target, dryRun }) {
  if (!dryRun) appendFileSync(path.join(target, 'goc.txt'), 'çalıştı\\n');
  return ['goc.txt'];
}
`;

test('semver karşılaştırması', () => {
  assert.equal(semverCmp('0.35.0', '0.34.9'), 1);
  assert.equal(semverCmp('1.0.0', '1.0.0'), 0);
  assert.equal(semverCmp('1.0.0-rc.1', '1.0.0'), -1);
  assert.equal(semverCmp('0.9.0', '0.10.0'), -1);
});

test('karar tablosu: ekle, güncelle, ez+arşiv, arşive; seed ve blok; göç bir kez; hiçbir şey silinmez', () => withFixture(async ({ keel, project }) => {
  put(project, '.agents/bin/b.ps1', 'b elle\n');
  put(project, '.agents/bin/elle-silinen.ps1', 'x elle\n');
  put(project, '.agents/claims.md', '# claims proje notu\n');
  writeKeel(keel, '1.1.0', v2Files, {
    seed: { '.agents/claims.md': '# claims v2\n', '.agents/yeni-seed.md': 'seed v2\n' },
    block: 'Keel kuralı v2',
    migrations: { '1.0.0': migration.replace('işaret', 'eski'), '1.1.0': migration, '1.2.0': migration.replace('işaret', 'gelecek') },
  });

  const plan = await upgradeProject(keel, project, { dryRun: false, git: false });
  const by = Object.fromEntries(plan.actions.map((a) => [a.path, a.action]));
  assert.equal(by['.agents/bin/a.ps1'], 'update');
  assert.equal(by['.agents/bin/b.ps1'], 'replace');
  assert.equal(by['.agents/bin/yeni.ps1'], 'add');
  assert.equal(by['.agents/bin/eski.ps1'], 'retire');
  assert.equal(by['.agents/bin/lib/tek.mjs'], 'retire');
  assert.equal(by['.agents/bin/elle-silinen.ps1'], 'retire');
  assert.match(plan.archive, /^\.agentwork\/archive\/\d{8}-\d{6}-1\.0\.0-to-1\.1\.0$/);
  assert.equal(by['.agents/yeni-seed.md'], 'add');
  assert.equal(by['.agents/claims.md'], undefined, 'var olan seed projenindir');
  assert.equal(by['AGENTS.md'], 'block');
  assert.deepEqual(plan.migrations.map((m) => m.version), ['1.1.0'], 'yalnız kilitten sonraki ve Keel’e kadar olan göç');
  assert.deepEqual(plan.manual.map((m) => m.path).sort(), ['.agents/bin/b.ps1', '.agents/bin/elle-silinen.ps1']);

  assert.equal(read(project, '.agents/bin/a.ps1'), 'a v2\n');
  assert.equal(read(project, '.agents/bin/b.ps1'), 'b v2\n', 'elle değişen ezilir');
  assert.equal(read(project, `${plan.archive}/.agents/bin/b.ps1`), 'b elle\n', 'proje sürümü arşivde');
  assert.ok(!existsSync(path.join(project, '.agents/bin/b.ps1.keel-new')), '.keel-new yazılmaz');
  assert.equal(read(project, '.agents/bin/yeni.ps1'), 'yeni v2\n');
  assert.ok(!existsSync(path.join(project, '.agents/bin/eski.ps1')));
  assert.ok(!existsSync(path.join(project, '.agents/bin/lib')), 'boş klasör kalkar');
  assert.ok(!existsSync(path.join(project, `${plan.archive}/.agents/bin/eski.ps1`)), 'el değmemiş kalkan dosya arşivlenmeden silinir');
  assert.ok(!existsSync(path.join(project, `${plan.archive}/.agents/bin/lib/tek.mjs`)));
  assert.ok(!existsSync(path.join(project, '.agents/bin/elle-silinen.ps1')));
  assert.equal(read(project, `${plan.archive}/.agents/bin/elle-silinen.ps1`), 'x elle\n');
  const list = read(project, `${plan.archive}/ARCHIVE.md`);
  for (const f of ['b.ps1', 'elle-silinen.ps1']) assert.ok(list.includes(f), `ARCHIVE.md ${f} satırı`);
  for (const f of ['eski.ps1', 'tek.mjs']) assert.ok(!list.includes(f), `el değmemiş ${f} arşiv listesine girmez`);
  assert.ok(existsSync(path.join(project, '.agentwork/README.md')), 'çalışma alanı açıklaması yazılır');
  assert.equal(read(project, '.agents/claims.md'), '# claims proje notu\n');
  assert.equal(read(project, 'AGENTS.md'), `# P\n\nProje satırı.\n\n${KEEL_BEGIN}\nKeel kuralı v2\n${KEEL_END}\n\nSon satır.\n`);
  assert.equal(read(project, 'goc.txt'), 'çalıştı\n');

  const lock = readLock(project);
  assert.equal(lock.keel.version, '1.1.0');
  assert.ok(!lock.files['.agents/bin/elle-silinen.ps1'], 'arşive giden dosya kilitten düşer');
  assert.ok(!lock.files['.agents/bin/eski.ps1']);
  const card = JSON.parse(read(project, 'agent.config.json'));
  assert.equal(card.keelVersion, '1.1.0');
  assert.deepEqual(card.history.at(-1).action, 'upgrade');
  assert.equal(card.history.at(-1).from, '1.0.0');

  // İkinci çalıştırma: göç yok, yapılacak iş yok.
  const again = await upgradeProject(keel, project, { dryRun: false, git: false });
  assert.deepEqual(again.migrations, []);
  assert.deepEqual(again.actions, []);
  assert.deepEqual(again.manual, []);
  assert.equal(read(project, 'goc.txt'), 'çalıştı\n', 'göç tekrar çalışmaz');
}));

test('arşiv budama: en fazla son ARCHIVE_KEEP (3) yükseltme arşivi tutulur, özel klasörlere dokunulmaz', () => withFixture(async ({ project }) => {
  const names = [
    '20261220-100000-0.50.0-to-0.51.0',
    '20261221-100000-0.51.0-to-0.52.0',
    '20261222-100000-0.52.0-to-0.53.0',
    '20261223-100000-0.53.0-to-0.54.0',
    '20261224-100000-0.54.0-to-0.55.0',
  ];
  for (const n of [...names, 'legacy-zwork']) put(project, `.agentwork/archive/${n}/ARCHIVE.md`, 'x\n');

  const dry = pruneUpgradeArchives(project, { dryRun: true });
  assert.equal(ARCHIVE_KEEP, 3);
  assert.deepEqual(dry, [
    '.agentwork/archive/20261221-100000-0.51.0-to-0.52.0',
    '.agentwork/archive/20261220-100000-0.50.0-to-0.51.0',
  ]);
  assert.ok(existsSync(path.join(project, '.agentwork/archive/20261220-100000-0.50.0-to-0.51.0')));

  const pruned = pruneUpgradeArchives(project);
  assert.deepEqual(pruned, dry);
  for (const keep of names.slice(2)) assert.ok(existsSync(path.join(project, `.agentwork/archive/${keep}`)), `korunur: ${keep}`);
  for (const old of names.slice(0, 2)) assert.ok(!existsSync(path.join(project, `.agentwork/archive/${old}`)), `silinir: ${old}`);
  assert.ok(existsSync(path.join(project, '.agentwork/archive/legacy-zwork')), 'zaman damgasız özel arşiv korunur');
}));

test('--dry-run hiçbir dosyaya dokunmaz', () => withFixture(async ({ keel, project }) => {
  writeKeel(keel, '1.1.0', v2Files, { block: 'Keel kuralı v2', migrations: { '1.1.0': migration } });
  const before = snapshot(project);
  const plan = await upgradeProject(keel, project, { dryRun: true, git: false });
  assert.ok(plan.actions.length > 0);
  assert.deepEqual(plan.migrations[0].changes, ['goc.txt']);
  assert.deepEqual(snapshot(project), before);
}));

test('ret: kilit yok 1, geri sürüm 2, hedef keel 2; blok yoksa manual', () => withFixture(async ({ tmp, keel, project }) => {
  const bare = path.join(tmp, 'bos');
  mkdirSync(bare);
  await assert.rejects(planUpgrade(keel, bare, { git: false }), (e) => e.exitCode === 1 && /adopt/.test(e.message));
  writeKeel(keel, '0.9.0', v2Files);
  await assert.rejects(planUpgrade(keel, project, { git: false }), (e) => e.exitCode === 2 && /geri sürüm/.test(e.message));
  writeKeel(keel, '1.0.0', v2Files);
  await assert.rejects(planUpgrade(keel, keel, { git: false }), (e) => e.exitCode === 2);
  writeFileSync(path.join(project, 'AGENTS.md'), '# Bloksuz\n');
  const plan = await planUpgrade(keel, project, { git: false });
  assert.ok(plan.manual.some((m) => m.path === 'AGENTS.md' && /yönetilen blok/.test(m.reason)));
}));

test('keel.mjs upgrade CLI: gerçek Keel’le kurulan proje güncel; --json plan verir', () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-up-cli-'));
  try {
    const project = path.join(tmp, 'p');
    const cli = (...a) => spawnSync(process.execPath, [path.join(realKeel, 'scripts/keel.mjs'), ...a], { encoding: 'utf8' });
    assert.equal(cli('init', 'P', '--path', project, '--stack', 'generic').status, 0);
    const r = cli('upgrade', project, '--json');
    assert.equal(r.status, 0, r.stderr);
    const plan = JSON.parse(r.stdout);
    assert.deepEqual(plan.actions, []);
    assert.deepEqual(plan.manual, []);
    assert.equal(plan.from.version, plan.to.version);
    assert.equal(cli('upgrade').status, 2);
    assert.equal(cli('upgrade', path.join(tmp, 'yok')).status, 2);
    assert.ok(statSync(path.join(project, '.agents/keel.lock.json')).isFile());

    // Eksik proje dokümanları (ADR 0024): plan gösterir, uygulama başlangıç metniyle ekler, var olana dokunmaz.
    for (const rel of ['CHANGELOG.md', 'README.md', 'docs/adr/README.md']) rmSync(path.join(project, rel));
    writeFileSync(path.join(project, 'CONTEXT.md'), readFileSync(path.join(project, 'CONTEXT.md'), 'utf8') + '\nproje notu\n');
    const dry = JSON.parse(cli('upgrade', project, '--dry-run', '--json').stdout);
    assert.deepEqual(dry.projectDocs.sort(), ['CHANGELOG.md', 'README.md', 'docs/adr/README.md']);
    const up = cli('upgrade', project);
    assert.match(up.stdout, /\[ekle\] README\.md \(proje dokümanı/);
    assert.match(readFileSync(path.join(project, 'CHANGELOG.md'), 'utf8'), /## \[Unreleased\]/);
    assert.match(readFileSync(path.join(project, 'README.md'), 'utf8'), /^# P\b/);
    assert.match(readFileSync(path.join(project, 'docs/adr/README.md'), 'utf8'), /adr:list:begin/);
    assert.match(readFileSync(path.join(project, 'CONTEXT.md'), 'utf8'), /proje notu/);
    assert.deepEqual(JSON.parse(cli('upgrade', project, '--dry-run', '--json').stdout).projectDocs, []);
    // Eski projenin işaretsiz ADR listesi: upgrade listeyi kendiliğinden üretir.
    writeFileSync(path.join(project, 'docs/adr/README.md'), '# ADR\n\nEl yazısı liste.\n');
    writeFileSync(path.join(project, 'docs/adr/0001-ilk-karar.md'), '# ADR 0001 — İlk karar\n\n- **Durum:** Kabul edildi\n');
    assert.equal(JSON.parse(cli('upgrade', project, '--dry-run', '--json').stdout).adrList, true);
    cli('upgrade', project);
    const adrReadme = readFileSync(path.join(project, 'docs/adr/README.md'), 'utf8');
    assert.match(adrReadme, /El yazısı liste\./);
    assert.match(adrReadme, /\[ADR 0001 — İlk karar\]\(0001-ilk-karar\.md\)/);
    assert.equal(JSON.parse(cli('upgrade', project, '--dry-run', '--json').stdout).adrList, false);
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});

test('eski yükseltmeden kalan .keel-new dosyası arşive toplanır', () => withFixture(async ({ keel, project }) => {
  put(project, '.agents/bin/a.ps1.keel-new', 'a eski keel-new\n');
  writeKeel(keel, '1.1.0', v2Files, { block: 'Keel kuralı v2' });
  const plan = await upgradeProject(keel, project, { dryRun: false, git: false });
  assert.ok(plan.actions.some((a) => a.path === '.agents/bin/a.ps1.keel-new' && a.action === 'retire'));
  assert.ok(!existsSync(path.join(project, '.agents/bin/a.ps1.keel-new')));
  assert.equal(read(project, `${plan.archive}/.agents/bin/a.ps1.keel-new`), 'a eski keel-new\n');
}));

test('Q-012: kirli yazma hedefi reddedilir; --allow-dirty önceki hali arşive alır', () => withFixture(async ({ keel, project }) => {
  const g = (...a) => spawnSync('git', ['-C', project, ...a], { encoding: 'utf8' });
  g('init', '-q');
  g('config', 'user.name', 't'); g('config', 'user.email', 't@t'); g('config', 'core.autocrlf', 'false');
  g('add', '-A'); g('commit', '-q', '-m', 'init');
  writeKeel(keel, '1.1.0', v2Files, { block: 'Keel kuralı v2' });
  put(project, '.agents/bin/a.ps1', 'a kirli\n'); // replace adayı + kirli
  writeFileSync(path.join(project, 'AGENTS.md'), read(project, 'AGENTS.md') + 'proje notu\n'); // blok dışı elle değişiklik → block + kirli
  put(project, 'notlar.txt', 'commit edilmeyecek not\n'); // kirli ama yazma hedefi değil

  const plan = await planUpgrade(keel, project, { git: false });
  assert.deepEqual(plan.dirtyWrite, ['.agents/bin/a.ps1', 'AGENTS.md']);

  await assert.rejects(upgradeProject(keel, project, { dryRun: false, git: false }),
    (e) => e.exitCode === 2 && /commit'lenmemiş/.test(e.message));
  assert.equal(read(project, '.agents/bin/a.ps1'), 'a kirli\n', 'ret sonrası dosya dokunulmadı');
  assert.match(read(project, 'AGENTS.md'), /proje notu/);

  // dry-run da planı gösterir, yazmaz
  const dry = await planUpgrade(keel, project, { git: false });
  assert.deepEqual(dry.dirtyWrite, plan.dirtyWrite);

  await upgradeProject(keel, project, { dryRun: false, git: false, allowDirty: true });
  assert.equal(read(project, '.agents/bin/a.ps1'), 'a v2\n');
  const archDir = readdirSync(path.join(project, '.agentwork/archive'))
    .filter((d) => d.includes('1.1.0')).sort().at(-1);
  assert.ok(archDir, 'yükseltme arşivi var');
  const once = read(project, `.agentwork/archive/${archDir}/oncesi/AGENTS.md`);
  assert.match(once, /proje notu/, 'kirli AGENTS.md önceki hali oncesi/ altında');
  assert.equal(read(project, `.agentwork/archive/${archDir}/.agents/bin/a.ps1`), 'a kirli\n', 'replace arşivi kirli hali tutar');
}));

test('0.43.0 göçü: .zwork/ içeriği .agentwork/ altına taşınır, çakışan ezilmez', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-zw-'));
  try {
    put(tmp, '.zwork/memory/notes.jsonl', 'eski not\n');
    put(tmp, '.zwork/ref/dump.txt', 'referans\n');
    put(tmp, '.agentwork/memory/notes.jsonl', 'yeni not\n');
    const mig = await import(new URL('../migrations/0.43.0.mjs', import.meta.url).href);
    assert.deepEqual(mig.before({ target: tmp, dryRun: true }), ['.zwork/ → .agentwork/']);
    assert.ok(existsSync(path.join(tmp, '.zwork')), 'dry-run dokunmaz');
    mig.before({ target: tmp, dryRun: false });
    assert.ok(!existsSync(path.join(tmp, '.zwork')), 'eski klasör kalkar');
    assert.equal(read(tmp, '.agentwork/ref/dump.txt'), 'referans\n');
    assert.equal(read(tmp, '.agentwork/memory/notes.jsonl'), 'yeni not\n', 'hedefteki ezilmez');
    assert.equal(read(tmp, '.agentwork/archive/legacy-zwork/memory/notes.jsonl'), 'eski not\n', 'çakışan eski arşivde');
    assert.ok(existsSync(path.join(tmp, '.agentwork/README.md')));
    assert.deepEqual(mig.before({ target: tmp, dryRun: false }), [], 'tekrar çalıştırılabilir');
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});

test('göçün künyeye yazdığı alan yükseltme sonunda kaybolmaz', () => withFixture(async ({ keel, project }) => {
  writeKeel(keel, '2.0.0', v2Files, { migrations: { '2.0.0': `import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
export function after({ target, dryRun }) {
  const f = path.join(target, 'agent.config.json');
  const c = JSON.parse(readFileSync(f, 'utf8'));
  if (!dryRun) writeFileSync(f, JSON.stringify({ ...c, sdlc: { enforce: true } }, null, 2));
  return ['agent.config.json'];
}
` } });
  await upgradeProject(keel, project, { dryRun: false, git: false });
  const card = JSON.parse(read(project, 'agent.config.json'));
  assert.equal(card.sdlc?.enforce, true);
  assert.equal(card.keelVersion, '2.0.0');
}));
