import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../scripts/workflow.mjs', import.meta.url));

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'keel-workflow-'));
  t.after(() => rm(root, { recursive: true }));
  const argv = args => [cli, '--root', root, ...args];
  const call = (...args) => spawnSync(process.execPath, argv(args), { encoding: 'utf8' });
  const run = (...args) => {
    const result = call(...args);
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  };
  const compete = (...args) => new Promise(done => {
    execFile(process.execPath, argv(args), (_error, stdout) => done(stdout && JSON.parse(stdout)));
  });
  return { root, run, call, compete };
}

function controller(run, recipe) {
  const { id } = run('start', '--recipe', recipe);
  const command = (...args) => run(...args, '--run', id);
  const claim = (step, role, actor = role, ...args) =>
    command('claim', '--step', step, '--role', role, '--actor', actor, ...args).claim;
  const complete = (token, result = 'ok', ...args) =>
    command('complete', '--claim', token, '--result', result, ...args);
  return { id, command, claim, complete };
}

test('parallel claims are exclusive across processes and pause drains to a checkpoint', async t => {
  const { run, call, compete } = fixture(t);
  assert.deepEqual(run('list'), []);
  const { id, command, claim, complete } = controller(run, 'handoffs');
  const args = ['claim', '--run', id, '--step', 'keel', '--role', 'auditor', '--actor'];
  const [first, second] = await Promise.all([compete(...args, 'keel-a'), compete(...args, 'keel-b')]);
  const token = (first || second).claim;
  assert.equal(Boolean(first) !== Boolean(second), true);
  assert.equal(command('pause').status, 'pause_requested');
  assert.equal(call('claim', '--run', id, '--step', 'relay', '--role', 'auditor', '--actor', 'relay').status, 1);
  assert.equal(complete(token).status, 'paused');
  assert.equal(command('resume').status, 'running');
  assert.equal(complete(claim('relay', 'auditor')).status, 'completed');
  assert.equal(run('list')[0].attempts.some(item => item.claim), false);
});

test('full workflow repeats on a structured verdict and needs an explicit extra iteration', t => {
  const { run, call } = fixture(t);
  const { id, command, claim, complete } = controller(run, 'full');
  complete(claim('prepare', 'coordinator'));
  function review() {
    complete(claim('build', 'builder'));
    const verifier = claim('verify', 'verifier');
    const docs = claim('check-docs', 'docs');
    assert.equal(complete(verifier).stage, 2);
    assert.equal(complete(docs).stage, 3);
    assert.equal(call('claim', '--run', id, '--step', 'review', '--role', 'reviewer', '--actor', 'builder').status, 1);
    return claim('review', 'reviewer');
  }
  assert.equal(complete(review(), 'changes_requested').round, 2);
  assert.equal(complete(review(), 'changes_requested').reason, 'iteration_limit');
  assert.equal(call('resume', '--run', id).status, 1);
  assert.equal(command('resume', '--extra', '1').round, 3);
  assert.equal(complete(review(), 'approved').status, 'completed');
});

test('lease expiry and repeated tool failure require separate operator decisions', async t => {
  const { run, call } = fixture(t);
  const { id, command, claim, complete } = controller(run, 'lite');
  const token = claim('prepare', 'coordinator', 'planner', '--lease', '1');
  await sleep(1080);
  assert.equal(command('inspect').liveness, 'stale');
  assert.equal(call('complete', '--run', id, '--claim', token).status, 1);
  assert.equal(call('retry', '--run', id, '--step', 'prepare').status, 1);
  command('retry', '--step', 'prepare', '--confirm');
  for (let i = 0; i < 2; i++) {
    complete(claim('prepare', 'coordinator'), 'retryable', '--evidence', 'same-failure');
  }
  assert.equal(command('inspect').reason, 'stalled');
  assert.equal(call('resume', '--run', id).status, 1);
  command('resume', '--confirm');
  complete(claim('prepare', 'coordinator'));
  assert.equal(complete(claim('verify', 'verifier'), 'quota').reason, 'quota');
  command('resume', '--confirm');
  const verifier = claim('verify', 'verifier');
  assert.equal(command('stop').status, 'aborted');
  assert.equal(call('complete', '--run', id, '--claim', verifier).status, 1);
  assert.equal(command('follow', '--seconds', '1').status, 'aborted');
});

test('a project recipe is snapshotted and cannot change a running workflow', t => {
  const { root, run } = fixture(t);
  const path = join(root, 'custom.json');
  writeFileSync(path, '\uFEFF' + JSON.stringify({ schema: 1, stages: [[{ id: 'one', role: 'custom' }]] }));
  const { id } = run('start', '--file', 'custom.json');
  writeFileSync(path, '{}');
  assert.equal(run('inspect', '--run', id).steps[0].id, 'one');
  const { claim } = run('claim', '--run', id, '--step', 'one', '--role', 'custom', '--actor', 'external');
  assert.equal(run('complete', '--run', id, '--claim', claim, '--result', 'failed').status, 'failed');
});
