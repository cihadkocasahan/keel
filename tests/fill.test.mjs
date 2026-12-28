// fill.test.mjs — şema motoru (ask + fill) Node'da: anchor blokları, satır içi alanlar, çoklu çıktı,
// önceki cevaplar, zorunlu soru işareti. PowerShell sürümüyle 14 şemada bayt bayt aynı çıktıyı verdiği
// taşıma sırasında ölçüldü; bu testler o davranışı sabitler.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { fill, fillText, setBlock } from '../scripts/lib/fill.mjs';
import { ask } from '../scripts/lib/ask.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const quiet = { log: () => {}, warn: () => {} };

function sandbox(fn) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'keel-fill-'));
  mkdirSync(path.join(root, '.agents/schemas'), { recursive: true });
  mkdirSync(path.join(root, 'templates'), { recursive: true });
  writeFileSync(path.join(root, 'templates/a.md'), '# {{ANS:NAME}}\r\n<!-- @id:BODY @required:true -->\r\n(doldurulacak)\r\n<!-- @end -->\r\n<!-- @id:BODY_X -->\r\nx\r\n<!-- @end -->\r\n');
  writeFileSync(path.join(root, 'templates/b.md'), 'B: {{ANS:NAME}} / {{ANS:NAME}}\n');
  writeFileSync(path.join(root, '.agents/schemas/two.json'), JSON.stringify({ id: 'two', title: 'İki', outputs: [
    { template: 'templates/a.md', output: 'A.md' }, { template: 'templates/b.md', output: 'docs/B.md' }],
    questions: [{ id: 'NAME', prompt: 'Ad', type: 'text', required: true }, { id: 'BODY', prompt: 'Gövde', type: 'multiline', default: 'varsayılan' },
      { id: 'DATE', prompt: 'Tarih', type: 'date' }] }));
  return Promise.resolve(fn(root)).finally(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
}

process.env.KEEL_DELEGATED ??= '1'; // testler motor kökünü doğrudan çalıştırır (eski kit.mjs shim'i)
test('setBlock yalnız tam anahtarı doldurur, işaretleri korur; fillText her satır içi alanı değiştirir', () => {
  const t = '<!-- @id:BODY_X -->\r\nx\r\n<!-- @end -->\r\n<!-- @id:BODY @required:true -->\r\neski\r\n<!-- @end -->';
  assert.equal(setBlock(t, 'BODY', 'yeni  \n'), '<!-- @id:BODY_X -->\r\nx\r\n<!-- @end -->\r\n<!-- @id:BODY @required:true -->\r\nyeni\r\n<!-- @end -->');
  const r = fillText('{{ANS:A}} ve {{ANS:A}}', { A: 'x' });
  assert.equal(r.text, 'x ve x');
  assert.equal(r.inline, 1);
});

test('ask etkileşimsiz: varsayılan, bugünün tarihi, zorunlu boş soruya [?] işareti; önceki cevap korunur', () => sandbox(async (root) => {
  const now = new Date(2026, 0, 5);
  const r = await ask(root, 'two', { nonInteractive: true, now, ...quiet });
  assert.deepEqual(r.answers, { NAME: '[?] NAME — cevap bekliyor', BODY: 'varsayılan', DATE: '2026-01-05' });
  assert.equal(r.marks, 1);
  writeFileSync(r.file, JSON.stringify({ NAME: 'Proje' }));
  assert.equal((await ask(root, 'two', { nonInteractive: true, now, ...quiet })).answers.NAME, 'Proje');
  assert.equal((await ask(root, 'two', { nonInteractive: true, force: true, now, ...quiet })).answers.NAME, '[?] NAME — cevap bekliyor');
}));

test('ask etkileşimli: çok satırlı cevap CRLF ile birleşir, boş giriş varsayılanı alır', () => sandbox(async (root) => {
  const inputs = ['Proje', 'ilk', 'ikinci', '', ''];
  const r = await ask(root, 'two', { prompt: async () => inputs.shift() ?? '', now: new Date(2026, 1, 2), ...quiet });
  assert.deepEqual(r.answers, { NAME: 'Proje', BODY: 'ilk\r\nikinci', DATE: '2026-02-02' });
}));

test('fill çoklu çıktı üretir, --only ile seçer; --out tek şablon ister', () => sandbox(async (root) => {
  writeFileSync(path.join(root, '.answers.json'), JSON.stringify({ NAME: 'Ad', BODY: 'gövde' }));
  const r = fill(root, 'two', { answers: '.answers.json', ...quiet });
  assert.deepEqual(r.written, ['A.md', 'docs/B.md']);
  assert.equal(readFileSync(path.join(root, 'A.md'), 'utf8'), '# Ad\r\n<!-- @id:BODY @required:true -->\r\ngövde\r\n<!-- @end -->\r\n<!-- @id:BODY_X -->\r\nx\r\n<!-- @end -->\r\n');
  assert.equal(readFileSync(path.join(root, 'docs/B.md'), 'utf8'), 'B: Ad / Ad\n');
  rmSync(path.join(root, 'A.md'));
  assert.deepEqual(fill(root, 'two', { answers: '.answers.json', only: ['./docs\\b.md'], ...quiet }).written, ['docs/B.md']);
  assert.ok(!existsSync(path.join(root, 'A.md')));
  assert.throws(() => fill(root, 'two', { answers: '.answers.json', out: 'x.md', ...quiet }), /template/);
  assert.throws(() => fill(root, 'yok', { ...quiet }), /Şema bulunamadı/);
}));

test('keel.mjs ask + fill: Keel’in kendi şemasıyla uçtan uca (adr)', () => sandbox((tmp) => {
  const answers = path.join(tmp, 'adr.json');
  const out = path.join(tmp, 'adr.md');
  const a = spawnSync(process.execPath, [path.join(keel, 'scripts/keel.mjs'), 'ask', 'adr', '--non-interactive', '--answers', answers], { encoding: 'utf8' });
  assert.equal(a.status, 0, a.stderr);
  const f = spawnSync(process.execPath, [path.join(keel, 'scripts/keel.mjs'), 'fill', 'adr', '--answers', answers, '--out', out], { encoding: 'utf8' });
  assert.equal(f.status, 0, f.stderr);
  assert.match(readFileSync(out, 'utf8'), /<!-- @id:DECISION @required:true -->/);
}));
