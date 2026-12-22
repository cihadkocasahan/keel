// session.test.mjs — oturum kaydı, kapsam kilidi, devir ve gizli bilgi maskesi (scripts/lib/session.mjs).
// Komutlar gerçek CLI üzerinden çalışır: node scripts/kit.mjs session ...
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pathWithin, protectRecord } from '../scripts/lib/session.mjs';

const kit = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(kit, 'scripts/kit.mjs');
const session = (root, ...args) => spawnSync(process.execPath, [cli, 'session', ...args, `--path=${root}`], { encoding: 'utf8' });
const idOf = (r) => r.stdout.trim().split(/\r?\n/).at(-1);
const state = (root) => JSON.parse(readFileSync(path.join(root, '.agents/sessions.json'), 'utf8'));

function withTemp(fn) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'kit-session-'));
  try { return fn(dir); } finally { rmSync(dir, { recursive: true, force: true }); }
}

test('start: kayıt, kimlik son satırda, kapsam normalize edilir', () => withTemp((root) => {
  const r = session(root, 'start', '--agent=ajan', '--scope=./src/, docs/a.md', '--stage=Build');
  assert.equal(r.status, 0, r.stderr);
  const id = idOf(r);
  assert.match(id, /^[a-z]+-[a-z]+-[0-9a-f]{4}$/, 'okunabilir kod adı (Q-008 devamı)');
  const s = state(root);
  assert.equal(s.schema, 1);
  assert.deepEqual(s.sessions[0].scope, ['src', 'docs/a.md']);
  assert.equal(s.sessions[0].stage, 'build');
  assert.equal(s.sessions[0].status, 'active');
}));

test('kapsam çakışması 1 ile durur, --force geçer', () => withTemp((root) => {
  assert.equal(session(root, 'start', '--agent=a', '--scope=src').status, 0);
  const clash = session(root, 'start', '--agent=b', '--scope=src/app.js');
  assert.equal(clash.status, 1);
  assert.match(clash.stdout, /\[ENGEL\] Kapsam cakismasi!/);
  assert.equal(session(root, 'start', '--agent=c', '--scope=docs').status, 0, 'ayrık kapsam serbest');
  const forced = session(root, 'start', '--agent=b', '--scope=src/app.js', '--force');
  assert.equal(forced.status, 0);
  assert.match(forced.stdout, /\[UYARI\]/);
  assert.equal(state(root).sessions.length, 3);
}));

test('geçersiz kapsam ve eksik ajan reddedilir', () => withTemp((root) => {
  assert.notEqual(session(root, 'start', '--agent=a', '--scope=../dis').status, 0);
  assert.notEqual(session(root, 'start', '--agent=a', '--scope=C:/x').status, 0);
  assert.notEqual(session(root, 'start', '--scope=src').status, 0);
  assert.equal(session(root, 'start', '--agent=a', '--scope=src', '--stage=uydurma').status, 2);
}));

test('heartbeat, end ile devir, show ve tek seferlik devralma', () => withTemp((root) => {
  const id = idOf(session(root, 'start', '--agent=a', '--scope=src'));
  assert.equal(session(root, 'heartbeat', `--id=${id}`, '--stage=verify').status, 0);
  assert.notEqual(session(root, 'end', `--id=${id}`, '--to-agent=b').status, 0, 'devirde özet ve sonraki adım zorunlu');
  const end = session(root, 'end', `--id=${id}`, '--summary=API eklendi', '--next=e2e koş', '--to-agent=b');
  assert.equal(end.status, 0, end.stderr);
  const log = readFileSync(path.join(root, '.agents/logs/sessions.jsonl'), 'utf8').trim().split(/\r?\n/);
  assert.equal(JSON.parse(log[0]).id, id);

  const show = session(root, 'show', `--id=${id}`);
  assert.equal(show.status, 0);
  const shown = JSON.parse(show.stdout);
  assert.equal(shown.toAgent, 'b');
  assert.equal(shown.stage, 'verify');

  assert.notEqual(session(root, 'start', '--agent=x', `--from-handoff=${id}`).status, 0, 'başka ajana ayrılmış');
  const take = session(root, 'start', '--agent=b', `--from-handoff=${id}`);
  assert.equal(take.status, 0, take.stderr);
  const taken = state(root).sessions.find((s) => s.id === idOf(take));
  assert.deepEqual(taken.scope, ['src'], 'kapsam devirden gelir');
  assert.equal(taken.stage, 'verify');
  assert.notEqual(session(root, 'start', '--agent=b', `--from-handoff=${id}`).status, 0, 'devir iki kez alınmaz');
}));

test('show aktif oturum kimliğini de bulur (Q-007)', () => withTemp((root) => {
  const id = idOf(session(root, 'start', '--agent=a', '--scope=src'));
  const show = session(root, 'show', `--id=${id}`);
  assert.equal(show.status, 0, show.stderr);
  const shown = JSON.parse(show.stdout);
  assert.equal(shown.id, id);
  assert.equal(shown.status, 'active');
  assert.equal(shown.agent, 'a');
}));

test('release ve list', () => withTemp((root) => {
  const id = idOf(session(root, 'start', '--agent=a', '--scope=src'));
  assert.equal(session(root, 'release', `--id=${id}`, '--reason=bayat').status, 0);
  const s = state(root).sessions[0];
  assert.equal(s.status, 'released');
  assert.equal(s.summary, 'bayat');
  const list = session(root, 'list');
  assert.equal(list.status, 0);
  assert.match(list.stdout, /--- Aktif Oturumlar ---\n {2}\(yok\)/);
}));

test('gizli bilgiler kayda düşmez; redact eski kayıtları temizler', () => withTemp((root) => {
  const id = idOf(session(root, 'start', '--agent=a', '--scope=src'));
  const end = session(root, 'end', `--id=${id}`, '--summary=token=abc123 ve şifresi gizliDeğer', '--next=Authorization: Bearer xyz.789 ile dene', '--verification=https://u:parola9@host/x');
  assert.equal(end.status, 0, end.stderr);
  const raw = readFileSync(path.join(root, '.agents/sessions.json'), 'utf8') + readFileSync(path.join(root, '.agents/logs/sessions.jsonl'), 'utf8');
  for (const secret of ['abc123', 'gizliDeğer', 'xyz.789', 'parola9']) assert.ok(!raw.includes(secret), secret);
  assert.ok(raw.includes('[gizlendi]'));

  // Elle yazılmış eski bir kayıt: redact düzeltir, ikinci çalıştırma değiştirmez.
  const logFile = path.join(root, '.agents/logs/sessions.jsonl');
  writeFileSync(logFile, JSON.stringify({ id: 'eski', status: 'closed', summary: 'password: "a b c"' }) + '\n');
  const red = session(root, 'redact');
  assert.equal(red.status, 0);
  assert.match(red.stdout, /Geçmiş güncellendi: True/);
  assert.ok(!readFileSync(logFile, 'utf8').includes('a b c'));
  assert.match(session(root, 'redact').stdout, /Geçmiş güncellendi: False/);
}));

test('protectRecord ve pathWithin birim davranışı', () => {
  const r = { summary: 'API_KEY=xyz ve WIFI:T:WPA;S:ev;P:kablosuz1;;', next: '$env:TOKEN kullan', verification: '' };
  assert.equal(protectRecord(r), true);
  assert.ok(!r.summary.includes('xyz') && !r.summary.includes('kablosuz1'));
  assert.equal(r.next, '$env:TOKEN kullan', 'yer tutucu gizli sayılmaz');
  assert.ok(pathWithin('src/a.js', 'src'));
  assert.ok(!pathWithin('srcx/a.js', 'src'));
  assert.ok(pathWithin('herhangi', '*'));
  assert.ok(!existsSync(path.join(os.tmpdir(), 'yok-boyle-bir-sey')));
});
