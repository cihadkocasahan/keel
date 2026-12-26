// kimlik.test.mjs — kimlik künyeden okunur, miras dosyadan değil; altı durum ölçülür; zaman çizgisi sıralıdır (ADR 0044).
import './isolate.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DURUMLAR, identity, identityLine, situation, timeline } from '../scripts/lib/identity.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
function withRoot(fn) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'keel-kimlik-'));
  const card = (c) => writeFileSync(path.join(root, 'agent.config.json'), JSON.stringify(c));
  try { return fn(root, card); } finally { rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

test('Keel kendini keel bilir; ürün, Keel\'i anlatan dosyalar taşısa da kendini ürün bilir', () => withRoot((root, card) => {
  assert.equal(identity(keel).tur, 'keel');
  assert.equal(situation(keel), 'gelistirme');
  writeFileSync(path.join(root, 'README.md'), '# Keel\nKeel keel deposu');
  writeFileSync(path.join(root, 'AGENTS.md'), readFileSync(path.join(keel, 'AGENTS.md')));
  card({ kind: 'project', name: 'Ürün', keelVersion: '1.2.3', parent: { name: 'Keel', keelVersion: '1.2.3' }, brief: { goal: 'x' } });
  assert.match(identityLine(root), /^Kimlik: ürün "Ürün" \(Keel 1\.2\.3 ile yönetilir; Keel değildir\) · Durum: üründe günlük iş/);
}));

test('altı durum künye ve git\'ten ölçülür', () => withRoot((root, card) => {
  const seen = new Set();
  const is = (want) => { const d = situation(root); assert.equal(d, want); seen.add(d); };
  is('ekleme');
  const base = { kind: 'project', name: 'P', keelVersion: '0.2.0' };
  const git = (...a) => assert.equal(spawnSync('git', ['-C', root, '-c', 'user.name=Deneme Kisi', '-c', 'user.email=kisi@ornek.com', ...a]).status, 0);
  git('init', '-q');
  card({ ...base, history: [{ at: '2026-01-01', action: 'init' }] }); is('sifirdan');
  card({ ...base, brief: { goal: 'x' } }); is('gunluk');
  card({ ...base, brief: { goal: 'x' }, history: [{ at: '2026-01-02', action: 'upgrade', from: '0.1.0', keelVersion: '0.2.0' }] }); is('yukseltme');
  git('add', '-A'); git('commit', '-q', '-m', 'align'); is('gunluk');
  card({ kind: 'keel', name: 'K', parent: { name: 'Keel' }, history: [{ at: '2026-01-01', action: 'new-keel' }] }); is('turetme');
  card({ kind: 'keel', name: 'K', parent: { name: 'Keel' }, history: [{ at: '2026-01-01', action: 'new-keel' }, { at: '2026-01-03', action: 'version-bump' }] }); is('gelistirme');
  assert.deepEqual([...seen].sort(), Object.keys(DURUMLAR).sort());
}));

test('zaman çizgisi kurulum, yükseltme ve kapı anlarını tek sırada verir', () => withRoot((root, card) => {
  card({ kind: 'project', name: 'P', history: [{ at: '2026-01-01T10:00:00', action: 'init', keelVersion: '0.1.0' }, { at: '2026-03-01T10:00:00', action: 'upgrade', from: '0.1.0', keelVersion: '0.2.0' }], sdlc: { since: '2026-02-01T00:00:00Z' } });
  assert.deepEqual(timeline(root).map((x) => x.ne), ['init 0.1.0', 'adım kapıları başladı', 'upgrade 0.1.0 → 0.2.0']);
}));
