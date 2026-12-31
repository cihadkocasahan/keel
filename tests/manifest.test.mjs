// manifest.test.mjs — yük haritası ve keel kilidi (ADR 0016, dilim 1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildManifest, liteBytes, loadPayload, pathRewrites, rewritePaths, sha256 } from '../scripts/lib/manifest.mjs';
import { createLock, lockProject, lockStatus, readLock, validateLock, writeLock, LOCK_PATH } from '../scripts/lib/lock.mjs';

function put(root, rel, text) {
  const abs = path.join(root, rel);
  mkdirSync(path.dirname(abs), { recursive: true });
  writeFileSync(abs, text);
}

function fixtureKeel() {
  const keel = mkdtempSync(path.join(os.tmpdir(), 'keel-'));
  put(keel, 'payload/payload.json', JSON.stringify({
    schema: 2,
    lite: {
      files: { '.agents/bin/a.ps1': 'scripts/a.ps1', '.agents/workflows/flow.md': '.agents/workflows/flow.md', '.agents/bin/missing.ps1': 'scripts/missing.ps1' },
      seed: { '.agents/claims.md': '.agents/claims.md' },
    },
    full: { dirs: ['.agents', 'scripts', 'payload'], files: ['.gitignore'] },
    local: '^\\.agents/(claims\\.md|sessions\\.json)$',
  }));
  put(keel, '.agents/VERSION', '1.2.3\n');
  put(keel, 'scripts/a.ps1', 'Write-Host a\n');
  put(keel, '.agents/workflows/flow.md', '# Akış\n\nortak\n<!-- @profile:full -->\nyalnız full\n<!-- @end-profile -->\nson\n');
  put(keel, '.agents/claims.md', '# claims\n');
  put(keel, '.agents/sessions.json', '{}');
  put(keel, '.gitignore', 'node_modules/\n');
  return keel;
}

function copyLite(keel, project) {
  const m = buildManifest(keel, { profile: 'lite', git: false });
  const rewrites = pathRewrites(loadPayload(keel));
  for (const [rel, f] of Object.entries(m.files)) put(project, rel, liteBytes(path.join(keel, f.source ?? rel), rewrites));
  put(project, 'agent.config.json', JSON.stringify({ kind: 'project', name: 'Deneme', slug: 'deneme', stack: 'py', profile: 'lite' }));
}

test('lite manifest: sıralı, eksik dosya atlanır, profil bölümü hash öncesi çıkarılır, seed ayrı', () => {
  const keel = fixtureKeel();
  try {
    const m = buildManifest(keel, { profile: 'lite', git: false });
    assert.deepEqual(Object.keys(m.files), ['.agents/bin/a.ps1', '.agents/claims.md', '.agents/workflows/flow.md']);
    assert.equal(m.files['.agents/bin/a.ps1'].source, 'scripts/a.ps1');
    assert.equal(m.keel.version, '1.2.3');
    assert.equal(m.files['.agents/claims.md'].owner, 'seed');
    assert.equal(m.files['.agents/claims.md'].source, '.agents/claims.md');
    const stripped = '# Akış\n\nortak\nson\n';
    assert.equal(liteBytes(path.join(keel, '.agents/workflows/flow.md')).toString('utf8'), stripped);
    assert.equal(m.files['.agents/workflows/flow.md'].sha256, sha256(Buffer.from(stripped)));
    assert.deepEqual(buildManifest(keel, { profile: 'lite', git: false }), m, 'aynı girdi aynı manifest');
  } finally { rmSync(keel, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});

test('full manifest: klasörler gezilir, yerel dosyalar (sessions, claims) dışarıda, profil bölümü korunur', () => {
  const keel = fixtureKeel();
  try {
    const m = buildManifest(keel, { profile: 'full', git: false });
    const keys = Object.keys(m.files);
    assert.ok(keys.includes('.gitignore') && keys.includes('payload/payload.json'));
    assert.ok(!keys.includes('.agents/sessions.json') && !keys.includes('.agents/claims.md'));
    assert.equal(m.files['.agents/workflows/flow.md'].sha256, sha256(readFileSync(path.join(keel, '.agents/workflows/flow.md'))));
  } finally { rmSync(keel, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});

test('kilit: biçim denetimi kötü girdiyi reddeder', () => {
  assert.ok(validateLock(null).length);
  const bad = { schema: 2, keel: { name: '', version: 'x' }, profile: 'mid', files: { '../dışarı': { sha256: 'z', owner: 'biri' } } };
  const errs = validateLock(bad).join(' | ');
  for (const part of ['schema', 'keel.name', 'SemVer', 'profile', 'proje dışı', 'sha256', 'owner']) assert.match(errs, new RegExp(part));
});

test('lockProject: birebir aynıysa yazar; status elle değişikliği ve yokluğu bulur, seed değişikliğini saymaz', () => {
  const keel = fixtureKeel();
  const project = mkdtempSync(path.join(os.tmpdir(), 'proj-'));
  try {
    copyLite(keel, project);
    const r = lockProject(keel, project);
    assert.equal(r.ok, true);
    const lock = readLock(project);
    assert.deepEqual(validateLock(lock), []);
    assert.deepEqual(lock.answers, { name: 'Deneme', slug: 'deneme', stack: 'py' });
    assert.ok(!('dirty' in lock.keel));
    assert.ok(lockStatus(project, lock).every((e) => e.state === 'clean'));

    appendFileSync(path.join(project, '.agents/bin/a.ps1'), '# elle\n');
    appendFileSync(path.join(project, '.agents/claims.md'), 'proje notu\n');
    rmSync(path.join(project, '.agents/workflows/flow.md'));
    const drift = lockStatus(project, lock).filter((e) => e.state !== 'clean');
    assert.deepEqual(drift.map((e) => `${e.path}:${e.state}`).sort(), ['.agents/bin/a.ps1:modified', '.agents/workflows/flow.md:missing']);

    // Uyuşmazlık varken kilit yeniden yazılmaz: dosyanın kökeni bilinmiyor.
    const again = lockProject(keel, project);
    assert.equal(again.ok, false);
    assert.equal(again.mismatches.length, 2);
  } finally {
    rmSync(keel, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    rmSync(project, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
});

test('writeLock geçersiz kilidi diske yazmaz', () => {
  const project = mkdtempSync(path.join(os.tmpdir(), 'proj-'));
  try {
    const manifest = { keel: { name: 'k', version: '1.0.0', commit: null }, profile: 'lite', files: { 'a.txt': { sha256: 'kısa', owner: 'keel' } } };
    assert.throws(() => writeLock(project, createLock(manifest)), /kilit geçersiz/);
    assert.equal(readLock(project), null);
    assert.equal(LOCK_PATH, '.agents/keel.lock.json');
  } finally { rmSync(project, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});

test('yük şeması 2: eski dizi biçimi reddedilir', () => {
  const keel = mkdtempSync(path.join(os.tmpdir(), 'keel-'));
  try {
    put(keel, 'payload/payload.json', JSON.stringify({ schema: 1, lite: { files: ['scripts/a.ps1'] }, full: { dirs: [] } }));
    assert.throws(() => loadPayload(keel), /schema 2/);
  } finally { rmSync(keel, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});

test('yol çevirisi: proje komutları .agents/bin olur, keel deposunu gösteren yollar kalır', () => {
  const rw = pathRewrites({ lite: { files: { '.agents/bin/keel.mjs': 'scripts/keel.mjs', '.agents/bin/verify.ps1': 'scripts/verify.ps1', '.agents/bin/lib/util.mjs': 'scripts/lib/util.mjs' } } });
  const cases = [
    ['node scripts/keel.mjs open', 'node .agents/bin/keel.mjs open'],
    ['.\\scripts\\verify.ps1 -Strict', '.\\.agents\\bin\\verify.ps1 -Strict'],
    ['./scripts/lib/other.mjs', './.agents/bin/lib/other.mjs'],
    ['`scripts/verify.ps1`', '`.agents/bin/verify.ps1`'],
    ['node <keel>/scripts/keel.mjs init', 'node <keel>/scripts/keel.mjs init'],
    ['$env:AGENT_KIT_DIR\\scripts\\verify.ps1', '$env:AGENT_KIT_DIR\\scripts\\verify.ps1'],
    ['projects/a/scripts/keel.mjs', 'projects/a/scripts/keel.mjs'],
    ['myscripts/keel.mjs', 'myscripts/keel.mjs'],
  ];
  for (const [input, want] of cases) assert.equal(rewritePaths(input, rw), want, input);
});

test('gerçek payload: reorganizasyon sonrası tüm kaynak ve hedef yollar geçerli', () => {
  const keelRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const payload = JSON.parse(readFileSync(path.join(keelRoot, 'payload', 'payload.json'), 'utf8'));
  const files = payload.lite.files;
  for (const [rel, src] of Object.entries(files)) assert.ok(existsSync(path.join(keelRoot, src)), `lite.files kaynağı yok: ${rel} <- ${src}`);
  for (const [t, s] of Object.entries(payload.lite.seed ?? {})) assert.ok(existsSync(path.join(keelRoot, s)), `seed kaynağı yok: ${t} <- ${s}`);
  for (const dir of payload.full.dirs ?? []) assert.ok(existsSync(path.join(keelRoot, dir)), `full.dirs yok: ${dir}`);
  for (const rel of payload.full.files ?? []) assert.ok(existsSync(path.join(keelRoot, rel)), `full.files yok: ${rel}`);
  for (const [old, nw] of Object.entries(payload.lite.retired ?? {})) {
    if (nw !== null) assert.ok(nw in files, `retired hedefi lite.files'ta yok: ${old} -> ${nw}`);
  }
  for (const t of Object.keys(payload.lite.rewriteOnly ?? {})) {
    assert.ok(t in files, `rewriteOnly hedefi geçerli proje yolu değil: ${t}`);
  }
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
