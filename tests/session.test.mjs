// session.test.mjs — oturum kaydı, kapsam kilidi, devir ve gizli bilgi maskesi (scripts/lib/session.mjs).
// Komutlar gerçek CLI üzerinden çalışır: node scripts/keel.mjs session ...
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pathWithin, protectRecord } from '../scripts/lib/session.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(keel, 'scripts/keel.mjs');
const session = (root, ...args) => spawnSync(process.execPath, [cli, 'session', ...args, `--path=${root}`], { encoding: 'utf8' });
const idOf = (r) => r.stdout.trim().split(/\r?\n/).at(-1);
const state = (root) => JSON.parse(readFileSync(path.join(root, '.agents/sessions.json'), 'utf8'));

function withTemp(fn) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'keel-session-'));
  try { return fn(dir); } finally { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

process.env.KEEL_DELEGATED ??= '1'; // testler motor kökünü doğrudan çalıştırır (eski kit.mjs shim'i)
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
  assert.notEqual(session(root, 'end', `--id=${id}`, '--summary=x', '--next=y').status, 0, 'verification kanıtı zorunlu');
  const end = session(root, 'end', `--id=${id}`, '--summary=API eklendi', '--next=e2e koş', '--to-agent=b', '--verification=verify → 0 FAIL');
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

test('Q-009 posta kutusu: send → inbox → reply → ask cevabı', () => withTemp((root) => {
  const a = idOf(session(root, 'start', '--agent=ajan-a', '--scope=src'));
  const b = idOf(session(root, 'start', '--agent=ajan-b', '--scope=docs'));

  // a → b not; b inbox'ta görür, heartbeat de yüzeye çıkarır.
  const send = session(root, 'send', `--id=${a}`, `--to=${b}`, 'src/app.js eklendi, göz at');
  assert.equal(send.status, 0, send.stderr);
  const hb = session(root, 'heartbeat', `--id=${b}`);
  assert.match(hb.stdout, /\[mail\] 1 okunmamis mesaj/);
  assert.match(hb.stdout, /session inbox --id/);

  const inbox = session(root, 'inbox', `--id=${b}`);
  assert.equal(inbox.status, 0);
  assert.match(inbox.stdout, /note ← /);
  const mId = /\[(m-[^\]]+)\]/.exec(inbox.stdout)[1];

  // a'nın inbox'ı boş; b cevaplar → a inbox'ında answer.
  assert.match(session(root, 'inbox', `--id=${a}`).stdout, /mesaj yok/);
  assert.equal(session(root, 'reply', `--id=${b}`, `--to-msg=${mId}`, 'tamam, teslim aldım').status, 0);
  const ain = session(root, 'inbox', `--id=${a}`);
  assert.match(ain.stdout, /answer ← /);

  // Soru sor → cevap gelince ask kendini işaretler; ajan adıyla adresleme de çalışır.
  const ask = session(root, 'ask', '--id=ajan-a', '--to=ajan-b', 'hangi dal birleştirilecek?');
  assert.equal(ask.status, 0, ask.stderr);
  const qId = /gönderildi: (m-[^ ]+)/.exec(ask.stdout)[1];
  session(root, 'reply', `--id=${b}`, `--to-msg=${qId}`, 'develop');
  const q = JSON.parse(readFileSync(path.join(root, '.agents/sessions/mail.jsonl'), 'utf8').trim().split(/\r?\n/).map((l) => l).find((l) => l.includes(qId)));
  assert.equal(q.status, 'answered');
}));

test('Q-009: end yanıtsız soruda uyarır, release --to mesajları devreder', () => withTemp((root) => {
  const a = idOf(session(root, 'start', '--agent=a', '--scope=src'));
  const b = idOf(session(root, 'start', '--agent=b', '--scope=docs'));
  session(root, 'ask', `--id=${b}`, `--to=${a}`, 'devam edeyim mi?');

  const end = session(root, 'end', `--id=${a}`, '--summary=bitti', '--next=yok', '--verification=verify → 0 FAIL');
  assert.equal(end.status, 0, end.stderr);
  assert.match(end.stdout, /\[UYARI\] 1 yan.ts.z soru/);

  // b release --to c: a'ya gelen new mesajlar c'ye geçer + handover kaydı.
  const c = idOf(session(root, 'start', '--agent=c', '--scope=tests'));
  session(root, 'send', `--id=${a}`, `--to=${b}`, 'not bye'); // a kapandı ama gönderen kimliği serbest
  const rel = session(root, 'release', `--id=${b}`, '--reason=devir', `--to=${c}`);
  assert.equal(rel.status, 0, rel.stderr);
  const mail = readFileSync(path.join(root, '.agents/sessions/mail.jsonl'), 'utf8').trim().split(/\r?\n/).map((l) => JSON.parse(l));
  const moved = mail.filter((m) => m.to === c);
  assert.ok(moved.some((m) => m.kind === 'handover'), 'handover kaydı');
  assert.ok(moved.some((m) => m.body === 'not bye'), 'new mesaj devredildi');
}));

test('protectRecord sözcüklerin içini bozmaz, sırrı öbür alanda da gizler', () => {
  const r = { summary: '--token ile giriş eklendi, ailesi ile test edildi; first_pass: 1 hata, sürüm 0.51.1', next: 'silecek listeyi ile, Q-011' };
  assert.equal(protectRecord({ ...r }), false);
  const y = { summary: 'DB_PASSWORD=hunter2 sonra mysql -uroot -phunter2 app' };
  protectRecord(y);
  assert.ok(!y.summary.includes('hunter2'));
  const x = { summary: 'DB_PASSWORD=abc1', next: 'abc1 ile dene, xabc12 kalsın' };
  assert.equal(protectRecord(x), true);
  assert.deepEqual(x, { summary: 'DB_PASSWORD=[gizlendi]', next: '[gizlendi] ile dene, xabc12 kalsın' });
});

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

test('heartbeat --scope kapsamı genişletir; çakışan ve geçersiz yol eklenmez (Q-122)', () => withTemp((root) => {
  const id = idOf(session(root, 'start', '--agent=a', '--scope=src'));
  assert.equal(session(root, 'start', '--agent=b', '--scope=docs').status, 0);
  const scope = () => state(root).sessions.find((s) => s.id === id).scope;
  const ok = session(root, 'heartbeat', `--id=${id}`, '--scope=tests,src');
  assert.equal(ok.status, 0, ok.stderr); assert.deepEqual(scope(), ['src', 'tests']);
  const clash = session(root, 'heartbeat', `--id=${id}`, '--scope=docs/a.md');
  assert.equal(clash.status, 1); assert.match(clash.stdout, /\[ENGEL\] Kapsam cakismasi!/);
  assert.notEqual(session(root, 'heartbeat', `--id=${id}`, '--scope=../dis').status, 0);
  assert.notEqual(session(root, 'heartbeat', `--id=${id}`, '--scope=').status, 0);
  assert.deepEqual(scope(), ['src', 'tests'], 'reddedilen ekleme kaydı değiştirmez');
}));
