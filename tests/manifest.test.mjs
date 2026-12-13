// manifest.test.mjs — yük haritası ve kit kilidi (ADR 0016, dilim 1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildManifest, liteBytes, loadPayload, pathRewrites, rewritePaths, sha256 } from '../scripts/lib/manifest.mjs';
import { createLock, lockProject, lockStatus, readLock, validateLock, writeLock, LOCK_PATH } from '../scripts/lib/lock.mjs';

function put(root, rel, text) {
  const abs = path.join(root, rel);
  mkdirSync(path.dirname(abs), { recursive: true });
  writeFileSync(abs, text);
}

function fixtureKit() {
  const kit = mkdtempSync(path.join(os.tmpdir(), 'kit-'));
  put(kit, 'payload/payload.json', JSON.stringify({
    schema: 2,
    lite: {
      files: { '.agents/bin/a.ps1': 'scripts/a.ps1', '.agents/workflows/flow.md': '.agents/workflows/flow.md', '.agents/bin/missing.ps1': 'scripts/missing.ps1' },
      seed: { '.agents/claims.md': '.agents/claims.md' },
    },
    full: { dirs: ['.agents', 'scripts', 'payload'], files: ['.gitignore'] },
    local: '^\\.agents/(claims\\.md|sessions\\.json)$',
  }));
  put(kit, '.agents/VERSION', '1.2.3\n');
  put(kit, 'scripts/a.ps1', 'Write-Host a\n');
  put(kit, '.agents/workflows/flow.md', '# Akış\n\nortak\n<!-- @profile:full -->\nyalnız full\n<!-- @end-profile -->\nson\n');
  put(kit, '.agents/claims.md', '# claims\n');
  put(kit, '.agents/sessions.json', '{}');
  put(kit, '.gitignore', 'node_modules/\n');
  return kit;
}

function copyLite(kit, project) {
  const m = buildManifest(kit, { profile: 'lite', git: false });
  const rewrites = pathRewrites(loadPayload(kit));
  for (const [rel, f] of Object.entries(m.files)) put(project, rel, liteBytes(path.join(kit, f.source ?? rel), rewrites));
  put(project, 'agent.config.json', JSON.stringify({ kind: 'project', name: 'Deneme', slug: 'deneme', stack: 'py', profile: 'lite' }));
}

test('lite manifest: sıralı, eksik dosya atlanır, profil bölümü hash öncesi çıkarılır, seed ayrı', () => {
  const kit = fixtureKit();
  try {
    const m = buildManifest(kit, { profile: 'lite', git: false });
    assert.deepEqual(Object.keys(m.files), ['.agents/bin/a.ps1', '.agents/claims.md', '.agents/workflows/flow.md']);
    assert.equal(m.files['.agents/bin/a.ps1'].source, 'scripts/a.ps1');
    assert.equal(m.kit.version, '1.2.3');
    assert.equal(m.files['.agents/claims.md'].owner, 'seed');
    assert.equal(m.files['.agents/claims.md'].source, '.agents/claims.md');
    const stripped = '# Akış\n\nortak\nson\n';
    assert.equal(liteBytes(path.join(kit, '.agents/workflows/flow.md')).toString('utf8'), stripped);
    assert.equal(m.files['.agents/workflows/flow.md'].sha256, sha256(Buffer.from(stripped)));
    assert.deepEqual(buildManifest(kit, { profile: 'lite', git: false }), m, 'aynı girdi aynı manifest');
  } finally { rmSync(kit, { recursive: true, force: true }); }
});

test('full manifest: klasörler gezilir, yerel dosyalar (sessions, claims) dışarıda, profil bölümü korunur', () => {
  const kit = fixtureKit();
  try {
    const m = buildManifest(kit, { profile: 'full', git: false });
    const keys = Object.keys(m.files);
    assert.ok(keys.includes('.gitignore') && keys.includes('payload/payload.json'));
    assert.ok(!keys.includes('.agents/sessions.json') && !keys.includes('.agents/claims.md'));
    assert.equal(m.files['.agents/workflows/flow.md'].sha256, sha256(readFileSync(path.join(kit, '.agents/workflows/flow.md'))));
  } finally { rmSync(kit, { recursive: true, force: true }); }
});

test('kilit: biçim denetimi kötü girdiyi reddeder', () => {
  assert.ok(validateLock(null).length);
  const bad = { schema: 2, kit: { name: '', version: 'x' }, profile: 'mid', files: { '../dışarı': { sha256: 'z', owner: 'biri' } } };
  const errs = validateLock(bad).join(' | ');
  for (const part of ['schema', 'kit.name', 'SemVer', 'profile', 'proje dışı', 'sha256', 'owner']) assert.match(errs, new RegExp(part));
});

test('lockProject: birebir aynıysa yazar; status elle değişikliği ve yokluğu bulur, seed değişikliğini saymaz', () => {
  const kit = fixtureKit();
  const project = mkdtempSync(path.join(os.tmpdir(), 'proj-'));
  try {
    copyLite(kit, project);
    const r = lockProject(kit, project);
    assert.equal(r.ok, true);
    const lock = readLock(project);
    assert.deepEqual(validateLock(lock), []);
    assert.deepEqual(lock.answers, { name: 'Deneme', slug: 'deneme', stack: 'py' });
    assert.ok(!('dirty' in lock.kit));
    assert.ok(lockStatus(project, lock).every((e) => e.state === 'clean'));

    appendFileSync(path.join(project, '.agents/bin/a.ps1'), '# elle\n');
    appendFileSync(path.join(project, '.agents/claims.md'), 'proje notu\n');
    rmSync(path.join(project, '.agents/workflows/flow.md'));
    const drift = lockStatus(project, lock).filter((e) => e.state !== 'clean');
    assert.deepEqual(drift.map((e) => `${e.path}:${e.state}`).sort(), ['.agents/bin/a.ps1:modified', '.agents/workflows/flow.md:missing']);

    // Uyuşmazlık varken kilit yeniden yazılmaz: dosyanın kökeni bilinmiyor.
    const again = lockProject(kit, project);
    assert.equal(again.ok, false);
    assert.equal(again.mismatches.length, 2);
  } finally {
    rmSync(kit, { recursive: true, force: true });
    rmSync(project, { recursive: true, force: true });
  }
});

test('writeLock geçersiz kilidi diske yazmaz', () => {
  const project = mkdtempSync(path.join(os.tmpdir(), 'proj-'));
  try {
    const manifest = { kit: { name: 'k', version: '1.0.0', commit: null }, profile: 'lite', files: { 'a.txt': { sha256: 'kısa', owner: 'kit' } } };
    assert.throws(() => writeLock(project, createLock(manifest)), /kilit geçersiz/);
    assert.equal(readLock(project), null);
    assert.equal(LOCK_PATH, '.agents/kit.lock.json');
  } finally { rmSync(project, { recursive: true, force: true }); }
});

test('yük şeması 2: eski dizi biçimi reddedilir', () => {
  const kit = mkdtempSync(path.join(os.tmpdir(), 'kit-'));
  try {
    put(kit, 'payload/payload.json', JSON.stringify({ schema: 1, lite: { files: ['scripts/a.ps1'] }, full: { dirs: [] } }));
    assert.throws(() => loadPayload(kit), /schema 2/);
  } finally { rmSync(kit, { recursive: true, force: true }); }
});

test('yol çevirisi: proje komutları .agents/bin olur, kit deposunu gösteren yollar kalır', () => {
  const rw = pathRewrites({ lite: { files: { '.agents/bin/kit.mjs': 'scripts/kit.mjs', '.agents/bin/verify.ps1': 'scripts/verify.ps1', '.agents/bin/lib/util.mjs': 'scripts/lib/util.mjs' } } });
  const cases = [
    ['node scripts/kit.mjs open', 'node .agents/bin/kit.mjs open'],
    ['.\\scripts\\verify.ps1 -Strict', '.\\.agents\\bin\\verify.ps1 -Strict'],
    ['./scripts/lib/other.mjs', './.agents/bin/lib/other.mjs'],
    ['`scripts/verify.ps1`', '`.agents/bin/verify.ps1`'],
    ['node <kit>/scripts/kit.mjs init', 'node <kit>/scripts/kit.mjs init'],
    ['$env:AGENT_KIT_DIR\\scripts\\verify.ps1', '$env:AGENT_KIT_DIR\\scripts\\verify.ps1'],
    ['projects/a/scripts/kit.mjs', 'projects/a/scripts/kit.mjs'],
    ['myscripts/kit.mjs', 'myscripts/kit.mjs'],
  ];
  for (const [input, want] of cases) assert.equal(rewritePaths(input, rw), want, input);
});

test('satır sonu farkı içerik farkı sayılmaz: hashFields + sameContent', async () => {
  const { hashFields, sameContent } = await import('../scripts/lib/manifest.mjs');
  const crlf = Buffer.from('a\r\nb\r\n'), lf = Buffer.from('a\nb\n'), mixed = Buffer.from('a\r\nb\n');
  const e = hashFields(crlf);
  assert.ok(e.lf && e.lf !== e.sha256, 'CRLF kaynakta lf alanı yazılır');
  assert.equal(hashFields(lf).lf, undefined, 'LF kaynakta lf alanı gereksiz');
  assert.ok(sameContent(lf, e), 'LF kopya CRLF kilidiyle aynı içerik');
  assert.ok(sameContent(crlf, hashFields(lf)), 'CRLF kopya LF kilidiyle aynı içerik');
  assert.ok(sameContent(lf, hashFields(mixed)), 'karışık kaynak LF kopyayla eşleşir');
  assert.ok(!sameContent(Buffer.from('a\nc\n'), e), 'gerçek içerik farkı yakalanır');
  assert.ok(sameContent(lf, { sha256: e.sha256 }), 'lf alanı olmayan eski CRLF kilidi de eşleşir');
  const bin = Buffer.from([0, 13, 10, 1]);
  assert.equal(hashFields(bin).lf, undefined, 'ikili dosyaya dokunulmaz');
});
