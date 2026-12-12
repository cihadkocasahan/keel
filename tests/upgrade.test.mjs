// upgrade.test.mjs — kit.mjs upgrade karar tablosu, yönetilen blok, göçler (ADR 0016, dilim 3).
// Küçük bir fikstür kit iki sürümde kurulur: 1.0.0 ile projeye yazılır, 1.1.0'a yükseltilir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildManifest, liteBytes, loadPayload, pathRewrites } from '../scripts/lib/manifest.mjs';
import { lockProject, readLock } from '../scripts/lib/lock.mjs';
import { KIT_BEGIN, KIT_END } from '../scripts/lib/block.mjs';
import { planUpgrade, semverCmp, upgradeProject } from '../scripts/lib/upgrade.mjs';

const realKit = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function put(root, rel, text) {
  const abs = path.join(root, rel);
  mkdirSync(path.dirname(abs), { recursive: true });
  writeFileSync(abs, text);
}
const read = (root, rel) => readFileSync(path.join(root, rel), 'utf8');

function writeKit(kit, version, files, { seed = {}, block = 'Kit kuralı v1', migrations = {} } = {}) {
  rmSync(kit, { recursive: true, force: true });
  const map = Object.fromEntries(Object.keys(files).map((src) => [src.replace(/^scripts\//, '.agents/bin/'), src]));
  put(kit, 'payload/payload.json', JSON.stringify({
    schema: 2,
    lite: { files: map, seed: Object.fromEntries(Object.keys(seed).map((p) => [p, p])) },
    full: { dirs: [], files: [] },
    local: '^$',
  }));
  put(kit, 'payload/lite/agents-block.md.tpl', block + '\n');
  put(kit, '.agents/VERSION', version + '\n');
  put(kit, 'agent.config.json', JSON.stringify({ kind: 'kit', name: 'fikstur', slug: 'fikstur' }));
  for (const [rel, text] of Object.entries({ ...files, ...seed })) put(kit, rel, text);
  for (const [v, src] of Object.entries(migrations)) put(kit, `migrations/${v}.mjs`, src);
}

function installProject(kit, project) {
  const m = buildManifest(kit, { profile: 'lite', git: false });
  const rw = pathRewrites(loadPayload(kit));
  for (const [rel, f] of Object.entries(m.files)) put(project, rel, liteBytes(path.join(kit, f.source ?? rel), rw));
  put(project, 'agent.config.json', JSON.stringify({ kind: 'project', name: 'P', slug: 'p', profile: 'lite', kitVersion: m.kit.version, history: [] }, null, 2));
  put(project, 'AGENTS.md', `# P\n\nProje satırı.\n\n${KIT_BEGIN}\nKit kuralı v1\n${KIT_END}\n\nSon satır.\n`);
  const r = lockProject(kit, project, { profile: 'lite' });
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
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'kit-up-'));
  const kit = path.join(tmp, 'kit');
  const project = path.join(tmp, 'proje');
  const v1 = {
    'scripts/a.ps1': 'a v1\n',
    'scripts/b.ps1': 'b v1\n',
    'scripts/eski.ps1': 'eski v1\n',
    'scripts/lib/tek.mjs': 'tek v1\n',
    'scripts/elle-silinen.ps1': 'x v1\n',
  };
  writeKit(kit, '1.0.0', v1, { seed: { '.agents/claims.md': '# claims v1\n' } });
  installProject(kit, project);
  return Promise.resolve(fn({ tmp, kit, project, v1 })).finally(() => rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
}

const v2Files = {
  'scripts/a.ps1': 'a v2\n',
  'scripts/b.ps1': 'b v2\n',
  'scripts/yeni.ps1': 'yeni v2\n',
  // eski.ps1, lib/tek.mjs ve elle-silinen.ps1 kitten kalktı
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

test('karar tablosu: ekle, güncelle, kit-new, sil, koru; seed ve blok; göç bir kez', () => withFixture(async ({ kit, project }) => {
  put(project, '.agents/bin/b.ps1', 'b elle\n');
  put(project, '.agents/bin/elle-silinen.ps1', 'x elle\n');
  put(project, '.agents/claims.md', '# claims proje notu\n');
  writeKit(kit, '1.1.0', v2Files, {
    seed: { '.agents/claims.md': '# claims v2\n', '.agents/yeni-seed.md': 'seed v2\n' },
    block: 'Kit kuralı v2',
    migrations: { '1.0.0': migration.replace('işaret', 'eski'), '1.1.0': migration, '1.2.0': migration.replace('işaret', 'gelecek') },
  });

  const plan = await upgradeProject(kit, project, { dryRun: false, git: false });
  const by = Object.fromEntries(plan.actions.map((a) => [a.path, a.action]));
  assert.equal(by['.agents/bin/a.ps1'], 'update');
  assert.equal(by['.agents/bin/b.ps1'], 'kit-new');
  assert.equal(by['.agents/bin/yeni.ps1'], 'add');
  assert.equal(by['.agents/bin/eski.ps1'], 'remove');
  assert.equal(by['.agents/bin/lib/tek.mjs'], 'remove');
  assert.equal(by['.agents/bin/elle-silinen.ps1'], 'keep');
  assert.equal(by['.agents/yeni-seed.md'], 'add');
  assert.equal(by['.agents/claims.md'], undefined, 'var olan seed projenindir');
  assert.equal(by['AGENTS.md'], 'block');
  assert.deepEqual(plan.migrations.map((m) => m.version), ['1.1.0'], 'yalnız kilitten sonraki ve kite kadar olan göç');
  assert.deepEqual(plan.manual.map((m) => m.path).sort(), ['.agents/bin/b.ps1', '.agents/bin/elle-silinen.ps1']);

  assert.equal(read(project, '.agents/bin/a.ps1'), 'a v2\n');
  assert.equal(read(project, '.agents/bin/b.ps1'), 'b elle\n', 'elle değişen ezilmez');
  assert.equal(read(project, '.agents/bin/b.ps1.kit-new'), 'b v2\n');
  assert.equal(read(project, '.agents/bin/yeni.ps1'), 'yeni v2\n');
  assert.ok(!existsSync(path.join(project, '.agents/bin/eski.ps1')));
  assert.ok(!existsSync(path.join(project, '.agents/bin/lib')), 'boş klasör kalkar');
  assert.equal(read(project, '.agents/bin/elle-silinen.ps1'), 'x elle\n');
  assert.equal(read(project, '.agents/claims.md'), '# claims proje notu\n');
  assert.equal(read(project, 'AGENTS.md'), `# P\n\nProje satırı.\n\n${KIT_BEGIN}\nKit kuralı v2\n${KIT_END}\n\nSon satır.\n`);
  assert.equal(read(project, 'goc.txt'), 'çalıştı\n');

  const lock = readLock(project);
  assert.equal(lock.kit.version, '1.1.0');
  assert.ok(lock.files['.agents/bin/elle-silinen.ps1'], 'korunan dosya kilitte kalır');
  assert.ok(!lock.files['.agents/bin/eski.ps1']);
  const card = JSON.parse(read(project, 'agent.config.json'));
  assert.equal(card.kitVersion, '1.1.0');
  assert.deepEqual(card.history.at(-1).action, 'upgrade');
  assert.equal(card.history.at(-1).from, '1.0.0');

  // İkinci çalıştırma: göç yok, yalnız manual satırları açık kalır.
  const again = await upgradeProject(kit, project, { dryRun: false, git: false });
  assert.deepEqual(again.migrations, []);
  assert.deepEqual(again.actions.map((a) => a.action).sort(), ['keep', 'kit-new']);
  assert.equal(read(project, 'goc.txt'), 'çalıştı\n', 'göç tekrar çalışmaz');
}));

test('--dry-run hiçbir dosyaya dokunmaz', () => withFixture(async ({ kit, project }) => {
  writeKit(kit, '1.1.0', v2Files, { block: 'Kit kuralı v2', migrations: { '1.1.0': migration } });
  const before = snapshot(project);
  const plan = await upgradeProject(kit, project, { dryRun: true, git: false });
  assert.ok(plan.actions.length > 0);
  assert.deepEqual(plan.migrations[0].changes, ['goc.txt']);
  assert.deepEqual(snapshot(project), before);
}));

test('ret: kilit yok 1, geri sürüm 2, hedef kit 2; blok yoksa manual', () => withFixture(async ({ tmp, kit, project }) => {
  const bare = path.join(tmp, 'bos');
  mkdirSync(bare);
  await assert.rejects(planUpgrade(kit, bare, { git: false }), (e) => e.exitCode === 1 && /adopt/.test(e.message));
  writeKit(kit, '0.9.0', v2Files);
  await assert.rejects(planUpgrade(kit, project, { git: false }), (e) => e.exitCode === 2 && /geri sürüm/.test(e.message));
  writeKit(kit, '1.0.0', v2Files);
  await assert.rejects(planUpgrade(kit, kit, { git: false }), (e) => e.exitCode === 2);
  writeFileSync(path.join(project, 'AGENTS.md'), '# Bloksuz\n');
  const plan = await planUpgrade(kit, project, { git: false });
  assert.ok(plan.manual.some((m) => m.path === 'AGENTS.md' && /yönetilen blok/.test(m.reason)));
}));

test('kit.mjs upgrade CLI: gerçek kitle kurulan proje güncel; --json plan verir', () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'kit-up-cli-'));
  try {
    const project = path.join(tmp, 'p');
    const cli = (...a) => spawnSync(process.execPath, [path.join(realKit, 'scripts/kit.mjs'), ...a], { encoding: 'utf8' });
    assert.equal(cli('init', 'P', '--path', project, '--stack', 'generic').status, 0);
    const r = cli('upgrade', project, '--json');
    assert.equal(r.status, 0, r.stderr);
    const plan = JSON.parse(r.stdout);
    assert.deepEqual(plan.actions, []);
    assert.deepEqual(plan.manual, []);
    assert.equal(plan.from.version, plan.to.version);
    assert.equal(cli('upgrade').status, 2);
    assert.equal(cli('upgrade', path.join(tmp, 'yok')).status, 2);
    assert.ok(statSync(path.join(project, '.agents/kit.lock.json')).isFile());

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
