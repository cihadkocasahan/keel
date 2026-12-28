// queue.test.mjs — iş sırası (ADR 0023): öncelikli ekleme, tek aktif iş, bitti/bırak, eski kuyruğun taşınması,
// open satırı ve lite projede komut + skill.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { addItem, formatQueue, importLegacy, legacyItems, loadQueue, parseQueue, runQueueCli } from '../scripts/lib/queue.mjs';
import { after as migrate, extendR33 } from '../migrations/0.39.0.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(p, 'utf8');
function withTmp(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-q-'));
  return Promise.resolve(fn(tmp)).finally(() => rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
}
const cli = (root, args, extra = {}) => {
  const out = [];
  const code = runQueueCli({ root, _: args, log: (l) => out.push(l), err: (l) => out.push(l), ...extra });
  return { code, out: out.join('\n') };
};

process.env.KEEL_DELEGATED ??= '1'; // testler motor kökünü doğrudan çalıştırır (eski kit.mjs shim'i)
test('öncelikli ekleme, tekrar eden iş, biçim gidiş-dönüş', () => {
  const q = parseQueue('');
  addItem(q, 'b iş', { prio: 'P1', date: 'D' });
  addItem(q, 'c iş', { prio: 'P2', date: 'D' });
  addItem(q, 'a iş', { prio: 'P0', date: 'D' });
  addItem(q, 'd iş', { prio: 'P1', date: 'D', note: 'not · nokta' });
  addItem(q, 'sonra', { prio: '?', date: 'D' });
  assert.ok(addItem(q, '  B   İŞ ').duplicate, 'Türkçe büyük harf aynı iş sayılır');
  assert.ok(addItem(q, 'b iş').duplicate);
  assert.deepEqual(q.sections['Sırada'].items.map((i) => i.text), ['a iş', 'b iş', 'd iş', 'c iş']);
  assert.deepEqual(q.sections['Değerlendirilecek'].items.map((i) => i.text), ['sonra']);
  const again = parseQueue(formatQueue(q, 'scripts'));
  assert.deepEqual(again.sections['Sırada'].items, q.sections['Sırada'].items);
  assert.equal(again.sections['Sırada'].items[2].meta.not, 'not - nokta');
});

test('cli: tek aktif iş, --force yarım işi başa döndürür, done/drop/prio/move', () => withTmp((root) => {
  cli(root, ['add', 'birinci'], { p: 'P1' });
  cli(root, ['add', 'acil'], { p: 'P0' });
  cli(root, ['add', 'belki'], { later: true });
  assert.equal(cli(root, ['start']).code, 0);
  assert.equal(loadQueue(root).sections['Aktif'].items[0].text, 'acil');
  const refused = cli(root, ['start']);
  assert.equal(refused.code, 2);
  assert.match(refused.out, /aktif iş var/);
  assert.equal(cli(root, ['start', '1'], { force: true }).code, 0);
  let q = loadQueue(root);
  assert.equal(q.sections['Aktif'].items[0].text, 'birinci');
  assert.equal(q.sections['Sırada'].items[0].text, 'acil');
  assert.ok(q.sections['Sırada'].items[0].meta.duraklatıldı);
  const done = cli(root, ['done'], { note: 'test geçti' });
  assert.match(done.out, /Sıradaki: \[P0\] acil/);
  assert.match(done.out, /değerlendirilecek 1/);
  assert.equal(cli(root, ['prio', '2', 'P0']).code, 0); // belki → sıraya
  assert.deepEqual(loadQueue(root).sections['Sırada'].items.map((i) => i.text), ['acil', 'belki']);
  assert.equal(cli(root, ['move', '2', '1']).code, 0);
  assert.deepEqual(loadQueue(root).sections['Sırada'].items.map((i) => i.text), ['belki', 'acil']);
  assert.equal(cli(root, ['drop', '2'], { note: 'gerek kalmadı' }).code, 0);
  q = loadQueue(root);
  assert.deepEqual(q.sections['Bitti'].items.map((i) => [i.state, i.text]), [['dropped', 'acil'], ['done', 'birinci']]);
  assert.match(read(path.join(root, '.agents/queue.md')), /- \[-\] Q-\d+ acil · eklendi .* · bırakıldı .* · neden: gerek kalmadı/);
}));

test('eski kuyruk: user-profile satırları kayıpsız taşınır, şablon yer tutucusu taşınmaz, tekrar çalıştırmak bir şey yazmaz', () => withTmp((root) => {
  mkdirSync(path.join(root, '.agents'), { recursive: true });
  const prof = path.join(root, '.agents/user-profile.md');
  writeFileSync(prof, '# P\n\n## 3. Aktif\n- **[P0]** x\n\n## 4. Bekleyen Kuyruk (Sıraya Alınanlar)\n- **[KUYRUK]** `(aktif iş bitince sıraya alınacak yeni istekler — P0/P1/P2 sırasıyla)`\n- **[P2]** raporu güzelleştir\n- [P0] hatayı düzelt\n- serbest satır\n\n## 5. Son\n- kalır\n');
  assert.equal(legacyItems(root).length, 3);
  const r = importLegacy(root, { date: 'D' });
  assert.equal(r.moved, 3);
  assert.deepEqual(loadQueue(root).sections['Sırada'].items.map((i) => `${i.prio} ${i.text}`), ['P0 hatayı düzelt', 'P1 serbest satır', 'P2 raporu güzelleştir']);
  const text = read(prof);
  assert.match(text, /## 4\. Bekleyen Kuyruk.*\n- İş sırası artık `\.agents\/queue\.md`/);
  assert.match(text, /## 5\. Son\n- kalır/);
  assert.match(text, /## 3\. Aktif\n- \*\*\[P0\]\*\* x/);
  assert.deepEqual(importLegacy(root).files, []);
}));

test('göç 0.39.0: kırmızı çizgi yenilenir, R33 yeni yolları alır, tekrar çalıştırılabilir', () => withTmp((root) => {
  mkdirSync(path.join(root, '.agents/rules'), { recursive: true });
  const fixture = path.join(keel, 'tests/fixtures/lite-0.34.0/.agents');
  writeFileSync(path.join(root, '.agents/user-profile.md'), read(path.join(fixture, 'user-profile.md')));
  writeFileSync(path.join(root, '.agents/rules/audit.rules'), 'R33\tFAIL\tpath-refs\tAGENTS.md\ttools/\tmesaj\r\nR34\tWARN\tbranch-strategy\t\t\tm\r\n');
  const planned = migrate({ target: root, dryRun: true, lock: { profile: 'lite' } });
  assert.ok(planned.includes('.agents/user-profile.md') && planned.includes('.agents/rules/audit.rules'), planned.join());
  migrate({ target: root, dryRun: false, lock: { profile: 'lite' } });
  assert.match(read(path.join(root, '.agents/user-profile.md')), /keel\.mjs queue add/);
  assert.match(read(path.join(root, '.agents/rules/audit.rules')), /^R33\tFAIL\tpath-refs\tAGENTS\.md\ttools\/,\.agents\/queue\.md,\.agents\/toolbox\.json\tmesaj\r\nR34/);
  assert.deepEqual(migrate({ target: root, dryRun: true, lock: { profile: 'lite' } }), []);
  assert.deepEqual(extendR33(root), []);
}));

test('lite proje: queue komutu ve odak-sira skill gelir, open İş sırası satırını verir, verify temiz', () => withTmp((tmp) => {
  const root = path.join(tmp, 'p');
  const init = spawnSync(process.execPath, [path.join(keel, 'scripts/keel.mjs'), 'init', 'Sira', '--path', root, '--non-interactive'], { cwd: keel, encoding: 'utf8' });
  assert.equal(init.status, 0, init.stdout + init.stderr);
  for (const f of ['skills/odak-sira/SKILL.md', 'skills/arac-disiplini/SKILL.md', '.agents/bin/lib/queue.mjs', '.agents/bin/lib/toolbox.mjs']) assert.ok(existsSync(path.join(root, f)), f);
  assert.match(read(path.join(root, 'AGENTS.md')), /odak-sira/);
  assert.match(read(path.join(root, '.agents/user-profile.md')), /\.agents\/queue\.md/);
  const bin = path.join(root, '.agents/bin/keel.mjs');
  const run = (args) => spawnSync(process.execPath, [bin, ...args], { cwd: root, encoding: 'utf8', env: { ...process.env, CLAUDECODE: '' } });
  assert.match(run(['open']).stdout, /İş sırası: boş — yeni istek gelince node \.agents\/bin\/keel\.mjs queue add/);
  assert.equal(run(['queue', 'add', 'Giriş sayfası', '--p', 'P0']).status, 0);
  assert.equal(run(['queue', 'start']).status, 0);
  assert.equal(run(['queue', 'add', 'Rapor', '--later']).status, 0);
  assert.match(run(['open']).stdout, /İş sırası: aktif \[P0\] Giriş sayfası · değerlendirilecek 1/);
  const v = run(['verify', '--strict']);
  assert.equal(v.status, 0, v.stdout + v.stderr);
}));

test('start/done/prio sıra numarası yerine Q-NNN kimliği de alır', () => withTmp((root) => {
  cli(root, ['add', 'birinci'], { p: 'P1' });
  cli(root, ['add', 'ikinci'], { p: 'P2' });
  const id = loadQueue(root).sections['Sırada'].items.find((i) => i.text === 'ikinci').id;
  assert.match(id, /^Q-\d+$/);
  const r = cli(root, ['start', id]);
  assert.equal(r.code, 0, r.out);
  assert.equal(loadQueue(root).sections['Aktif'].items[0].text, 'ikinci');
  assert.equal(cli(root, ['start', 'Q-999'], { force: true }).code, 2);
  // Aktif iş de Q-NNN kimliğiyle done/drop alabilir (numbered yalnız Sırada'yı kapsar).
  assert.equal(cli(root, ['done', id]).code, 0);
  assert.equal(loadQueue(root).sections['Aktif'].items.length, 0);
  assert.equal(loadQueue(root).sections['Bitti'].items[0].text, 'ikinci');
}));

test('queue add --file: satır başına iş, [Pn] öneki, # ve boş satır atlanır, tekrar tekilleşir', () => withTmp((root) => {
  const f = path.join(root, 'bulgular.txt');
  writeFileSync(f, [
    '# analiz bulguları',
    '',
    '[P1] paket metadatası bayat',
    'mcp timeout sessiz hata',
    '[P2] devin ham döküm riski',
    '   ',
  ].join('\n'));
  const r1 = cli(root, ['add'], { file: f });
  assert.equal(r1.code, 0, r1.out);
  assert.match(r1.out, /3 iş/);
  const q = loadQueue(root);
  assert.deepEqual(q.sections['Sırada'].items.map((i) => i.text), ['paket metadatası bayat', 'mcp timeout sessiz hata', 'devin ham döküm riski']);
  assert.equal(q.sections['Sırada'].items[0].prio, 'P1');
  assert.equal(q.sections['Sırada'].items[2].prio, 'P2');
  // Tekrar koşu: hepsi zaten kayıtlı, yeni satır eklenmez.
  const r2 = cli(root, ['add'], { file: f });
  assert.match(r2.out, /0 iş, 3 zaten kayıtlı/);
  assert.equal(loadQueue(root).sections['Sırada'].items.length, 3);
  // Varsayılan öncelik --p ile dosyaya da uygulanır.
  const f2 = path.join(root, 'tek.txt');
  writeFileSync(f2, 'duz is\n');
  cli(root, ['add'], { file: f2, p: 'P0' });
  assert.equal(loadQueue(root).sections['Sırada'].items[0].prio, 'P0');
  assert.equal(cli(root, ['add'], { file: path.join(root, 'yok.txt') }).code, 2);
}));
