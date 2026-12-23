// committer.test.mjs — commit kimliği bekçisi (ADR 0034): ajan kimliği tespiti, makine kaydı,
// checkpoint guard'ının kendini onarması ve --check çıkış kodları.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  applyCommitter, committerForBootstrap, committerStatus, guardCommitter, isAgentIdentity,
  machineCommitter, resolveCommitter, runCommitterCli, saveMachineCommitter,
} from '../scripts/lib/committer.mjs';

const kit = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const git = (cwd, args) => spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8' });

// Makine yapılandırması ve genel git config'i teste yalıt: KEEL_KIT_CONFIG geçici dosya,
// GIT_CONFIG_GLOBAL boş dosya (gerçek ~/.gitconfig'e dokunulmaz).
function sandbox() {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'kit-committer-'));
  const cfg = path.join(tmp, 'config.json');
  const gcfg = path.join(tmp, 'gitconfig');
  writeFileSync(gcfg, '');
  const env = { ...process.env, KEEL_KIT_CONFIG: cfg, GIT_CONFIG_GLOBAL: gcfg, GIT_CONFIG_NOSYSTEM: '1' };
  delete env.GIT_AUTHOR_NAME; delete env.GIT_AUTHOR_EMAIL;
  delete env.GIT_COMMITTER_NAME; delete env.GIT_COMMITTER_EMAIL;
  delete env.KEEL_ALLOW_AGENT_COMMITTER;
  const prevGlobal = process.env.GIT_CONFIG_GLOBAL;
  process.env.GIT_CONFIG_GLOBAL = gcfg;
  process.env.GIT_CONFIG_NOSYSTEM = '1';
  const repo = path.join(tmp, 'repo');
  spawnSync('git', ['init', '-q', '-b', 'master', repo]);
  return {
    tmp, cfg, env, repo,
    done() {
      if (prevGlobal === undefined) delete process.env.GIT_CONFIG_GLOBAL; else process.env.GIT_CONFIG_GLOBAL = prevGlobal;
      delete process.env.GIT_CONFIG_NOSYSTEM;
      rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    },
  };
}

test('isAgentIdentity: bilinen ajan adlarını yakalar, insan adlarını geçirir', () => {
  const agents = [
    ['Devin', 'devin@example.com'], ['agent-kit', 'agent@local'], ['devin-ai-integration[bot]', 'x@users.noreply.github.com'],
    ['Claude', 'noreply@anthropic.com'], ['GitHub Copilot', 'copilot@github.com'], ['cursoragent', 'a@b.c'],
    ['claude-bot', 'bot@localhost'],
  ];
  for (const [n, e] of agents) assert.equal(isAgentIdentity(n, e), true, `${n} <${e}>`);
  const humans = [
    ['Cihan Örnek', 'cihan@ornek.com'], ['fatma ornek', 'fatma@ornek.com'],
    ['Agent Smith', 'smith@ornek.com'], ['', ''],
  ];
  for (const [n, e] of humans) assert.equal(isAgentIdentity(n, e), false, `${n} <${e}>`);
});

test('committerStatus: yerel ajan configi ajan sayar, insan configi ok', () => {
  const s = sandbox();
  try {
    applyCommitter(s.repo, { name: 'Devin', email: 'devin@local' });
    let st = committerStatus(s.repo, { env: s.env });
    assert.equal(st.agent, true);
    assert.equal(st.ok, false);
    applyCommitter(s.repo, { name: 'Cihan Örnek', email: 'cihan@ornek.com' });
    st = committerStatus(s.repo, { env: s.env });
    assert.equal(st.ok, true);
    assert.equal(st.source, 'local');
  } finally { s.done(); }
});

test('env GIT_AUTHOR_* ajan kimliği taşıyorsa ok:false', () => {
  const s = sandbox();
  try {
    applyCommitter(s.repo, { name: 'Cihan Örnek', email: 'cihan@ornek.com' });
    const env = { ...s.env, GIT_AUTHOR_NAME: 'Claude' };
    const st = committerStatus(s.repo, { env });
    assert.equal(st.envAgent, true);
    assert.equal(st.ok, false);
  } finally { s.done(); }
});

test('makine kaydı: save/machineCommitter/resolveCommitter sırası', () => {
  const s = sandbox();
  try {
    assert.equal(machineCommitter({ env: s.env }), null);
    saveMachineCommitter({ name: 'Cihan Örnek', email: 'cihan@ornek.com' }, { env: s.env });
    const m = machineCommitter({ env: s.env });
    assert.equal(m.name, 'Cihan Örnek');
    // Genel git config'e de insan yazılırsa makine kaydı yine önce gelir.
    git(s.repo, ['config', '--global', 'user.name', 'Genel Kişi']);
    git(s.repo, ['config', '--global', 'user.email', 'genel@ornek.com']);
    const who = resolveCommitter(s.repo, { env: s.env });
    assert.equal(who.source, 'machine');
    assert.equal(who.email, 'cihan@ornek.com');
  } finally { s.done(); }
});

test('guardCommitter: ajan kimliğini makine kaydıyla düzeltir; kayıt yoksa problem döner', () => {
  const s = sandbox();
  try {
    applyCommitter(s.repo, { name: 'Devin', email: 'devin@local' });
    let g = guardCommitter(s.repo, { env: s.env });
    assert.equal(g.ok, false);
    assert.match(g.problem, /committer --name/);
    saveMachineCommitter({ name: 'Cihan Örnek', email: 'cihan@ornek.com' }, { env: s.env });
    g = guardCommitter(s.repo, { env: s.env, log: () => {} });
    assert.equal(g.ok, true);
    assert.equal(g.fixed.name, 'Cihan Örnek');
    const st = committerStatus(s.repo, { env: s.env });
    assert.equal(st.ok, true);
    assert.equal(st.name, 'Cihan Örnek');
  } finally { s.done(); }
});

test('guardCommitter: KEEL_ALLOW_AGENT_COMMITTER acil geçişi', () => {
  const s = sandbox();
  try {
    applyCommitter(s.repo, { name: 'Devin', email: 'devin@local' });
    const g = guardCommitter(s.repo, { env: { ...s.env, KEEL_ALLOW_AGENT_COMMITTER: '1' } });
    assert.equal(g.ok, true);
    assert.equal(g.waived, true);
  } finally { s.done(); }
});

test('committerForBootstrap: insan kimliği varsa agent-kit kullanmaz', () => {
  const s = sandbox();
  try {
    saveMachineCommitter({ name: 'Cihan Örnek', email: 'cihan@ornek.com' }, { env: s.env });
    const b = committerForBootstrap(s.repo, { env: s.env });
    assert.deepEqual(b.args, []);
    const st = committerStatus(s.repo, { env: s.env });
    assert.equal(st.name, 'Cihan Örnek');
    // Hiç kimlik yoksa agent-kit son çare + hook izni.
    const s2 = sandbox();
    try {
      const b2 = committerForBootstrap(s2.repo, { env: s2.env });
      assert.ok(b2.args.includes('user.name=agent-kit'));
      assert.equal(b2.env.KEEL_ALLOW_AGENT_COMMITTER, '1');
    } finally { s2.done(); }
  } finally { s.done(); }
});

test('runCommitterCli --check: ajan/eksik 1, temiz 0; --name/--email kaydeder', async () => {
  const s = sandbox();
  try {
    applyCommitter(s.repo, { name: 'Devin', email: 'devin@local' });
    let code = await runCommitterCli({ root: s.repo, check: true, env: s.env, log: () => {} });
    assert.equal(code, 1);
    code = await runCommitterCli({ root: s.repo, name: 'Cihan Örnek', email: 'cihan@ornek.com', env: s.env, log: () => {} });
    assert.equal(code, 0);
    code = await runCommitterCli({ root: s.repo, check: true, env: s.env, log: () => {} });
    assert.equal(code, 0);
    const st = committerStatus(s.repo, { env: s.env });
    assert.equal(st.name, 'Cihan Örnek');
    // Ajan kimliği kaydetme reddedilir.
    code = await runCommitterCli({ root: s.repo, name: 'Devin', email: 'd@x.com', env: s.env, log: () => {} });
    assert.equal(code, 2);
    // --clear makine kaydını siler.
    code = await runCommitterCli({ root: s.repo, clear: true, env: s.env, log: () => {} });
    assert.equal(code, 0);
    assert.equal(machineCommitter({ env: s.env }), null);
  } finally { s.done(); }
});

test('kit.mjs committer uçtan uca: open Committer satırı ve checkpoint kapısı', () => {
  const s = sandbox();
  try {
    const cli = path.join(kit, 'scripts/kit.mjs');
    const open = spawnSync(process.execPath, [cli, 'open', '--root', s.repo, '--json'], { encoding: 'utf8', env: s.env });
    assert.ok(open.status === 0 || open.status === 1, open.stderr); // verify FAIL de 1 döner; JSON yine basılır
    const r = JSON.parse(open.stdout);
    assert.ok(r.committer && r.committer.status, 'open raporu committer durumunu taşımalı');
    // Ajan kimliği olan depoda --check 1 döner.
    applyCommitter(s.repo, { name: 'agent-kit', email: 'agent@local' });
    const chk = spawnSync(process.execPath, [cli, 'committer', '--check', '--root', s.repo], { encoding: 'utf8', env: s.env });
    assert.equal(chk.status, 1);
  } finally { s.done(); }
});

test('kayıtlı kimlikten farklı insan adı durur; yalnız kullanıcı onayı o depo ve o kimlik için geçirir', async () => {
  const s = sandbox();
  try {
    applyCommitter(s.repo, { name: 'Fatma Örnek', email: 'fatma@ornek.com' });
    assert.equal(guardCommitter(s.repo, { env: s.env }).ok, true, 'makine kaydı yoksa karşılaştırma yapılmaz');
    saveMachineCommitter({ name: 'Cihan Örnek', email: 'cihan@ornek.com' }, { env: s.env });
    const cli = (o) => runCommitterCli({ root: s.repo, env: s.env, log: () => {}, ...o });

    const g = guardCommitter(s.repo, { env: s.env });
    assert.equal(g.ok, false); assert.match(g.problem, /Fatma Örnek.*Cihan Örnek.*--onayla/);
    assert.equal(committerStatus(s.repo, { env: s.env }).name, 'Fatma Örnek', 'kimlik kendiliğinden değişmez');
    assert.equal(await cli({ check: true }), 1);
    assert.equal(await cli({ onayla: true }), 2, 'onaylayan adsız olmaz');
    assert.equal(await cli({ onayla: true, by: 'claude' }), 2, 'ajan onaylayamaz');
    assert.equal(await cli({ onayla: true, by: 'kullanıcı' }), 0);
    assert.equal(await cli({ check: true }), 0);
    applyCommitter(s.repo, { name: 'Üçüncü Kişi', email: 'ucuncu@ornek.com' });
    assert.equal(await cli({ check: true }), 1, 'onay başka kimliğe geçmez');

    assert.equal(await cli({ apply: true }), 0);
    assert.equal(await cli({ check: true }), 0);
    assert.equal(guardCommitter(s.repo, { env: { ...s.env, GIT_COMMITTER_NAME: 'Üçüncü Kişi' } }).ok, false, 'ortam değişkeni de sayılır');
    const author = { GIT_AUTHOR_NAME: 'Üçüncü Kişi', GIT_AUTHOR_EMAIL: 'ucuncu@ornek.com', GIT_AUTHOR_DATE: '1700000000 +0000' };
    assert.equal(guardCommitter(s.repo, { env: { ...s.env, ...author } }).ok, false, 'yazar da sayılır');
    spawnSync('git', ['-C', s.repo, 'commit', '-q', '--allow-empty', '-m', 'x'], { env: { ...s.env, ...author } });
    assert.equal(guardCommitter(s.repo, { env: { ...s.env, ...author } }).ok, true, 'başkasının commitini amend etmek serbest');
  } finally { s.done(); }
});
