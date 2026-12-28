// toolbox.test.mjs — araç disiplini (ADR 0023): araç sırası listesi, Node iskeleti + kayıt, argümanların
// olduğu gibi geçmesi, scan bulguları (kayıtsız, iki dilde aynı ad, karışık dil), keel dosyası ve sarmalayıcı sayılmaz.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readToolbox, runToolboxCli, scanTools } from '../scripts/lib/toolbox.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
function withTmp(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-tb-'));
  return Promise.resolve(fn(tmp)).finally(() => rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
}
const cli = (root, args, extra = {}) => {
  const out = [];
  const code = runToolboxCli({ root, _: args, log: (l) => out.push(l), err: (l) => out.push(l), ...extra });
  return { code, out: out.join('\n') };
};
const put = (root, rel, text) => { mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); writeFileSync(path.join(root, rel), text); };

process.env.KEEL_DELEGATED ??= '1'; // testler motor kökünü doğrudan çalıştırır (eski kit.mjs shim'i)
test('list araç sırasını verir; new Node iskeleti yazıp kaydeder; add/remove; yinelenen ad reddedilir', () => withTmp((root) => {
  put(root, 'package.json', JSON.stringify({ scripts: { build: 'x', test: 'y' } }));
  const l = cli(root, ['list']);
  assert.match(l.out, /1\. Oturumdaki MCP araçları[\s\S]*2\. Keel komutları[\s\S]*3\. Projenin araçları \(\.agents\/toolbox\.json\): yok[\s\S]*npm run: build, test[\s\S]*toolbox new/);
  assert.equal(cli(root, ['new', 'Bad Name'], { desc: 'x' }).code, 2);
  assert.equal(cli(root, ['new', 'seed-db']).code, 2, '--desc zorunlu');
  assert.equal(cli(root, ['new', 'seed-db'], { desc: 'Örnek veriyi yükler' }).code, 0);
  assert.ok(existsSync(path.join(root, 'tools/seed-db.mjs')));
  assert.equal(cli(root, ['new', 'seed-db'], { desc: 'x' }).code, 2);
  put(root, 'scripts/clean.py', 'print(1)\n');
  const add = cli(root, ['add', 'clean'], { file: 'scripts/clean.py', desc: 'temizler' });
  assert.equal(add.code, 0);
  assert.match(add.out, /Node değil \(python\)/);
  assert.deepEqual(readToolbox(root).tools.map((t) => [t.name, t.run]), [['clean', 'scripts/clean.py'], ['seed-db', 'node tools/seed-db.mjs']]);
  assert.equal(cli(root, ['remove', 'clean']).code, 0);
  assert.deepEqual(readToolbox(root).tools.map((t) => t.name), ['seed-db']);
}));

test('run: araç argümanları Keel’in seçenek ayrıştırıcısından geçmeden gider', () => withTmp((root) => {
  put(root, 'tools/echo-args.mjs', 'console.log(JSON.stringify(process.argv.slice(2)));\n');
  assert.equal(cli(root, ['add', 'echo-args'], { file: 'tools/echo-args.mjs', desc: 'argümanları yazar' }).code, 0);
  const r = spawnSync(process.execPath, [path.join(keel, 'scripts/keel.mjs'), 'toolbox', '--root', root, 'run', 'echo-args', '--x', '1', 'düz'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout.trim()), ['--x', '1', 'düz']);
}));

test('scan: kayıtsız, iki dilde aynı ad ve karışık dil bulunur; sarmalayıcı, yapılandırma ve kilitli keel dosyası sayılmaz', () => withTmp((root) => {
  put(root, 'scripts/fix-data.py', 'print(1)\n');
  put(root, 'scripts/fix-data.mjs', 'console.log(1)\n');
  put(root, 'scripts/fix-data.ps1', '& node "$PSScriptRoot/fix-data.mjs" @args\n');
  put(root, 'tmp/once.ps1', 'Write-Host hi\n');
  put(root, 'vite.config.js', 'export default {}\n');
  put(root, 'scripts/keel-owned.mjs', 'x\n');
  put(root, '.agents/keel.lock.json', '{}');
  let s = scanTools(root);
  const kinds = s.findings.map((f) => `${f.kind} ${f.path}`);
  assert.ok(kinds.includes('kayıtsız scripts/fix-data.py'));
  assert.ok(kinds.includes('kayıtsız tmp/once.ps1'));
  assert.ok(kinds.some((k) => k.startsWith('çift scripts/fix-data')));
  assert.ok(kinds.some((k) => k.startsWith('dil ')));
  assert.ok(!kinds.some((k) => k.includes('vite.config') || k.includes('fix-data.ps1')), kinds.join('\n'));
  // Temiz durum: tek dil, hepsi kayıtlı.
  for (const f of ['scripts/fix-data.py', 'tmp/once.ps1', 'scripts/keel-owned.mjs']) rmSync(path.join(root, f));
  assert.equal(cli(root, ['add', 'fix-data'], { file: 'scripts/fix-data.mjs', desc: 'veriyi düzeltir' }).code, 0);
  s = scanTools(root);
  assert.deepEqual(s.findings, []);
  assert.equal(cli(root, ['scan']).code, 0);
}));

test('keel kökünde scan Keel’in kendi betiklerini saymaz', () => {
  const s = scanTools(keel);
  assert.ok(!s.files.some((f) => f.startsWith('scripts/') || f.startsWith('install.')), s.files.join(','));
});
