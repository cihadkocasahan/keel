// encoding.test.mjs — kodlama bütünlüğü (ADR 0030): dört bozulma türü, Markdown ters tırnak istisnası, temel çizgi,
// BOM düzeltmesi, verify R36 ve 0.45.0 göçü. Bozuk örnekler kaynakta durmasın diye çalışırken üretilir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASELINE_PATH, blocking, checkBuffer, fixBom, scanEncoding, writeBaseline } from '../scripts/lib/encoding.mjs';
import { verify } from '../scripts/lib/verify.mjs';
import { after as migrate } from '../migrations/0.45.0.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
function withTmp(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-enc-'));
  return Promise.resolve(fn(tmp)).finally(() => rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
}
const put = (root, rel, data) => { const f = path.join(root, rel); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, data); };
const doubleEncode = (s) => Buffer.from(Buffer.from(s, 'utf8').toString('latin1'), 'utf8');
const kinds = (rel, buf) => checkBuffer(rel, buf).map((f) => f.kind);
const BOM = Buffer.from([0xef, 0xbb, 0xbf]);

test('doğru Türkçe metin temiz; dört bozulma türü ayrı ayrı yakalanır', () => {
  assert.deepEqual(kinds('a.md', Buffer.from('Türkçe ğüşıöç İĞŞÜÖÇ — “tırnak” · ok →\n')), []);
  assert.deepEqual(kinds('a.txt', Buffer.from([0x54, 0xfc, 0x72, 0x6b, 0xe7, 0x65])), ['invalid-utf8']);
  assert.deepEqual(kinds('a.json', Buffer.from(`{"a":"T${String.fromCharCode(0xfffd)}rk"}`)), ['replacement']);
  for (const word of ['çalış', 'şık', 'ığdır', 'Öğün', 'İstanbul', 'Ü', 'Ğ', 'Ş', '—', '’', '·']) {
    assert.ok(kinds('a.md', doubleEncode(`x ${word} y`)).includes('mojibake'), word);
  }
  assert.deepEqual(kinds('a.ps1', Buffer.from('Write-Host "Türkçe"')), ['ps1-bom']);
  assert.deepEqual(kinds('a.ps1', Buffer.concat([BOM, Buffer.from('Write-Host "Türkçe"')])), []);
  assert.deepEqual(kinds('a.ps1', Buffer.from('Write-Host "ascii"')), [], 'yalnız ASCII .ps1 BOM istemez');
  assert.deepEqual(checkBuffer('a.json', Buffer.concat([BOM, Buffer.from('{}')])), [{ kind: 'bom', info: true }]);
  assert.deepEqual(kinds('a.bin', Buffer.from([0, 1, 2, 0xff])), [], 'ikili dosya atlanır');
});

test('Markdown ve .md.tpl ters tırnak içi taranmaz; düz metin taranır', () => {
  const bad = Buffer.from('ç', 'utf8').toString('latin1');
  assert.deepEqual(kinds('a.md', Buffer.from(`Örnek: \`${bad}\` bozulma`)), []);
  assert.deepEqual(kinds('a.md.tpl', Buffer.from(`Örnek: \`${bad}\``)), []);
  assert.deepEqual(kinds('a.md', Buffer.from(`\`\`\`\n${bad}\n\`\`\`\n`)), []);
  assert.deepEqual(kinds('a.mjs', Buffer.from(`// \`${bad}\``)), ['mojibake']);
});

test('tarama kapsamı: Delphi ve fikstür dosyaları dışarıda', () => withTmp((root) => {
  put(root, 'src/Unit1.pas', Buffer.from([0x54, 0xfc]));
  put(root, 'tests/fixtures/x.md', doubleEncode('çalış'));
  put(root, 'docs/a.md', doubleEncode('çalış'));
  const r = scanEncoding(root);
  assert.deepEqual(r.findings.map((f) => f.path), ['docs/a.md']);
}));

test('temel çizgi: eski borç sayılmaz, dosya değişince yeniden denetlenir', () => withTmp((root) => {
  put(root, 'docs/eski.md', doubleEncode('eski çalışma\nikinci'));
  assert.equal(blocking(scanEncoding(root).findings).length, 1);
  assert.equal(writeBaseline(root).count, 1);
  let r = scanEncoding(root);
  assert.equal(blocking(r.findings).length, 0);
  assert.equal(r.findings[0].baseline, true);
  put(root, 'docs/eski.md', Buffer.from(doubleEncode('eski çalışma\nikinci').toString('latin1').replace(/\n/g, '\r\n'), 'latin1'));
  assert.equal(blocking(scanEncoding(root).findings).length, 0, 'yalnız satır sonu değişen dosya hâlâ eski borç');
  put(root, 'docs/eski.md', Buffer.concat([doubleEncode('eski çalışma\nikinci'), Buffer.from('\nek')]));
  assert.equal(blocking(scanEncoding(root).findings).length, 1, 'değişen dosya borçtan çıkar');
  put(root, 'docs/yeni.md', doubleEncode('yeni şey'));
  assert.equal(blocking(scanEncoding(root).findings).length, 2);
}));

test('--fix-bom: .ps1 BOM alır, diğer metinden BOM kalkar, içerik aynı kalır', () => withTmp((root) => {
  put(root, 'a.ps1', 'Write-Host "Türkçe"\n');
  put(root, 'b.json', Buffer.concat([BOM, Buffer.from('{"a":1}\n')]));
  assert.equal(fixBom(root).length, 2);
  assert.deepEqual([...readFileSync(path.join(root, 'a.ps1')).subarray(0, 3)], [...BOM]);
  assert.equal(readFileSync(path.join(root, 'b.json'), 'utf8'), '{"a":1}\n');
  assert.equal(scanEncoding(root).findings.length, 0);
}));

test('verify R36: yeni bozulma FAIL, BOM bilgisi ve eski borç verify dışında', () => withTmp((root) => {
  put(root, '.agents/rules/audit.rules', 'R36\tFAIL\tencoding\t.\t\tKodlama bozuk\n');
  put(root, 'b.json', Buffer.concat([BOM, Buffer.from('{}')]));
  let res = verify(root);
  assert.equal(res.fail + res.warn, 0);
  put(root, 'docs/a.md', doubleEncode('çalış'));
  res = verify(root);
  assert.equal(res.fail, 1);
  assert.match(res.findings[0].message, /docs\/a\.md:1 — çift kodlanmış metin/);
  writeBaseline(root);
  assert.equal(verify(root).fail, 0);
}));

test('0.45.0 göçü: lite R36 + R33 yolu, var olan borç bir kez temel çizgiye; tekrar çalıştırılabilir', () => withTmp((root) => {
  const rules = path.join(root, '.agents/rules/audit.rules');
  mkdirSync(path.dirname(rules), { recursive: true });
  copyFileSync(path.join(keel, 'payload/lite/audit.rules.tpl'), rules);
  writeFileSync(rules, readFileSync(rules, 'utf8').split(/\r?\n/).filter((l) => !l.startsWith('R36\t')).map((l) => (l.startsWith('R33\t') ? l.replace(',.agents/encoding-baseline.json', '') : l)).join('\n'));
  put(root, 'docs/eski.md', doubleEncode('eski çalışma'));
  const ctx = { keelRoot: keel, target: root, dryRun: false, lock: { profile: 'lite' } };
  const dry = migrate({ ...ctx, dryRun: true });
  assert.equal(dry.length, 3);
  assert.equal(existsSync(path.join(root, BASELINE_PATH)), false, 'dry-run yazmaz');
  migrate(ctx);
  const text = readFileSync(rules, 'utf8');
  assert.match(text, /^R36\tFAIL\tencoding\t/m);
  assert.match(text, /^R33\t.*,\.agents\/encoding-baseline\.json/m);
  assert.ok(existsSync(path.join(root, BASELINE_PATH)));
  assert.equal(blocking(scanEncoding(root).findings).length, 0);
  assert.deepEqual(migrate(ctx), [], 'ikinci çalıştırma değişiklik yapmaz');
}));

test('keel: kök temiz, R36 kuralı ve lite yük listesi', () => {
  assert.deepEqual(blocking(scanEncoding(keel).findings).map((f) => f.path), []);
  assert.match(readFileSync(path.join(keel, '.agents/rules/audit.rules'), 'utf8'), /^R36\tFAIL\tencoding\t/m);
  assert.match(readFileSync(path.join(keel, 'payload/lite/audit.rules.tpl'), 'utf8'), /^R36\tFAIL\tencoding\t/m);
  const payload = JSON.parse(readFileSync(path.join(keel, 'payload/payload.json'), 'utf8'));
  assert.equal(payload.lite.files['.agents/bin/lib/encoding.mjs'], 'scripts/lib/encoding.mjs');
});
