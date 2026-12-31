// session-remote.test.mjs — ayrı klonlar için uzak dal modu (ADR 0026, scripts/lib/session-remote.mjs).
// Yerel bir bare depo "origin" olur; A ve B aynı projenin iki ayrı klonudur (bulut ajanı gibi).
// Kayıt uzaktaki refs/keel/sessions başvurusunda paylaşılır; B'nin oturumu A'da görünür ve kapsamı korunur;
// B dalını teslim eder, A `session merge` ile kendi develop'una birleştirir. Keel develop ve master'a push etmez.
import './isolate.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertSessionBranch, fetchRegistry, pushRegistry, REGISTRY_REF } from '../scripts/lib/session-remote.mjs';
import { assertNoActiveSessions } from '../scripts/lib/sprint.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const keelCli = path.join(keel, 'scripts/keel.mjs');
const node = (cli, args, cwd) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', cwd });
const git = (cwd, args) => spawnSync('git', args, { cwd, encoding: 'utf8' });
const out = (r) => r.stdout + r.stderr;
const last = (r) => r.stdout.trim().split(/\r?\n/).at(-1);
const ident = (dir) => {
  git(dir, ['config', 'user.name', 'test']);
  git(dir, ['config', 'user.email', 'test@example.invalid']);
  git(dir, ['config', 'advice.ignoredHook', 'false']);
  git(dir, ['config', 'core.autocrlf', 'false']);
};
const remoteSha = (dir, ref) => git(dir, ['ls-remote', 'origin', ref]).stdout.trim().split(/\s+/)[0] ?? '';
const registry = (dir) => fetchRegistry({ name: 'origin', top: dir, rel: '' }).sessions;

function withClones(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-remote-'));
  const a = path.join(tmp, 'a'), b = path.join(tmp, 'b'), bare = path.join(tmp, 'origin.git');
  try {
    const r = node(keelCli, ['init', 'Uzak Proje', '--path', a, '--git', '--branch-strategy', 'develop-master', '--no-sdlc', '--non-interactive'], keel);
    assert.equal(r.status, 0, out(r));
    ident(a);
    assert.equal(git(tmp, ['init', '-q', '--bare', bare]).status, 0);
    git(a, ['remote', 'add', 'origin', bare]);
    assert.equal(git(a, ['push', '-q', 'origin', 'master', 'develop']).status, 0);
    const keelIc = (dir) => (args) => node(path.join(dir, '.agents/bin/keel.mjs'), args, dir);
    const on = keelIc(a)(['session', 'remote', 'on']);
    assert.equal(on.status, 0, out(on));
    git(a, ['commit', '-q', '-m', 'chore: session remote on', '--', 'agent.config.json']);
    assert.equal(git(a, ['push', '-q', 'origin', 'develop']).status, 0);
    assert.equal(git(tmp, ['clone', '-q', '--branch', 'develop', bare, b]).status, 0);
    ident(b);
    return fn({ a, b, bare, keelIc });
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

process.env.KEEL_DELEGATED ??= '1'; // testler motor kökünü doğrudan çalıştırır (eski kit.mjs shim'i)
test('yalnız oturum dalı: iş dalı, master ve biçimsiz ad reddedilir', () => {
  assert.doesNotThrow(() => assertSessionBranch('feature/bulut-1a2b3c4d', 'develop'));
  for (const b of ['develop', 'master', 'main', 'feature/', 'release/1.0', 'feature/../develop', '']) {
    assert.throws(() => assertSessionBranch(b, 'develop'), /yalnız oturum dalına/);
  }
});

test('ayrı klonlar aynı kaydı görür; kapsam klonlar arası korunur; teslim ve session merge; keel develop/master\'a push etmez', () => withClones(({ a, b, bare, keelIc }) => {
  const card = JSON.parse(readFileSync(path.join(a, 'agent.config.json'), 'utf8'));
  assert.equal(card.sessionRemote, 'origin');
  assert.ok(remoteSha(a, REGISTRY_REF), 'kayıt başvurusu uzakta');
  const developBefore = remoteSha(a, 'refs/heads/develop');
  const masterBefore = remoteSha(a, 'refs/heads/master');

  // B (bulut klonu) oturum açar: uzak modda tek oturum da izole açılır.
  const sb = keelIc(b)(['session', 'start', '--agent', 'bulut', '--scope', 'src']);
  assert.equal(sb.status, 0, out(sb));
  const idB = last(sb);
  const recB = registry(b).find((s) => s.id === idB);
  assert.ok(recB, 'kayıt uzakta');
  assert.equal(recB.isolated, true);
  assert.match(recB.branch, /^feature\/bulut-[0-9a-f]{8}$/);
  const raw = git(bare, ['show', `${REGISTRY_REF}:sessions.json`]).stdout;
  assert.ok(raw.includes(idB) && !raw.includes('"worktree"') && !raw.includes(b), 'yerel yol uzağa yazılmaz');
  const wtB = path.join(b, '.agentwork/worktrees', recB.branch.replace('feature/', ''));
  assert.ok(existsSync(wtB));

  // A, B'nin oturumunu görür ve aynı kapsamla açamaz.
  const listA = keelIc(a)(['session', 'list']);
  assert.match(listA.stdout, new RegExp(`${idB}.*baska klonda`));
  const clash = keelIc(a)(['session', 'start', '--agent', 'yerel', '--scope', 'src/a.js']);
  assert.equal(clash.status, 1); assert.match(out(clash), /Kapsam cakismasi/);
  // Başka klonun oturumu A'nın dal değiştiren komutlarını durdurmaz.
  assert.doesNotThrow(() => assertNoActiveSessions(a, 'sprint close'));

  // B kendi ağacında commit atar; dal uzağa gider.
  mkdirSync(path.join(wtB, 'src'), { recursive: true });
  writeFileSync(path.join(wtB, 'src/a.js'), 'export const a = 1;\n');
  const cp = keelIc(wtB)(['checkpoint', '--session-id', idB, '--files', 'src/a.js', '--no-docs', 'test', '--message', 'feat: a']);
  assert.equal(cp.status, 0, out(cp));
  assert.match(cp.stdout, /uzak\s+: origin\/feature\/bulut-/);
  assert.equal(remoteSha(b, `refs/heads/${recB.branch}`), git(wtB, ['rev-parse', 'HEAD']).stdout.trim());

  // A'da iş dalı ilerler (B'nin teslimden önce alması gerekir): A develop'a commit atıp gönderir.
  writeFileSync(path.join(a, 'notes.md'), '# Notlar\n');
  git(a, ['add', 'notes.md']); git(a, ['commit', '-q', '--no-verify', '-m', 'docs: notes']);
  assert.equal(git(a, ['push', '-q', 'origin', 'develop']).status, 0);
  const developMid = remoteSha(a, 'refs/heads/develop');

  // B teslim eder: güncel develop'u alır, kapılar, push; ağaç ve yerel dal kalkar, kayıt "teslim edildi".
  const hand = keelIc(b)(['session', 'end', '--id', idB, '--merge', '--summary', 'a eklendi', '--skip-gates', '--verification', 'verify 0']);
  assert.equal(hand.status, 0, out(hand));
  assert.match(hand.stdout, /teslim edildi/);
  assert.ok(!existsSync(wtB), 'B ağacı kalktı');
  assert.equal(git(b, ['branch', '--list', recB.branch]).stdout.trim(), '');
  const ready = registry(a).find((s) => s.id === idB);
  assert.equal(ready.status, 'active'); assert.equal(ready.mergeState, 'ready');
  assert.match(keelIc(a)(['session', 'list']).stdout, /TESLIM EDILDI/);

  // A birleştirir: develop yerelde ilerler, uzak oturum dalı silinir, kayıt kapanır.
  const merge = keelIc(a)(['session', 'merge', '--all', '--skip-gates']);
  assert.equal(merge.status, 0, out(merge));
  assert.ok(existsSync(path.join(a, 'src/a.js')), 'iş A\'nın develop\'una geldi');
  assert.equal(git(a, ['branch', '--show-current']).stdout.trim(), 'develop');
  assert.equal(remoteSha(a, `refs/heads/${recB.branch}`), '', 'uzak oturum dalı silindi');
  assert.match(merge.stdout, /git push origin develop/);
  const closed = registry(a).find((s) => s.id === idB);
  assert.equal(closed.status, 'closed'); assert.equal(closed.merge.into, 'develop');
  assert.equal(git(a, ['status', '--porcelain']).stdout.trim(), '');

  // Keel iş dalını ve master'ı hiç göndermedi (develop'u yalnız test elle gönderdi).
  assert.equal(remoteSha(a, 'refs/heads/develop'), developMid);
  assert.notEqual(developMid, developBefore);
  assert.equal(remoteSha(a, 'refs/heads/master'), masterBefore);
}));

test('devir klon değiştirir: B bırakır, A aynı daldan sürdürür; kayıt yazımı karşılaştır-değiştir', () => withClones(({ a, b, keelIc }) => {
  const sb = keelIc(b)(['session', 'start', '--agent', 'bulut', '--scope', 'lib']);
  assert.equal(sb.status, 0, out(sb));
  const idB = last(sb);
  const recB = registry(b).find((s) => s.id === idB);
  const wtB = path.join(b, '.agentwork/worktrees', recB.branch.replace('feature/', ''));
  mkdirSync(path.join(wtB, 'lib'), { recursive: true });
  writeFileSync(path.join(wtB, 'lib/x.js'), 'export const x = 1;\n');
  assert.equal(keelIc(wtB)(['checkpoint', '--session-id', idB, '--files', 'lib/x.js', '--no-docs', 'test', '--message', 'feat: x']).status, 0);
  const end = keelIc(b)(['session', 'end', '--id', idB, '--summary', 'yarim', '--next', 'testleri yaz', '--to-agent', 'yerel', '--verification', 'verify 0']);
  assert.equal(end.status, 0, out(end));

  // A devralır: dal uzaktan gelir, aynı dalda sürer.
  const sa = keelIc(a)(['session', 'start', '--agent', 'yerel', '--from-handoff', idB]);
  assert.equal(sa.status, 0, out(sa));
  assert.match(sa.stdout, /devirden devralindi/);
  const idA = last(sa);
  const recA = registry(a).find((s) => s.id === idA);
  assert.equal(recA.branch, recB.branch);
  const wtA = path.join(a, '.agentwork/worktrees', recA.branch.replace('feature/', ''));
  assert.ok(existsSync(path.join(wtA, 'lib/x.js')), 'B\'nin işi A\'nın ağacında');

  // Karşılaştır-değiştir: bayat uçtan yazım reddedilir, güncel uçtan kabul edilir.
  const remote = { name: 'origin', top: a, rel: '' };
  const cur = fetchRegistry(remote);
  assert.equal(pushRegistry(remote, cur.sha, cur.sessions, 'test'), true);
  assert.equal(pushRegistry(remote, cur.sha, cur.sessions, 'bayat'), false, 'bayat uç reddedildi');

  // A teslim edip kendi birleştirir.
  writeFileSync(path.join(wtA, 'lib/y.js'), 'export const y = 2;\n');
  assert.equal(keelIc(wtA)(['checkpoint', '--session-id', idA, '--files', 'lib/y.js', '--no-docs', 'test', '--message', 'feat: y']).status, 0);
  assert.equal(keelIc(a)(['session', 'end', '--id', idA, '--merge', '--skip-gates', '--verification', 'verify 0']).status, 0);
  const m = keelIc(a)(['session', 'merge', '--id', idA, '--skip-gates']);
  assert.equal(m.status, 0, out(m));
  assert.ok(existsSync(path.join(a, 'lib/x.js')) && existsSync(path.join(a, 'lib/y.js')));

  // Teslim edilmemiş oturum birleştirilmez; uzak mod kapatılınca kayıt uzakta kalır.
  const sc = keelIc(a)(['session', 'start', '--agent', 'yerel', '--scope', 'docs/x']);
  const idC = last(sc);
  const early = keelIc(a)(['session', 'merge', '--id', idC]);
  assert.notEqual(early.status, 0); assert.match(out(early), /henüz teslim edilmedi/);
  const off = keelIc(a)(['session', 'remote', 'off']);
  assert.notEqual(off.status, 0, 'bu klonda aktif oturum varken kapanmaz');
  assert.equal(keelIc(a)(['session', 'release', '--id', idC]).status, 0);
  const off2 = keelIc(a)(['session', 'remote', 'off']);
  assert.equal(off2.status, 0, out(off2));
  assert.equal(JSON.parse(readFileSync(path.join(a, 'agent.config.json'), 'utf8')).sessionRemote, undefined);
  assert.ok(remoteSha(a, REGISTRY_REF));
}));
