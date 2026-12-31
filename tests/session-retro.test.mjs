// session-retro.test.mjs — oturum izlerinden metrik, öneri ve kural taslağı (scripts/lib/session-retro.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = (...args) => spawnSync(process.execPath, [path.join(keel, 'scripts/keel.mjs'), ...args], { encoding: 'utf8' });

function withTemp(fn) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'keel-retro-'));
  try { return fn(dir); } finally { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

function fixture(root) {
  const id = (args) => cli('session', ...args, `--path=${root}`).stdout.trim().split(/\r?\n/).at(-1);
  const a = id(['start', '--agent=a', '--scope=src']);
  const b = id(['start', '--agent=b', '--scope=docs', '--stage=verify']);
  const c = id(['start', '--agent=c', '--scope=src/x', '--force']);
  cli('session', 'end', `--id=${a}`, '--summary=drift hatası token=gizli1', '--next=devam', '--to-agent=b', '--allow-unverified=test fixture', `--path=${root}`);
  cli('session', 'end', `--id=${b}`, '--summary=ok', '--verification=verify 0', `--path=${root}`);
  cli('session', 'release', `--id=${c}`, `--path=${root}`);
  id(['start', '--agent=d', '--scope=src']);
  mkdirSync(path.join(root, '.agentwork/memory'), { recursive: true });
  writeFileSync(path.join(root, '.agentwork/memory/notes.jsonl'), '{}\n\n{}\n');
  return { a, b, c };
}

process.env.KEEL_DELEGATED ??= '1'; // testler motor kökünü doğrudan çalıştırır (eski kit.mjs shim'i)
test('metrikler, açık devir, sıcak kapsam ve kural taslakları', () => withTemp((root) => {
  const { a } = fixture(root);
  const r = cli('session-retro', `--root=${root}`, '--json');
  assert.equal(r.status, 0, r.stderr);
  const j = JSON.parse(r.stdout);
  assert.equal(j.totalSessions, 4);
  assert.deepEqual([j.activeCount, j.closedCount, j.releasedCount], [1, 2, 1]);
  assert.equal(j.unverifiedClosedCount, 1);
  assert.equal(j.redactedCount, 1);
  assert.equal(j.notesCount, 2);
  assert.deepEqual(j.unclaimedHandoffs.map((h) => h.id), [a]);
  assert.deepEqual(j.hotspots[0], { scope: 'src', count: 2 });
  assert.deepEqual(j.agents, { a: 1, b: 1, c: 1, d: 1 });
  assert.equal(j.failureMentions.length, 1);
  assert.ok(j.recommendations.some((x) => x.includes('released=1')));
  assert.ok(j.ruleDrafts.some((x) => x.includes('`src` (2 oturum)')));
  assert.ok(j.ruleDrafts.some((x) => x.includes('R7')));
  assert.ok(!r.stdout.includes('gizli1'));
}));

test('metin çıktısı ve --write-report; --last 0 yalnız durum dosyasını okur', () => withTemp((root) => {
  fixture(root);
  const r = cli('session-retro', `--root=${root}`, '--write-report');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^\[rapor\] .*retro-\d{4}-\d{2}-\d{2}\.md$/m);
  assert.match(r.stdout, /oturumlar : toplam=4 \| aktif=1 \(bayat=0\) \| kapali=2 \(dogrulamasiz=1\) \| serbest=1/);
  assert.match(r.stdout, /--- kural taslaklari \(trace->kural\) ---/);
  const file = r.stdout.match(/^\[rapor\] (.*)$/m)[1].trim();
  assert.ok(existsSync(file));
  const md = readFileSync(file, 'utf8');
  assert.match(md, /^# Oturum Retrospektif Raporu — /);
  assert.match(md, /- `src` \(2x\)\r\n/);

  const none = JSON.parse(cli('session-retro', `--root=${root}`, '--json', '--last=0').stdout);
  assert.equal(none.totalSessions, 4, 'kapalı kayıtlar sessions.json içinde de durur');
}));

test('boş proje: öneri sağlıklı; --run-checks doc-check ve verify bulgularını toplar', () => withTemp((root) => {
  const clean = JSON.parse(cli('session-retro', `--root=${root}`, '--json').stdout);
  assert.equal(clean.totalSessions, 0);
  assert.deepEqual(clean.recommendations, ['Belirgin tekrarlayan anomali yok; oturum ve dogrulama disiplini saglikli.']);

  mkdirSync(path.join(root, 'scripts'));
  writeFileSync(path.join(root, 'scripts/keel.mjs'), '');
  writeFileSync(path.join(root, 'README.md'), '- `scripts/hayali.ps1`\n');
  const live = JSON.parse(cli('session-retro', `--root=${root}`, '--json', '--run-checks').stdout);
  assert.ok(live.liveFindings.includes('[HAYALI/KIRIK REF] README.md -> scripts/hayali.ps1 (diskte yok)'));
  assert.ok(live.recommendations.some((x) => x.startsWith('Canlı doğrulamada')));
}));
