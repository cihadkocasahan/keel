// karar.test.mjs — çalışma zamanı karar/onay günlüğü (Q-008): sınıf ayrımı, kayıt,
// onay-kapsam eşleşmesi, geri alma (scripts/lib/decision.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  DECISIONS, loadEntries, normalizeClass, onayKapsar, recordKarar, recordOnay,
  revertKarar, runKararCli, scopeCovers,
} from '../scripts/lib/decision.mjs';

function withRoot(fn) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'keel-karar-'));
  try { return fn(root); }
  finally { rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

test('sınıf normalizasyonu ve kapsam eşleşmesi', () => {
  assert.equal(normalizeClass('ajan'), 'ajan');
  assert.equal(normalizeClass('yerel'), 'ajan');
  assert.equal(normalizeClass('kullanici'), 'kullanici');
  assert.equal(normalizeClass('dis-yazma'), 'kullanici');
  assert.equal(normalizeClass('user'), 'kullanici');
  assert.equal(normalizeClass('belirsiz'), null);
  assert.ok(scopeCovers(['deploy/'], 'deploy/web/index.html'));
  assert.ok(scopeCovers(['Dockerfile'], 'Dockerfile'));
  assert.ok(scopeCovers(['src'], 'src/a/b.js'));
  assert.ok(!scopeCovers(['Dockerfile'], 'Dockerfile2'));
  assert.ok(!scopeCovers(['deploy/'], 'src/deploy/x'));
});

test('ajan kararı anında yazılır; kullanıcı sınıfı onaysız durur, onaylı yazılır', () => withRoot((root) => {
  const log = [], err = [];
  const cli = (args, opts = {}) => runKararCli({ root, args, log: (m) => log.push(m), err: (m) => err.push(m), ...opts });

  // Ajan sınıfı: sorgusuz kayıt
  assert.equal(cli(['add'], { cls: 'ajan', what: 'geçici log formatını değiştirdim', why: 'yerel deneme', kapsam: 'tmp/' }), 0);
  // Kullanıcı sınıfı onaysız: hiçbir şey yazılmaz
  assert.equal(cli(['add'], { cls: 'dis-yazma', what: 'productiona push', kapsam: 'deploy/' }), 2);
  assert.match(err.join('\n'), /ONAY GEREKİR/);
  assert.equal(loadEntries(root).length, 1, 'onaysız kullanıcı kararı kayıt eklemez');

  // Kullanıcı onayladı: karar + onay çifti yazılır
  assert.equal(cli(['add'], { cls: 'kullanici', what: 'productiona push', kapsam: 'deploy/', approvedBy: 'kullanıcı' }), 0);
  const entries = loadEntries(root);
  assert.equal(entries.length, 3);
  assert.equal(entries[0].kind, 'karar');
  assert.equal(entries[0].id, 'K-001');
  assert.equal(entries[1].kind, 'karar');
  assert.equal(entries[1].id, 'K-002');
  assert.equal(entries[2].kind, 'onay');
  assert.equal(entries[2].id, 'K-003');
  assert.equal(entries[2].forId, 'K-002');

  // Onay kapsamı eşleşmesi: deploy/ altı kapsanır, src/ değil
  assert.equal(onayKapsar(root, 'deploy/web/index.html')?.id, 'K-003');
  assert.equal(onayKapsar(root, 'src/app.ts'), null);
}));

test('geri-al: karar ve bağlı onay birlikte düşer; onayKapsar saymaz', () => withRoot((root) => {
  recordKarar(root, { cls: 'ajan', what: 'yerel refactor' });
  recordKarar(root, { cls: 'kullanici', what: 'migration çalıştır', kapsam: 'db/' });
  recordOnay(root, { what: 'migration çalıştır', kapsam: 'db/', by: 'kullanıcı', forId: 'K-002' });
  assert.equal(onayKapsar(root, 'db/schema.sql')?.id, 'K-003');

  revertKarar(root, 'K-002', { why: 'vazgeçildi' });
  const entries = loadEntries(root);
  assert.ok(entries.find((e) => e.id === 'K-002').reversed);
  assert.ok(entries.find((e) => e.id === 'K-003').reversed, 'bağlı onay da geri alınır');
  assert.equal(onayKapsar(root, 'db/schema.sql'), null);

  // Onayın kendisi de geri alınabilir
  recordOnay(root, { what: 'tekrar onay', kapsam: 'db/', by: 'kullanıcı' });
  revertKarar(root, 'K-004');
  assert.equal(onayKapsar(root, 'db/schema.sql'), null);

  const text = readFileSync(path.join(root, DECISIONS), 'utf8');
  assert.match(text, /geri-al:K-002/);
  assert.match(text, /geri-al:K-003/);
}));

test('discover karar kayıtlarıyla aynı dosyada çakışmaz; list komutu okunur', () => withRoot((root) => {
  // discover'ın decision: işaretli bölümü karar/onay sayılmaz
  mkdirSync(path.join(root, 'docs'), { recursive: true });
  writeFileSync(path.join(root, DECISIONS),
    '# Karar günlüğü\n\n## Hangi veritabanı?\n\n<!-- decision:db value:pg by:user -->\n- **Tarih:** 2026-01-01\n- **Seçilen:** Postgres\n');
  assert.deepEqual(loadEntries(root), []);
  recordKarar(root, { cls: 'ajan', what: 'ilk runtime karar' });
  assert.equal(loadEntries(root).length, 1);
  const out = [];
  assert.equal(runKararCli({ root, args: ['list'], log: (m) => out.push(m) }), 0);
  assert.match(out.join('\n'), /K-001.*ilk runtime karar/);
}));

test('ajan kullanıcı adına onay veremez; eski ajan imzalı onay kapıyı açmaz', () => withRoot((root) => {
  const add = (by) => { const errs = []; const rc = runKararCli({ root, args: ['add'], cls: 'kullanici', what: 'imaj', scope: 'Dockerfile', approvedBy: by, log: () => {}, err: (m) => errs.push(m) }); return { rc, out: errs.join('\n') }; };
  for (const by of ['agent', 'Ajan', 'claude-code', 'AI', 'yapay zekâ']) {
    const r = add(by);
    assert.equal(r.rc, 2, by); assert.match(r.out, /ajan adıdır/);
  }
  assert.equal(existsSync(path.join(root, DECISIONS)), false, 'reddedilen onay yazılmaz');
  recordOnay(root, { what: 'imaj', kapsam: 'Dockerfile', by: 'agent' });
  assert.equal(onayKapsar(root, 'Dockerfile'), null);
  for (const by of ['Ayşe', 'Aidan', 'kullanıcı']) assert.equal(add(by).rc, 0, by);
  assert.ok(onayKapsar(root, 'Dockerfile'));
}));
