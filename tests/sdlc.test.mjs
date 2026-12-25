// sdlc.test.mjs — zorunlu SDLC kapıları (sdlc.mjs + checkpoint): yanlış dal, talimatsız iş commit'i, kaçışlar.
import './yalit.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initProject } from '../scripts/lib/init.mjs';
import { writeStamp } from '../scripts/lib/adim.mjs';
import { enableSdlc, sdlcFindings, sdlcSettings } from '../scripts/lib/sdlc.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const git = (cwd, ...args) => spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8' });

function withProject(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-sdlc-'));
  const root = path.join(tmp, 'p');
  try {
    initProject(keel, { name: 'SDLC Deneme', target: root, stack: 'generic', log: () => {} });
    git(root, 'init', '-q', '-b', 'master');
    for (const [k, v] of [['user.name', 't'], ['user.email', 't@local'], ['core.autocrlf', 'false']]) git(root, 'config', k, v);
    git(root, 'add', '-A');
    git(root, 'commit', '-q', '-m', 'init');
    writeStamp(root, { acilis: new Date().toISOString() });
    const run = (...args) => spawnSync(process.execPath, [path.join(root, '.agents/bin/keel.mjs'), 'checkpoint', ...args], { cwd: root, encoding: 'utf8' });
    return fn({ root, run });
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

test('yeni projede kapılar açık; kullanıcının kapattığına dokunulmaz', () => withProject(({ root }) => {
  assert.equal(sdlcSettings(root).enforce, true);
  const card = path.join(root, 'agent.config.json');
  const c = JSON.parse(readFileSync(card, 'utf8'));
  c.sdlc.enforce = false;
  writeFileSync(card, JSON.stringify(c));
  assert.equal(enableSdlc(root), false);
  assert.equal(sdlcSettings(root).enforce, false);
  assert.deepEqual(sdlcFindings(root, { message: 'feat: x' }), []);
}));

test('develop-master: master üzerinde günlük commit reddedilir, develop geçer, milestone geçer', () => withProject(({ root, run }) => {
  writeFileSync(path.join(root, 'a.txt'), 'a\n');
  const onMaster = run('--message=docs: a', '--files=a.txt', '--skip-gates', '--trivial=deneme');
  assert.equal(onMaster.status, 1, onMaster.stdout);
  assert.match(onMaster.stdout, /SDLC kapısı kırmızı[\s\S]*git switch develop/);
  assert.equal(sdlcFindings(root, { message: 'docs: a', milestone: 'M1' }).length, 0, 'sürüm kapanışı master\'da serbest');
  git(root, 'switch', '-q', '-c', 'develop');
  const onDevelop = run('--message=docs: a', '--files=a.txt', '--skip-gates', '--trivial=deneme');
  assert.equal(onDevelop.status, 0, onDevelop.stdout + onDevelop.stderr);
}));

test('feat/fix talimatsız reddedilir; --talimat ya da --trivial ile geçer, gövdeye iz yazılır', () => withProject(({ root, run }) => {
  git(root, 'switch', '-q', '-c', 'develop');
  writeFileSync(path.join(root, 'b.txt'), 'b\n');
  const bare = run('--message=feat: b', '--files=b.txt', '--skip-gates');
  assert.equal(bare.status, 1);
  assert.match(bare.stdout, /instruction: "feat"/);
  assert.equal(sdlcFindings(root, { message: 'chore: b' }).length, 1, 'bakım commit\'i de talimat ister');
  assert.equal(sdlcFindings(root, { message: 'chore(keel): b' }).length, 0, 'keel yükseltmesi geçer');
  const trivial = run('--message=feat: b', '--files=b.txt', '--skip-gates', '--trivial=tek satır metin');
  assert.equal(trivial.status, 0, trivial.stdout + trivial.stderr);
  assert.match(git(root, 'log', '-1', '--format=%B').stdout, /Trivial: tek satır metin/);
  const add = spawnSync(process.execPath, [path.join(root, '.agents/bin/keel.mjs'), 'instruction', 'add', '--said', 's', '--understood', 'u', '--plan', 'p', '--done-when', 'd'], { cwd: root, encoding: 'utf8' });
  assert.equal(add.status, 0, add.stdout + add.stderr);
  const id = (add.stdout.match(/T-\d{8}-\d{2}/) ?? [])[0];
  assert.ok(id, add.stdout);
  writeFileSync(path.join(root, 'c.txt'), 'c\n');
  for (const q of [['add', 'iş'], ['start']]) spawnSync(process.execPath, [path.join(root, '.agents/bin/keel.mjs'), 'queue', ...q], { cwd: root });
  const linked = run('--message=fix: c', '--files=c.txt', '--skip-gates', `--talimat=${id}`);
  assert.equal(linked.status, 0, linked.stdout + linked.stderr);
}));

test('init --no-sdlc kapıları açıkça kapalı yazar; göç bu değeri korur', () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-sdlc-off-'));
  try {
    const root = path.join(tmp, 'p');
    initProject(keel, { name: 'Kapalı', target: root, stack: 'generic', sdlc: false, log: () => {} });
    assert.equal(JSON.parse(readFileSync(path.join(root, 'agent.config.json'), 'utf8')).sdlc.enforce, false);
    assert.equal(enableSdlc(root), false);
    assert.equal(sdlcSettings(root).enforce, false);
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});
