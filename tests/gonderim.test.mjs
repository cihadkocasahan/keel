// gonderim.test.mjs — push kapısı, birleştirme taraması ve Trivial sınırı gerçek git depolarında (ADR 0052).
import './yalit.mjs';
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initProject } from '../scripts/lib/init.mjs';

const kit = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const KEY = ['gh', 'p_', 'aB3dE5gH7jK9mN1pQ3sT5vX7zA9cE1gH3jK5'].join('');
const run = (cwd, ...a) => spawnSync('git', ['-C', cwd, ...a], { encoding: 'utf8' });
const git = (cwd, ...a) => { const r = run(cwd, ...a); assert.equal(r.status, 0, `git ${a.join(' ')}\n${r.stdout}${r.stderr}`); return r.stdout.trim(); };
const put = (root, f, t) => { mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); writeFileSync(path.join(root, f), t); };
// Hook'suz commit: --no-verify ile atılmış ya da başka bilgisayardan gelmiş commit'in karşılığı.
const raw = (root, f, t, msg = 'chore: x') => { put(root, f, t); git(root, 'add', '--', f); git(root, 'commit', '-q', '--no-verify', '-m', msg); };

// Kurulum yavaştır: bir kez yapılır, her test kendi kopyasında çalışır.
const base = mkdtempSync(path.join(os.tmpdir(), 'kit-gonderim-'));
after(() => rmSync(base, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
{
  const root = path.join(base, 'taban/p');
  initProject(kit, { name: 'Gonderim', target: root, stack: 'generic', log: () => {} });
  git(base, 'init', '-q', '--bare', '-b', 'master', 'taban/uzak.git');
  git(root, 'init', '-q', '-b', 'master');
  for (const [k, v] of [['user.name', 'Deneme Kisi'], ['user.email', 'kisi@ornek.com'], ['core.autocrlf', 'false']]) git(root, 'config', k, v);
  git(root, 'add', '-A'); git(root, 'commit', '-q', '-m', 'init');
  git(root, 'switch', '-q', '-c', 'develop');
  git(root, 'remote', 'add', 'origin', '../uzak.git');
  git(root, 'push', '-q', 'origin', 'master', 'develop');
  git(root, 'config', 'core.hooksPath', '.githooks');
}
let no = 0;
function withRemote(fn) {
  const tmp = path.join(base, `t${++no}`);
  cpSync(path.join(base, 'taban'), tmp, { recursive: true });
  return fn({ tmp, root: path.join(tmp, 'p') });
}
const blocked = (r, re, why) => { assert.notEqual(r.status, 0, why); assert.match(r.stderr + r.stdout, re, why); };

test('push: uzaktaki commit ezilmez, paylaşılan dal silinmez; kendi dalın serbesttir', () => withRemote(({ tmp, root }) => {
  const other = path.join(tmp, 'baska');
  git(tmp, 'clone', '-q', '-b', 'develop', 'uzak.git', 'baska');
  for (const [k, v] of [['user.name', 'Baska'], ['user.email', 'baska@ornek.com']]) git(other, 'config', k, v);
  raw(other, 'uzak.txt', 'x\n'); git(other, 'push', '-q', 'origin', 'develop');
  raw(root, 'yerel.txt', 'y\n');
  blocked(run(root, 'push', '--force', 'origin', 'develop'), /\[BLOCKED\] push: origin\/develop.*git fetch origin/, 'uzaktaki commit hiç indirilmemiş');
  git(root, 'fetch', '-q', 'origin');
  blocked(run(root, 'push', '--force', 'origin', 'develop'), /origin\/develop dalında bizde olmayan 1 commit/);
  git(root, 'merge', '-q', '--no-edit', 'origin/develop');
  git(root, 'push', '-q', 'origin', 'develop');
  blocked(run(root, 'push', 'origin', '--delete', 'develop'), /develop dalı silinemez/);
  // Kişisel dal: rebase sonrası force ve silme olağandır.
  git(root, 'switch', '-q', '-c', 'is/a'); raw(root, 'a.txt', '1\n'); git(root, 'push', '-q', 'origin', 'is/a');
  git(root, 'commit', '-q', '--amend', '--no-verify', '-m', 'chore: y');
  git(root, 'push', '-q', '--force', 'origin', 'is/a');
  git(root, 'push', '-q', 'origin', '--delete', 'is/a');
}));

test('push: projenin kendi adımı (pre-push.local) çalışır ve durdurabilir', () => withRemote(({ root }) => {
  put(root, '.githooks/pre-push.local', '#!/bin/sh\necho "yerel $1 $(cut -d" " -f3)" >&2\n[ ! -f dur ]\n');
  raw(root, 'a.txt', '1\n');
  const r = run(root, 'push', 'origin', 'develop');
  assert.equal(r.status, 0, r.stderr); assert.match(r.stderr, /yerel origin refs\/heads\/develop/);
  raw(root, 'dur', 'x\n');
  assert.notEqual(run(root, 'push', 'origin', 'develop').status, 0);
}));

test('push: gönderilecek commit\'lerdeki anahtar durur; sonradan silinmiş olsa da', () => withRemote(({ tmp, root }) => {
  git(root, 'switch', '-q', '-c', 'yan'); raw(root, 'gizli.txt', `a\nk=${KEY}\n`);
  git(root, 'switch', '-q', 'develop');
  git(root, 'cherry-pick', 'yan'); // hiçbir commit hook'u çalışmaz
  raw(root, 'gizli.txt', 'temiz\n');
  const r = run(root, 'push', 'origin', 'develop');
  blocked(r, /\[BLOCKED\] sır: [0-9a-f]{7,} gizli\.txt:2 ghp_…/);
  assert.ok(!(r.stderr + r.stdout).includes(KEY), 'değer ekrana yazılmaz');
  assert.equal(git(root, 'ls-remote', 'origin', 'refs/heads/develop').split('\t')[0], git(root, 'rev-parse', 'origin/develop'));
  // Bir depoya gitmiş olması öbürüne serbestlik vermez.
  git(root, 'push', '-q', '--no-verify', 'origin', 'develop');
  git(root, 'push', 'origin', 'develop');
  raw(root, 'b.txt', 'b\n'); git(root, 'push', '-q', 'origin', 'develop');
  git(tmp, 'init', '-q', '--bare', 'acik.git'); git(root, 'remote', 'add', 'acik', path.join(tmp, 'acik.git'));
  blocked(run(root, 'push', 'acik', 'develop'), /sır: /);
}));

test('push: birleştirme commit\'inin kendi içindeki anahtar da görülür', () => withRemote(({ root }) => {
  git(root, 'switch', '-q', '-c', 'yan'); raw(root, 'c.txt', 'yan\n');
  git(root, 'switch', '-q', 'develop'); raw(root, 'c.txt', 'ana\n');
  assert.notEqual(run(root, 'merge', '-q', 'yan').status, 0, 'çakışma beklenir');
  put(root, 'c.txt', `ana\nyan\nk=${KEY}\n`); git(root, 'add', 'c.txt'); git(root, 'commit', '-q', '--no-verify', '-m', "Merge branch 'yan'");
  blocked(run(root, 'push', 'origin', 'develop'), /sır: [0-9a-f]{7,} c\.txt:3 ghp_…/);
}));

test('merge: gelen dalda anahtar varsa birleştirme commit\'i atılmaz', () => withRemote(({ root }) => {
  git(root, 'switch', '-q', '-c', 'yan'); raw(root, 'gizli.txt', `k=${KEY}\n`);
  git(root, 'switch', '-q', 'develop'); raw(root, 'd.txt', 'd\n');
  const head = git(root, 'rev-parse', 'HEAD');
  blocked(run(root, 'merge', '--no-edit', 'yan'), /\[BLOCKED\] sır: gizli\.txt:1/);
  assert.equal(git(root, 'rev-parse', 'HEAD'), head);
  git(root, 'merge', '--abort');
  git(root, 'switch', '-q', 'yan'); raw(root, 'gizli.txt', 'temiz\n'); git(root, 'switch', '-q', 'develop');
  git(root, 'merge', '-q', '--no-edit', 'yan');
}));

test('checkpoint: hook çalıştırma izni commit\'e girer, başkasının sahnesi karışmaz', () => withRemote(({ root }) => {
  git(root, 'config', 'core.fileMode', 'false');
  git(root, 'update-index', '--chmod=-x', '.githooks/pre-push', '.githooks/commit-msg'); git(root, 'commit', '-q', '--allow-empty', '--no-verify', '-m', 'chore: x');
  git(root, 'update-index', '--chmod=+x', '.githooks/pre-push', '.githooks/commit-msg');
  put(root, 'docs/not.md', 'yeni\n'); put(root, 'baska.txt', 'b\n'); git(root, 'add', 'baska.txt');
  spawnSync(process.execPath, [path.join(root, '.agents/bin/kit.mjs'), 'open', '--task', 'a'], { cwd: root, env: { ...process.env, KEEL_SOHBET: '0', KEEL_KIT_DIR: kit } });
  const r = spawnSync(process.execPath, [path.join(root, '.agents/bin/kit.mjs'), 'checkpoint', '--message=chore: hooks', '--files=.githooks/pre-push,docs/not.md', '--skip-gates', '--trivial=deneme'],
    { cwd: root, encoding: 'utf8', env: { ...process.env, KEEL_SOHBET: '0', KEEL_KIT_DIR: kit } });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(git(root, 'ls-tree', 'HEAD', '.githooks/pre-push'), /^100755/);
  assert.match(git(root, 'ls-tree', 'HEAD', '.githooks/commit-msg'), /^100644/, 'seçilmeyen dosya girmez');
  assert.equal(git(root, 'show', '--name-only', '--format=', 'HEAD').split('\n').filter((f) => !f.startsWith('.agents/')).join(), '.githooks/pre-push,docs/not.md');
  assert.equal(git(root, 'diff', '--cached', '--name-only').split('\n').sort().join(), '.githooks/commit-msg,baska.txt');
}));

test('Trivial: küçük kod değişikliği geçer, büyüğü talimat ister; test ve belge sayılmaz', () => withRemote(({ root }) => {
  const lines = (n, x = 'a') => Array.from({ length: n }, (_, i) => `export const ${x}${i} = ${i};`).join('\n') + '\n';
  const commit = (msg) => run(root, 'commit', '-m', `${msg}\n\nTrivial: deneme`);
  put(root, 'src/a.js', lines(100)); put(root, 'tests/a.test.js', lines(400)); put(root, 'docs/a.md', 'metin\n'.repeat(400));
  git(root, 'add', 'src', 'tests', 'docs');
  let r = commit('fix: a'); assert.equal(r.status, 0, r.stderr);
  put(root, 'src/b.js', lines(101, 'b')); git(root, 'add', 'src');
  for (const m of ['fix: b', 'chore: b']) blocked(commit(m), /Trivial.*101 kod satırı.*en çok 100/);
  // checkpoint aynı ölçüyle, commit'e gelmeden söyler; izlenmeyen dosya da sayılır.
  git(root, 'reset', '-q');
  const env = { ...process.env, KEEL_SOHBET: '0', KEEL_KIT_DIR: kit };
  const kitRun = (...a) => { const x = spawnSync(process.execPath, [path.join(root, '.agents/bin/kit.mjs'), ...a], { cwd: root, encoding: 'utf8', env }); return { status: x.status, stdout: x.stdout, stderr: x.stderr }; };
  kitRun('open', '--task', 'a');
  blocked(kitRun('checkpoint', '--message=fix: b', '--files=src/b.js', '--skip-gates', '--no-docs=deneme', '--trivial=deneme'), /Trivial.*101 kod satırı/);
  // Kitin yazdığı dosya projenin işi sayılmaz; ama elle değiştirilirse sayılır.
  put(root, '.agents/bin/kit.mjs', readFileSync(path.join(root, '.agents/bin/kit.mjs'), 'utf8') + lines(101, 'k')); git(root, 'add', '.agents/bin');
  blocked(commit('fix: k'), /kod satırı/);
}));
