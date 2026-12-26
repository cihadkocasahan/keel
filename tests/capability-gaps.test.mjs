// bosluk.test.mjs — eksik denetimi (ADR 0044): her alanın her hücresi dayanak ya da gerekçe yazar; dayanaklar gerçektir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BAGLAR } from '../scripts/lib/command-bindings.mjs';
import { DESTEK, gapRows, runBosluk } from '../scripts/lib/capability-gaps.mjs';
import { loadCapabilities, saveCapabilities } from '../scripts/lib/capabilities.mjs';
import { AREAS } from '../scripts/lib/capability.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('her yetenek alanının satırı tam; yazılmamış hücre yok; olmayan alan yok', () => {
  assert.deepEqual(Object.keys(DESTEK).sort(), Object.keys(AREAS).sort());
  assert.deepEqual(gapRows(keel).filter((r) => r.durum === 'eksik'), []);
});

test('dayanak gösterilen komut ve dosya gerçekten var', () => {
  for (const r of gapRows(keel).filter((x) => x.durum === 'var')) {
    assert.equal(r.not.split('`').length % 2, 1, `${r.alan}.${r.sutun}: kapanmamış kod işareti, başvuru denetlenmez`);
    for (const [, ref] of r.not.matchAll(/`([^`]+)`/g)) {
      const cmd = /^keel\.mjs ([\w-]+)/.exec(ref)?.[1];
      assert.ok(cmd ? BAGLAR[cmd] : existsSync(path.join(keel, ref)), `${r.alan}.${r.sutun}: ${ref} yok`);
    }
  }
});

test('ürünün eklediği alan satırını yazana kadar eksik görünür', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'keel-bosluk-'));
  try {
    mkdirSync(path.join(root, '.agents'));
    const save = (o) => writeFileSync(path.join(root, '.agents/capabilities.json'), JSON.stringify({ schema: 1, entries: [], ekAlanlar: { ses: 'sesli yanıt' }, ...o }));
    save({});
    const out = [];
    assert.equal(runBosluk({ root, log: (x) => out.push(x) }), 2);
    assert.match(out.join('\n'), /ses: .*GEREKÇE YAZILMAMIŞ/);
    save({ destek: { ses: { uret: 'elle', denet: 'elle', dene: 'yok: ölçüt yok', tasi: 'yok: ürüne özel', arac: 'hepsi' } } });
    saveCapabilities(root, loadCapabilities(root)); // başka komut kaydı yazınca satır kaybolmaz
    assert.equal(runBosluk({ root, log: () => {} }), 0);
  } finally { rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});
