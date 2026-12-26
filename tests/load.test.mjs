// yuk.test.mjs — oturum başı yük (ADR 0048): sınır, açılış satırı, kısa çıktı bütçesi.
import './isolate.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initProject } from '../scripts/lib/init.mjs';
import { LIMITS, loadLine, startLoad } from '../scripts/lib/load.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('Keel’in kendi yükü sınır içinde', () => {
  assert.equal(loadLine(startLoad(keel)), '');
});

test('taze ürün: yük küçük, denetim komutları yeşilde kısa; CONTEXT şişince açılış söyler', () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-yuk-'));
  const root = path.join(tmp, 'p');
  const run = (...a) => { const r = spawnSync(process.execPath, [path.join(root, '.agents/bin/keel.mjs'), ...a], { cwd: root, encoding: 'utf8', input: '' }); return r.stdout + r.stderr; };
  try {
    initProject(keel, { name: 'Yuk Deneme', target: root, stack: 'generic', log: () => {} });
    const l = startLoad(root);
    assert.ok(l.toplam < 24 * 1024, `oturum başı yük ${l.toplam} bayt`);
    for (const c of ['verify', 'queue', 'doc-check', 'yuk', 'status', 'kimlik']) assert.ok(Buffer.byteLength(run(c)) < 1024, `${c} çıktısı 1 KB'ı aşıyor`);
    assert.ok(Buffer.byteLength(run('open', '--task', 'x')) < 4096);
    assert.ok(!run('open').includes('Başlangıç yükü'), 'sınır içindeyken satır yok');
    assert.ok(Buffer.byteLength(run('help')) < 5000);
    assert.match(run('help', 'checkpoint'), /--files-from/);
    assert.ok(Buffer.byteLength(run('help', '--tam')) > 9000);
    writeFileSync(path.join(root, 'CONTEXT.md'), 'x'.repeat(LIMITS['CONTEXT.md'] + 1));
    assert.match(run('open'), /Başlangıç yükü: CONTEXT\.md 16\.0 KB/);
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});
