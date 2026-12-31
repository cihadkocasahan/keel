// guvence.test.mjs — gönderim ve inceleme güvencesi (ADR 0046): risk, zayıflayan test, yerel Linux koşusu, sürüm şartı.
import './isolate.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { assuranceProblems, describeLoss, ownFiles, riskOf, runLinux, testLoss } from '../scripts/lib/safety.mjs';

function withRepo(fn) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'keel-guvence-'));
  const put = (f, t) => { mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); writeFileSync(path.join(root, f), t); };
  const git = (...a) => { const r = spawnSync('git', ['-C', root, '-c', 'user.name=Deneme Kisi', '-c', 'user.email=kisi@ornek.com', '-c', 'core.autocrlf=false', ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
  const commit = (m) => { git('add', '-A'); git('commit', '-q', '-m', m); return git('rev-parse', 'HEAD'); };
  try { git('init', '-q'); return fn({ root, put, git, commit }); } finally { rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
const T = (n) => `test('${n}', () => {});\n`;

test('risk: belge ve test düşük, kod normal, kapı, göç, yetki ve veri yüksek', () => {
  assert.equal(riskOf(['docs/a.md', 'tests/login.test.mjs']).duzey, 'düşük');
  assert.equal(riskOf(['src/list.ts', 'src/author.ts']).duzey, 'normal');
  for (const f of ['.githooks/pre-commit', 'migrations/0.1.0.mjs', 'src/auth-service.ts', 'db/x.sql', 'Dockerfile', '.github/workflows/ci.yml']) assert.equal(riskOf(['docs/a.md', f]).duzey, 'yüksek', f);
});

test('zayıflayan test görülür; taşınan ve çoğalan test uyarı vermez', () => withRepo(({ root, put, commit }) => {
  put('tests/a.test.mjs', T('1') + T('2') + T('3')); put('src/a.js', '1'); commit('ilk');
  put('tests/a.test.mjs', T('1') + T('2') + T('3') + T('4'));
  assert.equal(testLoss(root, ['tests/a.test.mjs']), null);
  put('tests/a.test.mjs', T('1') + `test.${'skip'}('2', () => {});\n` + T('3'));
  assert.match(describeLoss(testLoss(root, ['tests/a.test.mjs'])), /1 test atlanıyor/);
  put('tests/a.test.mjs', T('1'));
  assert.match(describeLoss(testLoss(root, ['tests/a.test.mjs'])), /2 test azaldı/);
  put('tests/b.test.mjs', T('2') + T('3'));
  assert.equal(testLoss(root, ['tests/a.test.mjs', 'tests/b.test.mjs']), null, 'taşınan test');
  rmSync(path.join(root, 'tests/a.test.mjs'));
  assert.match(describeLoss(testLoss(root, ['tests/a.test.mjs'])), /3 test azaldı; silinen dosya: tests\/a\.test\.mjs/);
  assert.equal(testLoss(root, ['src/a.js']), null);
}));

test('sürüm: yüksek risk inceleme, keel Linux koşusu ister; koşudan sonra kod değişirse yeniden ister', () => withRepo(({ root, put, git, commit }) => {
  put('src/a.js', '1'); commit('ilk'); git('tag', 'v1');
  const p = (o) => assuranceProblems(root, { since: 'v1', ...o }).map((x) => x.split(':')[0]);
  put('src/a.js', '2'); let sha = commit('normal');
  assert.deepEqual(p(), []);
  assert.deepEqual(p({ keel: true }), ['linux']);
  assert.deepEqual(p({ keel: true, linux: { cikis: 0, sha } }), []);
  assert.deepEqual(p({ keel: true, linux: { cikis: 1, sha } }), ['linux']);
  assert.deepEqual(p({ keel: true, kanit: 'linux: CI 12' }), []);
  put('docs/a.md', 'x'); commit('belge');
  assert.deepEqual(p({ keel: true, linux: { cikis: 0, sha } }), [], 'belge değişikliği koşuyu bayatlatmaz');
  put('src/login.js', 'x'); commit('riskli');
  assert.deepEqual(p({ keel: true, linux: { cikis: 0, sha } }), ['inceleme', 'linux']);
  assert.deepEqual(p({ kanit: 'inceleme: bağımsız ajan, bulgu yok' }), []);
}));

test('linux: Docker ya da imaj yoksa kurmaz ve indirmez; depo paketi salt okunur bağlanır', () => withRepo(({ root, put, commit }) => {
  put('a.txt', '1'); const sha = commit('ilk');
  const go = (fake, raw = ['--', 'npm', 'test']) => { const calls = [], e = [], s = []; const rc = runLinux({ root, raw, log: () => {}, err: (x) => e.push(x), stamp: (x) => s.push(x), run: (c, a) => { calls.push(a); return { status: fake(a) }; } }); return { rc, calls, e: e.join(), s }; };
  assert.equal(go(() => 0, []).rc, 2);
  assert.match(go(() => 1).e, /Docker çalışmıyor/);
  const none = go((a) => (a[0] === 'version' ? 0 : 1));
  assert.equal(none.rc, 3); assert.match(none.e, /kendiliğinden indirilmez/); assert.ok(!none.calls.some((a) => a[0] === 'pull' || a[0] === 'run'));
  const ok = go(() => 0);
  assert.equal(ok.rc, 0);
  assert.ok(ok.calls.at(-1).some((x) => x.endsWith('.bundle:/src.bundle:ro'))); assert.ok(ok.calls.at(-1).includes('KEEL_KOMUT=npm test'));
  assert.ok(go(() => 0, ['--', 'bash', '-c', "node --test 'a b'"]).calls.at(-1).includes(`KEEL_KOMUT=bash -c 'node --test '\\''a b'\\'''`), 'tırnak korunur');
  const broken = go((a) => (a[0] === 'run' ? 97 : 0));
  assert.deepEqual([broken.rc, broken.s.length], [3, 0], 'hazırlanamayan koşu kanıt bırakmaz');
  assert.deepEqual([ok.s[0].linux.sha, ok.s[0].linux.cikis], [sha, 0]);
}));

test('ilk sürüm de incelenir; bilinmeyen commit ve hook değişikliği Linux kanıtını eskitir', () => withRepo(({ root, put, commit }) => {
  put('src/login.js', '1'); const sha = commit('ilk');
  assert.match(assuranceProblems(root, { since: '' }).join(), /^inceleme/);
  const linux = (s) => assuranceProblems(root, { since: '', kanit: 'inceleme: x', keel: true, linux: { cikis: 0, sha: s } });
  assert.deepEqual(linux(sha), []);
  assert.equal(linux('0123456789012345678901234567890123456789').length, 1);
  put('.githooks/pre-commit', 'x'); commit('hook');
  assert.equal(linux(sha).length, 1);
}));

test('tanınmayan dilde silinen test ve renkli git ayarı kaçmaz', () => withRepo(({ root, put, git, commit }) => {
  put('tests/evals.ps1', 'x'); put('tests/a.test.mjs', T('1')); commit('ilk');
  git('config', 'color.ui', 'always'); git('config', 'diff.noprefix', 'true');
  for (const f of ['tests/evals.ps1', 'tests/a.test.mjs']) rmSync(path.join(root, f));
  assert.deepEqual(testLoss(root, ['tests/evals.ps1']).silinen, ['tests/evals.ps1']);
  assert.deepEqual(testLoss(root, ['tests/a.test.mjs']).silinen, ['tests/a.test.mjs']);
}));

test('Keel’in yazdığı ve değişmemiş dosya ürünün riski sayılmaz; elle değişen sayılır', () => withRepo(({ root, put, commit }) => {
  const f = '.agents/bin/lib/checkpoint.mjs';
  put(f, 'keel\n'); put('src/a.ts', '1');
  put('.agents/keel.lock.json', JSON.stringify({ schema: 1, files: { [f]: { sha256: createHash('sha256').update('keel\n').digest('hex'), owner: 'keel' } } }));
  commit('ilk');
  assert.deepEqual(ownFiles(root, [f, 'src/a.ts']), ['src/a.ts']);
  assert.deepEqual(assuranceProblems(root, { since: '' }), []);
  put(f, 'elle\n');
  assert.match(assuranceProblems(root, { since: '' }).join(), /^inceleme/);
}));

test('linux: worktree içinden de paket o ağacın commit\'ini taşır; koşudan sonra silinir', () => withRepo(({ root, put, git, commit }) => {
  put('a.txt', '1'); commit('ilk');
  const wt = path.join(root, 'wt'); git('worktree', 'add', '-q', '--detach', wt);
  spawnSync('git', ['-C', wt, '-c', 'user.name=Deneme Kisi', '-c', 'user.email=kisi@ornek.com', 'commit', '-q', '--allow-empty', '-m', 'yalnız burada']);
  const sha = spawnSync('git', ['-C', wt, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
  let file = '', heads = '';
  const rc = runLinux({ root: wt, raw: ['--', 'true'], log: () => {}, err: () => {}, run: (c, a) => {
    const mount = a.find((x) => x.endsWith(':/src.bundle:ro'));
    if (mount) { file = mount.slice(0, -':/src.bundle:ro'.length); heads = spawnSync('git', ['bundle', 'list-heads', file], { encoding: 'utf8' }).stdout; }
    return { status: 0 };
  } });
  assert.equal(rc, 0); assert.ok(heads.includes(`${sha} HEAD`), heads); assert.equal(existsSync(file), false);
}));
