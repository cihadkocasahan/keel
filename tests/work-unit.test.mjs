// is-birimi.test.mjs — iş birimi ve talimat kapısı (ADR 0041) gerçek bir lite projede: checkpoint, düz git commit, kapanış.
import './isolate.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { copyOf } from './template.mjs';
import { fileURLToPath } from 'node:url';
import { closeProblems } from '../scripts/lib/step.mjs';
import { initProject } from '../scripts/lib/init.mjs';
import { startWorkUnits } from '../scripts/lib/sdlc.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENV = { ...process.env, KEEL_SOHBET: '0', KEEL_HOME: keel, CLAUDE_CODE_SESSION_ID: 'test-a' };
const git = (cwd, ...args) => spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', env: ENV });

function withProject(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-birim-'));
  const root = path.join(tmp, 'p');
  try {
    copyOf('p', root, (root) => {
      initProject(keel, { name: 'Birim Deneme', target: root, stack: 'generic', log: () => {} });
      git(root, 'init', '-q', '-b', 'master');
      for (const [k, v] of [['user.name', 'Deneme Kisi'], ['user.email', 'kisi@ornek.com'], ['core.autocrlf', 'false']]) git(root, 'config', k, v);
      git(root, 'add', '-A'); git(root, 'commit', '-q', '-m', 'init');
      git(root, 'switch', '-q', '-c', 'develop');
      git(root, 'config', 'core.hooksPath', '.githooks');
    });
    const run = (...args) => { const r = spawnSync(process.execPath, [path.join(root, '.agents/bin/keel.mjs'), ...args], { cwd: root, encoding: 'utf8', env: ENV }); return { rc: r.status, out: r.stdout + r.stderr }; };
    run('open', '--task', 'x');
    const put = (f) => writeFileSync(path.join(root, f), `${f}\n`);
    const talimat = () => run('talimat', 'add', '--said', 's', '--understood', 'u', '--plan', 'p', '--done-when', 'd').out.match(/T-\d{8}-\d{2}/)[0];
    const queue = (text, ...x) => run('queue', 'add', text, ...x).out.match(/Q-\d+/)[0];
    const active = (text) => { const q = queue(text); assert.equal(run('queue', 'start', q).rc, 0); return q; };
    const done = (id) => assert.equal(run('talimat', 'done', id, '--result', 'r', '--evidence', 'e').rc, 0);
    const cp = (msg, f, ...x) => { put(f); const extra = x.find((a) => typeof a === 'object')?.files ?? []; return run('checkpoint', `--message=${msg}`, `--files=${[f, ...extra].join(',')}`, '--skip-gates', '--no-docs=deneme', ...x.filter((a) => typeof a === 'string')); };
    const commit = (msg, f) => { put(f); git(root, 'add', '-A'); const r = git(root, 'commit', '-m', msg); return { rc: r.status, out: r.stdout + r.stderr }; };
    const gates = (on) => { const f = path.join(root, 'agent.config.json'); const c = JSON.parse(readFileSync(f, 'utf8')); c.sdlc.enforce = on; writeFileSync(f, JSON.stringify(c, null, 2) + '\n'); };
    return fn({ root, run, put, queue, active, talimat, done, cp, commit, gates });
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
const wait = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const body = (root) => git(root, 'log', '-1', '--format=%B').stdout;

test('checkpoint: kayıtsız kod işi durur; sıradaki iş, sprint ya da gerekçe geçirir', () => withProject(({ root, queue, active, talimat, cp, gates }) => {
  const t = talimat();
  let r = cp('fix: a', 'a.txt');
  assert.equal(r.rc, 1, r.out); assert.match(r.out, /iş birimi: .*queue add/);
  assert.match(cp('fix: a', 'a.txt', '--work=Q-099').out, /Q-099 iş sırasında yok/);
  assert.match(cp('fix: a', 'a.txt', '--work=SPR-009').out, /SPR-009 açılmamış/);
  const later = queue('sonra bakılacak', '--later');
  assert.match(cp('fix: a', 'a.txt', `--work=${later}`).out, /Q-\d+ henüz sıraya alınmamış/);
  assert.equal(cp('docs: belge kod işi değil', 'n.txt').rc, 0, 'belge commit\'i yalnız talimat ister');
  gates(false);
  assert.equal(cp('fix: kapı kapalı', 'k.txt').rc, 0, 'aynı commit kapı olmadan geçer');
  gates(true);
  const q = active('asıl iş');
  r = cp('fix: a', 'a.txt');
  assert.equal(r.rc, 0, r.out);
  assert.match(body(root), new RegExp(`^Work: ${q}$`, 'm'), 'aktif iş kendiliğinden yazılır');
  assert.match(body(root), new RegExp(`^Talimat: ${t}$`, 'm'));
  writeFileSync(path.join(root, '.agents/sprints.json'), JSON.stringify({ schema: 1, sprints: [{ no: '003', file: 'docs/sprint-003.md', status: 'open' }] }));
  assert.equal(cp('fix: b', 'b.txt').rc, 0);
  assert.match(body(root), new RegExp(`^Work: ${q}, SPR-003$`, 'm'));
}));

test('checkpoint: kapanmış işe bağlanmaz; işi kapatan commit ve küçük iş geçer', () => withProject(({ root, run, active, talimat, cp }) => {
  talimat();
  const q = active('iş');
  assert.equal(cp('fix: a', 'a.txt', { files: ['.agents/queue.md'] }).rc, 0);
  run('queue', 'done');
  let r = cp('fix: son', 'b.txt', `--work=${q}`, { files: ['.agents/queue.md'] });
  assert.equal(r.rc, 0, r.out);
  r = cp('fix: geç kalan', 'c.txt', `--work=${q}`);
  assert.equal(r.rc, 1); assert.match(r.out, /Q-\d+ kapanmış/);
  assert.equal(cp('fix: küçük', 'c.txt', '--trivial=yazım').rc, 0);
  assert.match(body(root), /Trivial: yazım/);
}));

test('talimat: kapalı ve olmayan kayda bağlanan commit iki kapıda da durur; kapatan, düzelten ve yeniden açılan geçer', () => withProject(({ root, run, put, talimat, done, cp, commit, gates }) => {
  const t = talimat();
  const files = { files: ['.agents/instructions.md'] };
  assert.equal(cp('docs: ilk', 'a.txt', files, `--talimat=${t}`).rc, 0);
  done(t);
  assert.equal(commit(`docs: kapatan\n\nTalimat: ${t}`, 'b.txt').rc, 0, 'kaydı aynı commit\'te kapatan geçer');
  wait(5100); // tesadüf payı (baseFor) geçsin
  assert.equal(git(root, 'commit', '--amend', '-m', `docs: düzeltilmiş konu\n\nTalimat: ${t}`).status, 0, 'konusu değişen amend geçer');
  const amend = git(root, 'commit', '--amend', '--no-edit');
  assert.equal(amend.status, 0, amend.stderr);
  let r = commit(`docs: geç kalan\n\nTalimat: ${t}`, 'c.txt');
  assert.notEqual(r.rc, 0); assert.match(r.out, new RegExp(`${t} kapalı[\\s\\S]*instruction reopen ${t}`));
  r = cp('docs: geç kalan', 'c.txt', `--talimat=${t}`);
  assert.equal(r.rc, 1); assert.match(r.out, /kapalı, yeni commit bağlanamaz/);
  r = commit('docs: uydurma\n\nTalimat: T-20200101-01', 'c.txt');
  assert.notEqual(r.rc, 0); assert.match(r.out, /T-20200101-01 defterde yok/);
  assert.notEqual(commit(`chore(release): 1.0.0\n\nTalimat: ${t}`, 'c.txt').rc, 0, 'sürüm commit\'i de kapalı kayda bağlanmaz');
  gates(false);
  assert.equal(commit(`docs: kapı kapalı\n\nTalimat: ${t}`, 'k.txt').rc, 0, 'aynı commit kapı olmadan geçer');
  gates(true);
  assert.equal(run('talimat', 'ac', t).rc, 2, 'neden zorunlu');
  assert.equal(run('talimat', 'ac', t, '--note', 'eksik kaldı').rc, 0);
  assert.match(readFileSync(path.join(root, '.agents/instructions.md'), 'utf8'), /yeniden açıldı — eksik kaldı \(önceki durum: bitti, r; kanıt: e\)/);
  assert.equal(commit(`docs: sürüyor\n\nTalimat: ${t}`, 'd.txt').rc, 0);
  done(t);
  assert.equal(commit(`docs: yine kapatan\n\nTalimat: ${t}`, 'e.txt').rc, 0);
  wait(1100);
  assert.notEqual(commit(`docs: yine kapatan\n\nTalimat: ${t}`, 'e2.txt').rc, 0, 'aynı konu amend sayılmaz');
  run('talimat', 'ac', t, '--note', 'son ek'); done(t);
  put('yan.txt'); git(root, 'add', 'yan.txt');
  const bare = git(root, 'commit', '-m', `docs: defter dışarıda\n\nTalimat: ${t}`);
  assert.notEqual(bare.status, 0); assert.match(bare.stderr, /instructions\.md bu commit'te yok/);
  assert.equal(commit(`docs: aynı commit'te açıp kapatan\n\nTalimat: ${t}`, 'f.txt').rc, 0);
  assert.notEqual(commit(`docs: yine geç kalan\n\nTalimat: ${t}`, 'g.txt').rc, 0);
}));

test('düz git commit: iş birimi ister; birleştirme, geri alma ve cherry-pick durmaz; atlanan commit kapanışta yakalanır', () => withProject(({ root, run, active, talimat, done, commit }) => {
  const t = talimat();
  let r = commit(`fix: a\n\nTalimat: ${t}`, 'a.txt');
  assert.notEqual(r.rc, 0); assert.match(r.out, /iş birimi/);
  const q = active('iş');
  r = commit(`fix: a\n\nTalimat: ${t}\nWork: ${q}`, 'a.txt');
  assert.equal(r.rc, 0, r.out);
  git(root, 'switch', '-q', '-c', 'yan');
  assert.equal(commit(`fix: yan\n\nTalimat: ${t}\nWork: ${q}`, 'y.txt').rc, 0);
  git(root, 'switch', '-q', 'develop');
  done(t); run('queue', 'done');
  assert.equal(commit(`docs: kapat\n\nTalimat: ${t}`, 'z.txt').rc, 0);
  const merge = git(root, 'merge', '--no-ff', 'yan', '-m', `fix: yan dalı\n\nTalimat: ${t}`);
  assert.equal(merge.status, 0, merge.stdout + merge.stderr);
  assert.equal(git(root, 'revert', '--no-edit', 'HEAD^2', '-m', '1').status === 0 || git(root, 'revert', '--no-edit', 'yan').status === 0, true, 'geri alma geçer');
  assert.doesNotMatch(closeProblems(root).join('\n'), /sira:/);
  writeFileSync(path.join(root, 'n.txt'), 'n'); git(root, 'add', '-A');
  assert.equal(git(root, 'commit', '--no-verify', '-m', `fix: n\n\nTalimat: ${t}`).status, 0);
  assert.match(closeProblems(root).join('\n'), /sira: iş birimine bağlanmamış commit/);
}));

test('0.49.0 göçü: başlangıç anını bir kez yazar, öncesini sormaz, kapalı kapıya dokunmaz', () => withProject(({ root, commit, gates }) => {
  const f = path.join(root, 'agent.config.json');
  const c = JSON.parse(readFileSync(f, 'utf8')); delete c.sdlc.isBirimi; writeFileSync(f, JSON.stringify(c, null, 2) + '\n');
  git(root, 'add', '-A'); git(root, 'commit', '-q', '--no-verify', '-m', 'fix: eski\n\nTalimat: T-20200101-01');
  assert.match(closeProblems(root).join('\n'), /sira: denetimin başlangıç anı yazılmamış/);
  gates(false); assert.equal(startWorkUnits(root), false);
  gates(true); assert.equal(startWorkUnits(root), true); assert.equal(startWorkUnits(root), false);
  assert.ok(Date.parse(JSON.parse(readFileSync(f, 'utf8')).sdlc.isBirimi));
  assert.doesNotMatch(closeProblems(root).join('\n'), /sira:/);
  // Rebase eski işin commit tarihini yeniler; yazıldığı an ölçülür.
  git(root, 'commit', '-q', '--no-verify', '--allow-empty', '-m', 'x');
  writeFileSync(path.join(root, 'eski.txt'), 'x'); git(root, 'add', '-A');
  git(root, 'commit', '-q', '--no-verify', '--date=2020-01-01T00:00:00Z', '-m', 'fix: rebase edilmiş\n\nTalimat: T-20200101-01');
  assert.doesNotMatch(closeProblems(root).join('\n'), /sira:/);
}));
