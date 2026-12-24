// adr.test.mjs — keel.mjs adr: sıradaki numara, şablondan yeni ADR, docs/adr/README.md listesi (scripts/lib/adr.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initProject } from '../scripts/lib/init.mjs';
import { adrIndexState, listAdrs, nextAdrNumber } from '../scripts/lib/adr.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function withProject(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-adr-'));
  const root = path.join(tmp, 'p');
  try {
    initProject(keel, { name: 'ADR Deneme', target: root, stack: 'generic', log: () => {} });
    const run = (...a) => spawnSync(process.execPath, [path.join(root, '.agents/bin/keel.mjs'), 'adr', ...a], { cwd: root, encoding: 'utf8' });
    return fn(root, run);
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

test('adr: boş projede 0001; new numarayı verir, şablondan yazar, listeyi yeniler', () => withProject((root, run) => {
  assert.equal(run('next').stdout.trim(), '0001');
  assert.equal(run('index', '--check').status, 0, 'taze proje listesi güncel');
  assert.equal(run('new').status, 2, 'başlıksız ADR yok');

  writeFileSync(path.join(root, 'cevap.json'), JSON.stringify({ CONTEXT: 'Bağlam metni', DECISION: 'Karar metni', ALTERNATIVES: 'Alternatif', CONSEQUENCES: 'Sonuç', NUMBER: '9999' }));
  const r = run('new', '--title', 'Veritabanı seçimi', '--answers', 'cevap.json');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const adr = readFileSync(path.join(root, 'docs/adr/0001-veritabani-secimi.md'), 'utf8');
  assert.match(adr, /^# ADR 0001 — Veritabanı seçimi$/m, 'numara cevaptan değil komuttan');
  assert.match(adr, /- \*\*Durum:\*\* Önerildi/);
  assert.match(adr, /Karar metni/);
  assert.match(readFileSync(path.join(root, 'docs/adr/README.md'), 'utf8'), /- \[ADR 0001 — Veritabanı seçimi\]\(0001-veritabani-secimi\.md\) · Önerildi/);

  const r2 = run('new', '--title', 'İkinci', '--status', 'Kabul edildi');
  assert.equal(r2.status, 0, r2.stdout + r2.stderr);
  assert.match(r2.stdout, /doldurulacak/, 'cevapsız bölüm söylenir');
  assert.deepEqual(listAdrs(root).map((a) => [a.no, a.status]), [['0001', 'Önerildi'], ['0002', 'Kabul edildi']]);
  assert.equal(nextAdrNumber(root), '0003');
  assert.equal(run('index', '--check').status, 0);
}));

test('adr index: elle eklenen ADR listeyi bayatlatır; index onarır, işaret dışındaki metin korunur', () => withProject((root, run) => {
  const readme = path.join(root, 'docs/adr/README.md');
  writeFileSync(readme, readFileSync(readme, 'utf8').replace('# Mimari', 'Proje notu.\n\n# Mimari'));
  writeFileSync(path.join(root, 'docs/adr/0001-elle.md'), '# ADR 0001 — Elle yazılan\n\n- **Durum:** Yerini aldı; bkz. [ADR 0002](0002-x.md)\n');
  assert.equal(adrIndexState(root).stale, true);
  assert.equal(run('index', '--check').status, 1);
  assert.equal(run('index').status, 0);
  const text = readFileSync(readme, 'utf8');
  assert.match(text, /^Proje notu\./);
  assert.match(text, /- \[ADR 0001 — Elle yazılan\]\(0001-elle\.md\) · Yerini aldı\n/);
  assert.equal(run('index', '--check').status, 0);
  assert.match(run('list').stdout, /0001\s+Yerini aldı\s+Elle yazılan/);
}));
