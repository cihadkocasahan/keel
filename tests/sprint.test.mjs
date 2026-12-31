// sprint.test.mjs — keel.mjs sprint open/close/status: kapılar, milestone checkpoint, dal stratejisine göre sürüm.
import './isolate.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { copyOf } from './template.mjs';
import { fileURLToPath } from 'node:url';
import { sprintGates, sprintNo } from '../scripts/lib/sprint.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const keelCli = path.join(keel, 'scripts/keel.mjs');
const node = (cli, args, cwd) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', cwd });
const git = (cwd, args) => spawnSync('git', args, { cwd, encoding: 'utf8' });
const out = (r) => r.stdout + r.stderr;

// Sürüm onayı ve şartları tests/surum.test.mjs'de; burada dal ve kapanış mekaniği kapısız ölçülür.
async function withSprint(strategy, gate, fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-sprint-'));
  const root = path.join(tmp, 'p');
  try {
    copyOf(strategy, root, (root) => {
      const r = node(keelCli, ['init', 'Sprint Proje', '--path', root, '--git', '--branch-strategy', strategy, '--non-interactive', '--no-sdlc'], keel);
      assert.equal(r.status, 0, out(r));
      git(root, ['config', 'user.name', 'test']);
      git(root, ['config', 'user.email', 'test@example.invalid']);
      git(root, ['config', 'advice.ignoredHook', 'false']);
    });
    const run = (args) => node(path.join(root, '.agents/bin/keel.mjs'), args, root);
    mkdirSync(path.join(root, '.answers'), { recursive: true });
    writeFileSync(path.join(root, '.answers/sprint-001.json'), JSON.stringify({
      SPRINT_NO: '001', GOAL: 'Kapılar geçer', DATE: '2026-12-12', SCOPE: '- D1 — örnek', CAPACITY: '- 1 dilim, S',
      GATES: `- \`${gate}\` → çıkış 0`, DEMO: '- `node --version` → sürüm',
    }));
    assert.equal(run(['ask', 'sprint', '--answers', '.answers/sprint-001.json', '--non-interactive']).status, 0);
    assert.equal(run(['fill', 'sprint', '--answers', '.answers/sprint-001.json', '--out', 'docs/sprint-001.md']).status, 0);
    git(root, ['add', '-A']);
    git(root, ['commit', '-q', '--no-verify', '-m', 'docs: plan sprint 001']);
    return await fn(root, run);
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
const branches = (root) => git(root, ['branch', '--format=%(refname:short)']).stdout.split('\n').filter(Boolean).sort();
const tags = (root) => git(root, ['tag']).stdout.split('\n').filter(Boolean);
const state = (root) => JSON.parse(readFileSync(path.join(root, '.agents/sprints.json'), 'utf8'));
const isAncestor = (root, a, b) => git(root, ['merge-base', '--is-ancestor', a, b]).status === 0;

process.env.KEEL_DELEGATED ??= '1'; // testler motor kökünü doğrudan çalıştırır (eski kit.mjs shim'i)
test('sprint numarası ve kapı ayrıştırma', () => {
  assert.equal(sprintNo('1'), '001');
  assert.equal(sprintNo('S12'), '012');
  assert.equal(sprintNo('sprint-003'), '003');
  assert.equal(sprintNo('yok'), null);
  const g = sprintGates('<!-- @id:GATES @required:true -->\n- `npm test` → yeşil\n- elle bak\n<!-- @end -->');
  assert.equal(g.problem, '');
  assert.deepEqual(g.gates.map((x) => x.command), ['npm test', '']);
  assert.match(sprintGates('<!-- @id:GATES -->\n(doldurulacak: x)\n<!-- @end -->').problem, /doldurulmamış/);
  assert.match(sprintGates('<!-- @id:GATES -->\n- elle bak\n<!-- @end -->').problem, /komut yok/);
});

test('develop-master: aç, kapat → milestone commit, master\'a merge + tag, develop\'a dönüş', () => withSprint('develop-master', 'node --version', (root, run) => {
  let r = run(['sprint', 'close', '001']);
  assert.equal(r.status, 2, 'açılmamış sprint kapanmaz');
  // Kapanmış iş sürümle arşive geçer ve kapanış commit'ine girer.
  run(['queue', 'add', 'arşivlenecek iş']); run(['queue', 'start']); run(['queue', 'done']);
  git(root, ['add', '-A']); git(root, ['commit', '-q', '--no-verify', '-m', 'queue']);
  r = run(['sprint', 'open', '1']);
  assert.equal(r.status, 0, out(r));
  assert.equal(run(['sprint', 'open', '002']).status, 2, 'aynı anda tek açık sprint (002 planlanmadı da)');

  r = run(['sprint', 'close', '001', '--dry-run']);
  assert.equal(r.status, 0, out(r));
  assert.equal(state(root).sprints[0].status, 'open', 'dry-run durum yazmaz');
  assert.deepEqual(tags(root), []);

  r = run(['sprint', 'close', '001']);
  assert.equal(r.status, 0, out(r));
  assert.equal(state(root).sprints[0].status, 'closed');
  assert.deepEqual(tags(root), ['sprint-001']);
  const changelog = readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');
  assert.match(changelog, /## \[Unreleased\]\r?\n\r?\n## \[sprint-001\] - \d{4}-\d{2}-\d{2}\r?\n\r?\n- İlk `lite`/, 'Unreleased sürüm bölümüne taşındı');
  assert.match(git(root, ['show', '--name-only', '--format=', 'develop']).stdout, /CHANGELOG\.md/);
  assert.match(git(root, ['show', '--name-only', '--format=', 'develop']).stdout, /\.agents\/archive\/sprint-001\/items\.md/, 'arşiv kapanış commit\'inde');
  assert.equal(git(root, ['branch', '--show-current']).stdout.trim(), 'develop');
  assert.ok(isAncestor(root, 'develop', 'master'), 'develop master\'a birleşti');
  assert.ok(readdirSync(path.join(root, 'docs/handoffs')).some((f) => f.includes('sprint-001')), 'milestone devri yazıldı');
  assert.equal(git(root, ['status', '--porcelain']).stdout.trim(), '', 'kapanış commit edildi');
  assert.equal(run(['sprint', 'close', '001']).status, 0, 'kapalı ve etiketli sprint tekrar kapanınca bir şey yapmaz');
  assert.match(run(['sprint', 'status']).stdout, /001\s+kapalı\s+docs\/sprint-001\.md\s+tag sprint-001/);
}));

test('trunk: master üzerinde tag, develop açılmaz', () => withSprint('trunk', 'node --version', (root, run) => {
  assert.equal(run(['sprint', 'open', '001']).status, 0);
  const r = run(['sprint', 'close', '001', '--tag', 'v0.1.0']);
  assert.equal(r.status, 0, out(r));
  assert.deepEqual(branches(root), ['master']);
  assert.deepEqual(tags(root), ['v0.1.0']);
  assert.equal(git(root, ['rev-parse', 'v0.1.0^{commit}']).stdout, git(root, ['rev-parse', 'master']).stdout);
}));

test('gitflow: release dalı master\'a birleşir, tag, develop geri birleşir, release dalı silinir', () => withSprint('gitflow', 'node --version', (root, run) => {
  assert.equal(run(['sprint', 'open', '001']).status, 0);
  const r = run(['sprint', 'close', '001']);
  assert.equal(r.status, 0, out(r));
  assert.deepEqual(branches(root), ['develop', 'master']);
  assert.deepEqual(tags(root), ['sprint-001']);
  assert.ok(isAncestor(root, 'master', 'develop'), 'master develop\'a geri birleşti');
  assert.ok(isAncestor(root, 'sprint-001', 'master'));
}));

test('kırmızı kapı, yanlış dal ve kirli ağaç kapanışı durdurur', () => withSprint('develop-master', 'node --kapida-olmayan-bayrak', (root, run) => {
  assert.equal(run(['sprint', 'open', '001']).status, 0);
  let r = run(['sprint', 'close', '001']);
  assert.equal(r.status, 1, out(r));
  assert.match(out(r), /kapılar kırmızı/);
  assert.equal(state(root).sprints[0].status, 'open');
  assert.deepEqual(tags(root), []);

  git(root, ['checkout', '-q', 'master']);
  r = run(['sprint', 'close', '001']);
  assert.equal(r.status, 2);
  assert.match(out(r), /iş dalında yapılır: develop/);
  git(root, ['checkout', '-q', 'develop']);

  writeFileSync(path.join(root, 'yarim.txt'), 'x');
  r = run(['sprint', 'close', '001']);
  assert.equal(r.status, 2);
  assert.match(out(r), /commit edilmemiş değişiklik/);
  assert.ok(!existsSync(path.join(root, 'docs/handoffs')) || !readdirSync(path.join(root, 'docs/handoffs')).some((f) => f.includes('sprint-001')));
}));

test('tırnaksız "komut → beklenen" satırı bilinen komutla başlıyorsa kapı sayılır', () => {
  const g = sprintGates('<!-- @id:GATES @required:true -->\ncargo test → yeşil\n- pnpm -r lint → yeşil\nPlaywright yerleşim denetimi → 0 sorun\n<!-- @end -->');
  assert.equal(g.problem, '');
  assert.deepEqual(g.gates.map((x) => x.command), ['cargo test', 'pnpm -r lint', '']);
});
