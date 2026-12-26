// ders.test.mjs — ders döngüsü (ADR 0045): iz görülür, cevapsız iz kapanışı durdurur, genel dersi yalnız kullanıcı onaylar.
import './isolate.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { closeProblems } from '../scripts/lib/step.mjs';
import { bind } from '../scripts/lib/command-bindings.mjs';
import { loadLessons, openTraces, pendingLessons, runDersCli } from '../scripts/lib/lesson.mjs';
import { startLessons } from '../scripts/lib/sdlc.mjs';
import { keepSource } from '../scripts/lib/upgrade.mjs';

function withRoot(fn) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'keel-ders-'));
  try {
    mkdirSync(path.join(root, '.agents'));
    const card = (sdlc) => writeFileSync(path.join(root, 'agent.config.json'), JSON.stringify({ kind: 'project', name: 'P', sdlc }));
    const out = [];
    const cli = (args, o = {}) => runDersCli({ root, _: args, log: (x) => out.push(x), err: (x) => out.push(x), ...o });
    const git = (...a) => { const r = spawnSync('git', ['-C', root, '-c', 'user.name=Deneme Kisi', '-c', 'user.email=kisi@ornek.com', ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
    return fn({ root, card, cli, out, git });
  } finally { rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
const LEDGER = '# Talimat defteri\n\n## T-20260101-01 · bitti\n\n- **Tarih:** 2026-01-01\n- **Söylenen:** s\n- **Anlaşılan:** u\n- **Plan:** p\n- **Bitti ölçütü:** d\n- **Düzeltme:** 2026-01-01: ilk → 2026-01-05: yeniden açıldı 2026-02-01: metin içi tarih — eksik (önceki durum: bitti)\n';

test('düzeltilen talimat ve geri alınan commit iz bırakır; cevap verilince kapanış geçer', () => withRoot(({ root, card, cli, out, git }) => {
  writeFileSync(path.join(root, '.agents/instructions.md'), LEDGER);
  git('init', '-q'); git('add', '-A'); git('commit', '-q', '-m', 'ilk');
  writeFileSync(path.join(root, 'a.txt'), '1'); git('add', '-A'); git('commit', '-q', '-m', 'hata'); git('revert', '--no-edit', 'HEAD');
  const sha = git('rev-parse', '--short', 'HEAD');
  card({ enforce: true });
  assert.deepEqual(openTraces(root), [], 'başlangıç anı yoksa sorulmaz');
  card({ enforce: true, since: '2026-01-02T00:00:00Z', isBirimi: '2026-01-02T00:00:00Z', ders: '2026-01-02T00:00:00Z' });
  assert.deepEqual(openTraces(root).map((t) => t.iz), ['T-20260101-01#2', sha], 'başlangıçtan önceki düzeltme sorulmaz');
  const lesson = () => closeProblems(root).filter((x) => x.startsWith('ders:'));
  assert.equal(lesson().length, 1, 'cevapsız iz kapanışı durdurur');
  assert.equal(cli(['check']), 2);
  assert.equal(cli(['yok'], { iz: sha }), 2, 'gerekçesiz cevap olmaz');
  assert.equal(cli(['yok'], { iz: sha, why: 'deneme' }), 0);
  assert.equal(cli(['add'], { ne: 'eksik kaldı', neden: 'test yoktu', duzey: 'kapi', cozum: 'kapı kondu', iz: 'T-20260101-01#2' }), 2, 'kanıtsız ders olmaz');
  assert.equal(cli(['add'], { ne: 'eksik kaldı', neden: 'test yoktu', duzey: 'kapi', cozum: 'kapı kondu', kanit: 'tests/x', iz: 'T-20260101-01#2' }), 0);
  assert.deepEqual(lesson(), []);
  assert.deepEqual(loadLessons(root).map((d) => [d.durum, d.duzey, d.kanit]), [['yok', '', ''], ['kapalı', 'kapi', 'tests/x']]);
  cli(['add'], { ne: 'x', neden: 'y', duzey: 'kural', cozum: 'z', kanit: 'w' });
  assert.match(out.at(-1), /en zayıf çözüm/);
}));

test('genel ders öneridir; Keel’e adsız gider, yalnız kullanıcı onaylar', () => withRoot(({ root, card, cli }) => withRoot((keel) => {
  card({}); keel.card({});
  const o = { ne: 'genel hata', neden: 'n', duzey: 'uyari', cozum: 'c', kanit: 'k', iz: 'T-20260101-01#1', keel: true };
  assert.equal(cli(['add'], o), 0);
  assert.equal(keel.cli(['al', root]), 0); keel.cli(['al', root]);
  const [d, ...more] = pendingLessons(keel.root);
  assert.deepEqual([d.ne, d.iz, more.length], ['genel hata', '', 0], 'bir kez, ürün izi olmadan alınır');
  assert.equal(keel.cli(['onayla', d.id], { by: 'agent' }), 2);
  assert.equal(keel.cli(['onayla', d.id], { by: 'user' }), 0);
  assert.deepEqual(pendingLessons(keel.root), []);
})));

test('başlangıç anı bir kez yazılır; kapıları kapatan seçim korunur', () => withRoot(({ root, card }) => {
  card({ enforce: true });
  assert.equal(startLessons(root), true); assert.equal(startLessons(root), false);
  card({ enforce: false });
  assert.equal(startLessons(root), false);
}));

test('aynı komut üst üste üçüncü kez kırılınca uyarı çıkar; arada başarı varsa çıkmaz', () => withRoot(({ root, card }) => {
  card({});
  const call = (rc) => { const e = []; bind(root, 'verify', { _: [] }, { env: { CLAUDE_CODE_SESSION_ID: 'a' }, err: (x) => e.push(x) })(rc); return e.join(); };
  assert.deepEqual([call(1), call(0), call(1), call(1)].join(''), '');
  assert.match(call(1), /verify art arda 3\. kez başarısız/);
}));

test('D-20261223-05: geçici klasördeki keel kopyası kayıtlı keel yolunun üstüne yazılmaz', () => withRoot(({ root }) => {
  const tmp = path.join(root, 'gecici'), kalici = path.join(root, 'keel'), kopya = path.join(tmp, 'keel');
  for (const d of [kalici, kopya]) mkdirSync(d, { recursive: true });
  assert.equal(keepSource(kalici, kopya, tmp), true);
  assert.equal(keepSource(kopya, kalici, tmp), false, 'kalıcı yol geçiciyi düzeltir');
  assert.equal(keepSource(path.join(root, 'yok'), kopya, tmp), false);
  assert.equal(keepSource('', kopya, tmp), false);
}));

test('elle yazılan not ve eski dersler yeni kayıtta ve onayda durur', () => withRoot(({ root, card, cli }) => {
  card({});
  const f = path.join(root, '.agents/lessons.md');
  const o = { ne: 'a', neden: 'n', duzey: 'uyari', cozum: 'c', kanit: 'k', keel: true };
  cli(['add'], o);
  writeFileSync(f, readFileSync(f, 'utf8') + '\nElle not\n');
  cli(['add'], { ...o, ne: 'b' });
  const [a, b] = loadLessons(root);
  assert.equal(cli(['onayla', a.id], { by: 'user' }), 0);
  assert.match(readFileSync(f, 'utf8'), /Elle not/);
  assert.deepEqual(loadLessons(root).map((d) => [d.ne, d.durum, !!d.onay]), [['a', 'kapalı', true], ['b', 'öneri', false]]);
  assert.equal(b.ne, 'b');
}));

test('başlangıçtan önce yazılıp sonra rebase edilen geri alma sorulmaz', () => withRoot(({ root, card, git }) => {
  git('init', '-q'); git('add', '-A'); git('commit', '-q', '--allow-empty', '-m', 'ilk');
  git('commit', '-q', '--allow-empty', '--date=2025-11-01T00:00:00Z', '-m', 'Revert "x"', '-m', 'This reverts commit abc1234.');
  card({ enforce: true, ders: '2026-01-02T00:00:00Z' });
  assert.deepEqual(openTraces(root), []);
}));
