// yeni-surum.test.mjs — yeni Keel sürümü uyarısı (ADR 0047): günde bir bakış, sessiz hata, kapatma.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { newRelease } from '../scripts/lib/version-check.mjs';

test('yeni etiket uyarı verir; ikinci bakış uzak depoya gitmez; ulaşılamayan depo sessizdir', () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-surum-'));
  const git = (d, ...a) => { const r = spawnSync('git', ['-C', d, '-c', 'user.name=Deneme Kisi', '-c', 'user.email=kisi@ornek.com', ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); };
  try {
    const far = path.join(tmp, 'uzak'), keel = path.join(tmp, 'keel');
    for (const d of [far, keel]) { mkdirSync(d); git(d, 'init', '-q'); }
    git(far, 'commit', '-q', '--allow-empty', '-m', 'x');
    for (const t of ['v0.9.0', 'v0.10.0', 'v0.11.0-rc1', 'baska']) git(far, 'tag', t);
    mkdirSync(path.join(keel, '.agents')); writeFileSync(path.join(keel, '.agents/VERSION'), '0.9.0\n');
    git(keel, 'remote', 'add', 'origin', far);
    const env = { ...process.env, KEEL_CONFIG: path.join(tmp, 'cfg/config.json'), KEEL_SURUM_KONTROL: '1' };
    assert.equal(newRelease(keel, { env: { ...env, KEEL_SURUM_KONTROL: '0' } }), null);
    assert.equal(newRelease(keel, { env: { ...env, KEEL_SURUM_KONTROL: undefined, CI: 'true' } }), null, 'CI kendiliğinden kapalı');
    const now = Date.now();
    assert.deepEqual(newRelease(keel, { env, now }), { from: '0.9.0', to: '0.10.0' });
    git(far, 'tag', 'v0.12.0');
    assert.equal(newRelease(keel, { env, now: now + 1000 }).to, '0.10.0', 'aynı gün yeniden bakmaz');
    assert.equal(newRelease(keel, { env, now: now + 25 * 3600e3 }).to, '0.12.0');
    const ic = path.join(keel, 'ic'); mkdirSync(path.join(ic, '.agents'), { recursive: true }); writeFileSync(path.join(ic, '.agents/VERSION'), '0.1.0\n');
    assert.equal(newRelease(ic, { env: { ...env, KEEL_CONFIG: path.join(tmp, 'cfg2/config.json') }, now }), null, 'başka deponun içindeki kopya o deponun etiketini almaz');
    git(keel, 'remote', 'set-url', 'origin', path.join(tmp, 'yok'));
    assert.equal(newRelease(keel, { env, now: now + 60 * 3600e3 }).to, '0.12.0', 'ulaşılamazsa bilinen sürüm kalır');
    writeFileSync(path.join(keel, '.agents/VERSION'), '0.12.0\n');
    assert.equal(newRelease(keel, { env, now: now + 60 * 3600e3 }), null, 'güncel Keel’de uyarı yok');
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});
