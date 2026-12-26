// araclar.test.mjs — isteğe bağlı hazır araçlar (ADR 0051): tablo tam, dış aracı kullanıcı seçer, kapı doğurmaz.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chooseTool, IHTIYAC, toolRows } from '../scripts/lib/suggested-tools.mjs';

test('her ihtiyaçta Keel yolu, her araçta lisans yazılı', () => {
  for (const [id, x] of Object.entries(IHTIYAC)) {
    assert.ok(x.ne && x.keel, id);
    for (const t of [x.oneri, ...x.diger].filter(Boolean)) assert.ok(t.ad && /^(MIT|ISC|Apache-2\.0|BSD-2-Clause)$/.test(t.lisans), `${id}: ${t.ad}`);
  }
});

test('ajan dış araç seçemez; kullanıcı kendi aracını, Keel yolunu ya da hiçbirini seçer', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'keel-arac-'));
  try {
    writeFileSync(path.join(root, 'agent.config.json'), '{"kind":"project"}');
    assert.match(chooseTool(root, 'sir-tarama', { deger: 'gitleaks', why: 'x', by: 'agent' }), /kullanıcı seçer/);
    assert.equal(chooseTool(root, 'sir-tarama', { deger: 'keel', why: 'küçük proje', by: 'agent' }), '');
    assert.equal(chooseTool(root, 'sir-tarama', { deger: 'kendi-aracim', why: 'şirket kuralı', by: 'user' }), '');
    assert.match(chooseTool(root, 'yok-boyle', { deger: 'x', why: 'y', by: 'user' }), /bilinmeyen/);
    const r = toolRows(root, { has: (k) => k === 'gitleaks' }).find((x) => x.id === 'sir-tarama');
    assert.deepEqual([r.secim.deger, r.kurulu], ['kendi-aracim', ['gitleaks']]);
  } finally { rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});
