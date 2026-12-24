// self-upgrade.test.mjs — ajan yükseltmeyi projeden tek komutla yapar (ADR 0016): projedeki
// `keel.mjs upgrade` Keel’i künyeden bulur, kilitsiz projede adopt'a geçer, `open` güncellemeyi bildirir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixture = path.join(keel, 'tests/fixtures/lite-0.34.0');

function run(script, args, env = {}) {
  const clean = { ...process.env };
  delete clean.AGENT_KIT_DIR;
  delete clean.KEEL_HOME;
  delete clean.KEEL_KIT_DIR;
  // Makinenin kurulum yapılandırması testi etkilemesin: yapılandırma HOME/USERPROFILE altında aranır.
  for (const k of ['APPDATA', 'XDG_CONFIG_HOME', 'KEEL_CONFIG', 'AGENT_KIT_CONFIG']) delete clean[k];
  return spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', env: { ...clean, ...env } });
}

function withCopy(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-self-'));
  const project = path.join(tmp, 'p');
  cpSync(fixture, project, { recursive: true });
  return Promise.resolve(fn(project, tmp)).finally(() => rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
}

test('Keel’deki upgrade kilitsiz projede adopt yapar; projedeki upgrade Keel’i künyeden bulur', () => withCopy((project, tmp) => {
  const cli = path.join(keel, 'scripts/keel.mjs');
  const dry = run(cli, ['upgrade', project, '--dry-run'], { HOME: tmp, USERPROFILE: tmp });
  assert.equal(dry.status, 0, dry.stderr);
  assert.match(dry.stdout, /kilit yok → adopt/);
  assert.ok(!existsSync(path.join(project, '.agents/keel.lock.json')), 'dry-run yazmaz');

  const real = run(cli, ['upgrade', project], { HOME: tmp, USERPROFILE: tmp });
  assert.equal(real.status, 0, real.stderr);
  assert.ok(existsSync(path.join(project, '.agents/keel.lock.json')));

  // Artık proje kendi keel.mjs'iyle yükselir: keel künyedeki sourceKeel’ten bulunur.
  const self = run(path.join(project, '.agents/bin/keel.mjs'), ['upgrade', '--dry-run'], { HOME: tmp, USERPROFILE: tmp });
  assert.equal(self.status, 0, self.stderr);
  assert.match(self.stdout, /Güncel: değişiklik yok/);
}));

test('open, keel daha yeniyse "Keel güncellemesi" satırı verir; keel bulunamazsa projedeki upgrade 2 döner', () => withCopy((project, tmp) => {
  assert.equal(run(path.join(keel, 'scripts/keel.mjs'), ['upgrade', project], { HOME: tmp }).status, 0);
  const lockFile = path.join(project, '.agents/keel.lock.json');
  const lock = JSON.parse(readFileSync(lockFile, 'utf8'));
  lock.keel.version = '0.30.0';
  writeFileSync(lockFile, JSON.stringify(lock, null, 2));
  const open = run(path.join(project, '.agents/bin/keel.mjs'), ['open'], { HOME: tmp, USERPROFILE: tmp });
  assert.match(open.stdout, /Keel güncellemesi: 0\.30\.0 → \d+\.\d+\.\d+ — node \.agents\/bin\/keel\.mjs upgrade --dry-run/);

  const cardFile = path.join(project, 'agent.config.json');
  const card = JSON.parse(readFileSync(cardFile, 'utf8'));
  card.sourceKeel = path.join(tmp, 'yok');
  delete card.sourceKeels; // diğer makinelerin yolları da yok: keel gerçekten bilinmiyor
  writeFileSync(cardFile, JSON.stringify(card, null, 2));
  const lost = run(path.join(project, '.agents/bin/keel.mjs'), ['upgrade', '--dry-run'], { HOME: tmp, USERPROFILE: tmp });
  assert.equal(lost.status, 2);
  assert.match(lost.stderr, /keel bulunamadı/);
  const found = run(path.join(project, '.agents/bin/keel.mjs'), ['upgrade', '--dry-run'], { HOME: tmp, USERPROFILE: tmp, AGENT_KIT_DIR: keel });
  assert.equal(found.status, 0, found.stderr);
}));

test('upgrade başka makinenin sourceKeel yolunu ezmez, bu makinenin yolunu sourceKeels listesine ekler', () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-srckit-'));
  try {
    const project = path.join(tmp, 'p');
    assert.equal(run(path.join(keel, 'scripts/keel.mjs'), ['init', 'P', '--path', project, '--profile', 'lite'], { HOME: tmp }).status, 0);
    const cardFile = path.join(project, 'agent.config.json');
    const card = JSON.parse(readFileSync(cardFile, 'utf8'));
    card.sourceKeel = 'D:\\keel';
    writeFileSync(cardFile, JSON.stringify(card, null, 2));
    const up = run(path.join(keel, 'scripts/keel.mjs'), ['upgrade', project], { HOME: tmp });
    assert.equal(up.status, 0, up.stderr);
    const after = JSON.parse(readFileSync(cardFile, 'utf8'));
    assert.equal(after.sourceKeel, 'D:\\keel');
    assert.equal(path.resolve(after.sourceKeels[0]), path.resolve(keel));
    assert.ok(readFileSync(cardFile, 'utf8').endsWith('\n'));
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});
