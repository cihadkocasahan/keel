// gonderim-kenar.test.mjs — push, birleştirme ve checkpoint kapılarının bağımsız incelemede kırılan kenar durumları (ADR 0052).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { memorySink } from '../scripts/lib/memory-sink.mjs';
import { trivialProblem, pushProblems } from '../scripts/lib/safety.mjs';
import { makeHooksExecutable } from '../scripts/lib/util.mjs';
import { blocked, git, KEY, keelRun, put, raw, run, withRemote } from './push-gate-repo.mjs';

const lines = (n, x = 'a') => Array.from({ length: n }, (_, i) => `export const ${x}${i} = ${i};`).join('\n') + '\n';
const utf16 = (t) => Buffer.from(`\ufeff${t}`, 'utf16le');
// Windows'taki durum: dosya sistemi izin tutmaz, izin yalnız git dizinindedir.
const gainX = (root) => {
  git(root, 'config', 'core.fileMode', 'false');
  git(root, 'update-index', '--chmod=-x', '.githooks/pre-push'); git(root, 'commit', '-q', '--allow-empty', '--no-verify', '-m', 'chore: x');
};
const cp = (root, files) => keelRun(root, 'checkpoint', '--message=chore: h', `--files=${files}`, '--skip-gates', '--trivial=deneme');

test('checkpoint: izin commit\'i silinen, yeni ve yok sayılan dosyada gerçek dizini bozmaz', () => withRemote(({ root }) => {
  gainX(root);
  raw(root, 'sil.txt', 's\n'); put(root, '.gitignore', readFileSync(path.join(root, '.gitignore'), 'utf8') + '\nzorla.txt\n'); git(root, 'commit', '-qam', 'chore: i', '--no-verify');
  keelRun(root, 'open', '--task', 'a');
  git(root, 'update-index', '--chmod=+x', '.githooks/pre-push');
  git(root, 'rm', '-q', 'sil.txt'); put(root, 'yeni.txt', 'y\n'); put(root, 'docs/a b ş.md', 'd\n'); put(root, 'zorla.txt', 'z\n'); git(root, 'add', '-f', 'zorla.txt');
  const r = cp(root, '.githooks/pre-push,sil.txt,yeni.txt,docs/a b ş.md,zorla.txt');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(git(root, 'ls-tree', 'HEAD', '.githooks/pre-push'), /^100755/);
  assert.equal(git(root, 'diff', '--cached', '--name-status'), '', 'gerçek dizin HEAD ile aynı');
  assert.ok(git(root, 'ls-tree', '-r', '--name-only', 'HEAD').includes('yeni.txt'));
}));

test('checkpoint: süren birleştirmede öbür tarafın dosyalarını düşüren commit atılmaz', () => withRemote(({ root }) => {
  gainX(root);
  git(root, 'switch', '-q', '-c', 'yan'); git(root, 'update-index', '--chmod=+x', '.githooks/pre-push'); raw(root, 'diger.txt', 'd\n');
  git(root, 'switch', '-q', 'develop'); raw(root, 'ana.txt', 'a\n');
  git(root, 'merge', '-q', '--no-commit', 'yan');
  keelRun(root, 'open', '--task', 'a');
  const head = git(root, 'rev-parse', 'HEAD');
  assert.notEqual(cp(root, '.githooks/pre-push').status, 0);
  assert.equal(git(root, 'rev-parse', 'HEAD'), head);
  assert.match(git(root, 'diff', '--cached', '--name-only'), /diger\.txt/);
}));

test('push: birleştirmede git\'in ikili saydığı dosya da okunur; yandan gelen eski içerik suçlanmaz', () => withRemote(({ root }) => {
  git(root, 'switch', '-q', '-c', 'yan'); raw(root, 'y.txt', 'y\n'); git(root, 'switch', '-q', 'develop'); raw(root, 'a.txt', 'a\n');
  git(root, 'merge', '-q', '--no-commit', 'yan'); writeFileSync(path.join(root, 'u16.txt'), utf16('temiz\n')); git(root, 'add', 'u16.txt'); git(root, 'commit', '-q', '--no-verify', '-m', 'Merge temiz');
  git(root, 'push', '-q', 'origin', 'develop');
  git(root, 'switch', '-q', 'yan'); raw(root, 'y.txt', 'y2\n'); git(root, 'switch', '-q', 'develop'); raw(root, 'a.txt', 'a2\n');
  git(root, 'merge', '-q', '--no-commit', 'yan'); writeFileSync(path.join(root, 'g16.txt'), utf16(`a\nk=${KEY}\n`)); git(root, 'add', 'g16.txt'); git(root, 'commit', '-q', '--no-verify', '-m', 'Merge');
  for (const v of ['separate', 'first-parent', 'off']) { git(root, 'config', 'log.diffMerges', v); blocked(run(root, 'push', 'origin', 'develop'), /sır: [0-9a-f]{7,} g16\.txt:2 ghp_…/, v); }
}));

test('push: uzak deponun adresi değiştiyse ya da ikinci adres varsa eski kayda güvenilmez', () => withRemote(({ tmp, root }) => {
  raw(root, 'g.txt', `k=${KEY}\n`); git(root, 'push', '-q', '--no-verify', 'origin', 'develop');
  raw(root, 'b.txt', 'b\n');
  git(root, 'switch', '-q', '-c', 'is/yeni'); git(root, 'push', '-q', 'origin', 'is/yeni'); // aynı depoda zaten var: durmaz
  git(tmp, 'init', '-q', '--bare', 'acik.git');
  git(root, 'remote', 'set-url', '--add', '--push', 'origin', '../uzak.git'); git(root, 'remote', 'set-url', '--add', '--push', 'origin', '../acik.git');
  blocked(run(root, 'push', 'origin', 'develop'), /sır: /, 'ikinci adres');
  git(root, 'config', '--unset-all', 'remote.origin.pushurl'); git(root, 'remote', 'set-url', 'origin', '../acik.git');
  blocked(run(root, 'push', 'origin', 'develop'), /sır: /, 'değişen adres');
  assert.equal(git(root, 'ls-remote', '../acik.git'), '');
}));

test('push: çok sayıda etiket geçer; commit göstermeyen etiket ve git replace taramayı atlatmaz', () => withRemote(({ root }) => {
  const sha = git(root, 'rev-parse', 'HEAD');
  const u = spawnSync('git', ['-C', root, 'update-ref', '--stdin'], { input: Array.from({ length: 900 }, (_, i) => `create refs/tags/v${i} ${sha}\n`).join('') }); assert.equal(u.status, 0);
  git(root, 'push', '-q', 'origin', '--tags');
  put(root, 'x', `k=${KEY}\n`); const blob = git(root, 'hash-object', '-w', 'x'); git(root, 'tag', 'sizinti', blob);
  blocked(run(root, 'push', 'origin', 'sizinti'), /sizinti.*commit göstermiyor/);
  raw(root, 'g.txt', `k=${KEY}\n`); const bad = git(root, 'rev-parse', 'HEAD');
  git(root, 'reset', '-q', '--hard', 'HEAD^'); raw(root, 'g.txt', 'temiz\n'); const good = git(root, 'rev-parse', 'HEAD');
  git(root, 'reset', '-q', '--hard', bad); git(root, 'replace', bad, good);
  blocked(run(root, 'push', 'origin', 'develop'), /sır: /);
}));

test('push: boşluklu kaynak adı doğru okunur, adresteki parola yazılmaz', () => withRemote(({ root }) => {
  raw(root, 'a.txt', 'a\n');
  git(root, 'push', '-q', 'origin', 'HEAD@{0 seconds ago}:refs/heads/develop');
  const p = pushProblems(root, 'https://u:cokgizli@ornek.com/x.git', `refs/heads/develop ${'0'.repeat(40)} refs/heads/develop ${git(root, 'rev-parse', 'HEAD')}\n`);
  assert.ok(!pushProblems(root, 'https://u:cok@gizli@ornek.com/x.git', `refs/heads/develop ${'0'.repeat(40)} refs/heads/develop ${git(root, 'rev-parse', 'HEAD')}\n`)[0].includes('gizli'));
  assert.equal(p.length, 1); assert.ok(!p[0].includes('cokgizli') && p[0].includes('ornek.com'), p[0]);
}));

test('pre-push.local: gönderilecek bir şey yoksa boş girdi alır', () => withRemote(({ root }) => {
  put(root, '.githooks/pre-push.local', '#!/bin/sh\nn=0; while read -r l; do n=$((n+1)); done; echo "satir=$n" >&2\n'); chmodSync(path.join(root, '.githooks/pre-push.local'), 0o755);
  assert.match(run(root, 'push', 'origin', 'develop').stderr, /satir=0/);
}));

test('Trivial: konu, öznitelik ya da UTF-16 ile atlatılmaz; ad değiştirme sayılmaz; ölçülemezse durur', () => withRemote(({ root }) => {
  const commit = (m) => run(root, 'commit', '-m', `${m}\n\nTrivial: deneme`);
  put(root, 'src/a.js', lines(300)); git(root, 'add', 'src');
  blocked(commit('chore(keel): benim işim'), /300 kod satırı/);
  put(root, '.git/info/attributes', '*.js -diff\n');
  blocked(commit('chore: a'), /300 kod satırı/);
  writeFileSync(path.join(root, 'src/b.ps1'), utf16(lines(150))); git(root, 'add', 'src');
  blocked(commit('chore: a'), /45\d kod satırı/);
  rmSync(path.join(root, '.git/info/attributes')); git(root, 'commit', '-q', '--no-verify', '-m', 'chore: kur');
  // Ad değişikliği: git mv ile sahnede, düz taşıma ile checkpoint'te.
  git(root, 'mv', 'src/a.js', 'src/c.js'); assert.equal(trivialProblem(root), '');
  git(root, 'reset', '-q', '--hard'); renameSync(path.join(root, 'src/a.js'), path.join(root, 'src/d.js'));
  assert.equal(trivialProblem(root, { files: ['src/a.js', 'src/d.js'] }), '');
  assert.equal(git(root, 'diff', '--cached', '--name-only'), '', 'ölçüm gerçek dizine dokunmaz');
  git(root, 'config', 'diff.algorithm', 'boyle-yok');
  assert.match(trivialProblem(root), /ölçülemedi/);
}));

test('Trivial: ad değiştirerek ya da chore(keel) konusuyla kod kaçırılmaz; resim ve silinmiş sahne yanlış alarm vermez', () => withRemote(({ root }) => {
  const n = (files) => trivialProblem(root, { files });
  raw(root, 'tests/buyuk.test.js', lines(300)); raw(root, 'notlar.txt', lines(300, 'b'));
  mkdirSync(path.join(root, 'src'), { recursive: true });
  git(root, 'mv', 'tests/buyuk.test.js', 'src/buyuk.js'); assert.match(trivialProblem(root), /300 kod satırı/);
  git(root, 'reset', '-q', '--hard'); mkdirSync(path.join(root, 'src'), { recursive: true });
  git(root, 'mv', 'notlar.txt', 'src/notlar.js'); assert.match(trivialProblem(root), /300 kod satırı/);
  git(root, 'reset', '-q', '--hard');
  put(root, 'src/k.js', lines(300)); git(root, 'add', 'src');
  blocked(run(root, 'commit', '-m', 'chore(keel): benim işim'), /300 kod satırı/);
  git(root, 'reset', '-q', '--hard');
  // Keel’in kendi dosyaları ve silinenler yükseltme commit'ini durdurmaz.
  raw(root, '.agents/bin/lib/eski.mjs', lines(300)); git(root, 'rm', '-q', '.agents/bin/lib/eski.mjs');
  const up = run(root, 'commit', '-m', 'chore(keel): upgrade'); assert.equal(up.status, 0, up.stderr);
  put(root, 'src/logo.png', Buffer.from(Array.from({ length: 60000 }, (_, i) => (i * 7919) % 256))); assert.equal(n(['src/logo.png']), '');
  put(root, 'gitti.txt', 'x\n'); git(root, 'add', 'gitti.txt'); rmSync(path.join(root, 'gitti.txt')); assert.equal(n(['gitti.txt', 'src/logo.png']), '');
  put(root, '.git/info/attributes', '*.js -diff\n');
  for (let i = 0; i < 150; i++) put(root, `src/c/${i}.js`, 'x\n');
  const t0 = Date.now(); assert.match(n(Array.from({ length: 150 }, (_, i) => `src/c/${i}.js`)), /150 kod satırı/); assert.ok(Date.now() - t0 < 10000, `${Date.now() - t0} ms`);
}));

test('hook izni: projenin kendi dosyaları sahnelenmez', { skip: process.platform !== 'win32' }, () => withRemote(({ root }) => {
  put(root, '.githooks/notlar.txt', 'n\n'); put(root, '.githooks/pre-push.local', '#!/bin/sh\n');
  assert.deepEqual(makeHooksExecutable(root).filter((f) => /notlar|local/.test(f)), []);
  assert.equal(git(root, 'diff', '--cached', '--name-only', '--diff-filter=A'), '');
}));

test('mem0: test koşusundaki commit notu gerçek belleğe gitmez', async () => withRemote(async ({ tmp, root }) => {
  const iz = path.join(tmp, 'cagrildi');
  mkdirSync(path.join(root, '.agentwork'), { recursive: true });
  put(root, '.mcp.json', JSON.stringify({ mcpServers: { mem0: { command: process.execPath, args: ['-e', `require('fs').writeFileSync(${JSON.stringify(iz)}, 'x')`] } } }));
  const out = []; await memorySink(root, { message: 'chore: x' }, (l) => out.push(l));
  assert.ok(!existsSync(iz)); assert.match(out.join('\n'), /mem0 {2}: atlandı/);
}));
