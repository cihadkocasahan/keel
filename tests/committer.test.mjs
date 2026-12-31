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
  applyCommitter, committerForBootstrap, committerStatus, guardCommitter, foreignCommits, isAgentApprover, isAgentIdentity, localForeignCommits,
  machineCommitter, machineMembers, removeMachineMember, resolveCommitter, runCommitterCli, saveMachineCommitter, saveMachineMember,
} from '../scripts/lib/committer.mjs';
import { runAdimCli } from '../scripts/lib/step.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const git = (cwd, args) => spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8' });

// Makine yapılandırması ve genel git config'i teste yalıt: KEEL_CONFIG geçici dosya,
// GIT_CONFIG_GLOBAL boş dosya (gerçek ~/.gitconfig'e dokunulmaz).
function sandbox() {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-committer-'));
  const cfg = path.join(tmp, 'config.json');
  const gcfg = path.join(tmp, 'gitconfig');
  writeFileSync(gcfg, '');
  const env = { ...process.env, KEEL_CONFIG: cfg, GIT_CONFIG_GLOBAL: gcfg, GIT_CONFIG_NOSYSTEM: '1' };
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

process.env.KEEL_DELEGATED ??= '1'; // testler motor kökünü doğrudan çalıştırır (eski kit.mjs shim'i)
test('isAgentApprover: araç ve genel ajan adları onaylayamaz, benzeyen kişi adları onaylar', () => {
  for (const n of ['claude', 'Claude Opus 5', 'claude-code', 'codex5', 'devin', 'agent', 'AI', 'ai agent', 'AI-assistant', 'ajan (claude)', 'yapay zekâ', 'ClaudeCode', 'CodexCLI', 'GeminiPro']) assert.equal(isAgentApprover(n), true, n);
  for (const n of ['Ai Tanaka', 'Claudette Martin', 'Devinder Singh', 'kullanici', 'user', 'Aida', "kullanici (sohbet: 'sürüm çık')"]) assert.equal(isAgentApprover(n), false, n);
});

test('isAgentIdentity: bilinen ajan adlarını yakalar, insan adlarını geçirir', () => {
  const agents = [
    ['Devin', 'devin@example.com'], ['agent-keel', 'agent@local'], ['devin-ai-integration[bot]', 'x@users.noreply.github.com'],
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

test('committerForBootstrap: insan kimliği varsa agent-keel kullanmaz', () => {
  const s = sandbox();
  try {
    saveMachineCommitter({ name: 'Cihan Örnek', email: 'cihan@ornek.com' }, { env: s.env });
    const b = committerForBootstrap(s.repo, { env: s.env });
    assert.deepEqual(b.args, []);
    const st = committerStatus(s.repo, { env: s.env });
    assert.equal(st.name, 'Cihan Örnek');
    // Hiç kimlik yoksa agent-keel son çare + hook izni.
    const s2 = sandbox();
    try {
      const b2 = committerForBootstrap(s2.repo, { env: s2.env });
      assert.ok(b2.args.includes('user.name=agent-keel'));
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
    // --clear makine kaydını siler; kullanıcı kararıdır.
    code = await runCommitterCli({ root: s.repo, clear: true, by: 'Cihan Örnek', env: s.env, log: () => {} });
    assert.equal(code, 0);
    assert.equal(machineCommitter({ env: s.env }), null);
  } finally { s.done(); }
});

test('keel.mjs committer uçtan uca: open Committer satırı ve checkpoint kapısı', () => {
  const s = sandbox();
  try {
    const cli = path.join(keel, 'scripts/keel.mjs');
    const open = spawnSync(process.execPath, [cli, 'open', '--root', s.repo, '--json'], { encoding: 'utf8', env: s.env });
    assert.ok(open.status === 0 || open.status === 1, open.stderr); // verify FAIL de 1 döner; JSON yine basılır
    const r = JSON.parse(open.stdout);
    assert.ok(r.committer && r.committer.status, 'open raporu committer durumunu taşımalı');
    // Ajan kimliği olan depoda --check 1 döner.
    applyCommitter(s.repo, { name: 'agent-keel', email: 'agent@local' });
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
    assert.equal(g.ok, false); assert.match(g.problem, /Fatma Örnek.*Cihan Örnek.*--approve/);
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

test('birleştirme ve geri alma da yabancı kimlikle sessiz geçmez; kaydı yalnız kullanıcı değiştirir', async () => {
  const s = sandbox();
  const old = process.env.KEEL_CONFIG;
  try {
    process.env.KEEL_CONFIG = s.cfg;
    const id = (n, e) => { git(s.repo, ['config', 'user.name', n]); git(s.repo, ['config', 'user.email', e]); };
    saveMachineCommitter({ name: 'Ada Test', email: 'ada@ornek.com' }, { env: s.env });
    id('Ada Test', 'ada@ornek.com');
    const since = new Date(Date.now() - 5000).toISOString();
    for (const m of ['bir', 'iki']) git(s.repo, ['commit', '-q', '--allow-empty', '-m', m]);
    assert.deepEqual(localForeignCommits(s.repo, { since, env: s.env }), []);
    id('Baska Biri', 'baska@ornek.com');
    git(s.repo, ['revert', '--no-edit', '--allow-empty', 'HEAD']);
    if (git(s.repo, ['log', '-1', '--format=%cn']).stdout.trim() !== 'Baska Biri') git(s.repo, ['commit', '-q', '--allow-empty', '--no-verify', '-m', 'atla']);
    assert.equal(localForeignCommits(s.repo, { since, env: s.env }).length, 1);
    // Yazarı başka olan ve başka dalda atılıp ileri sarılan commit de görülür; onay yalnız adı yazılanı kapsar.
    id('Ada Test', 'ada@ornek.com');
    git(s.repo, ['checkout', '-q', '-b', 'yan']);
    git(s.repo, ['commit', '-q', '--allow-empty', '--no-verify', '--author=Ucuncu Kisi <ucuncu@ornek.com>', '-m', 'yazar']);
    git(s.repo, ['checkout', '-q', '-']); git(s.repo, ['merge', '-q', '--ff-only', 'yan']);
    assert.equal(localForeignCommits(s.repo, { since, env: s.env }).length, 2);
    writeFileSync(path.join(s.repo, 'agent.config.json'), JSON.stringify({ sdlc: { since } }));
    const onay = (onayla) => runCommitterCli({ root: s.repo, env: s.env, log: () => {}, onayla, by: 'Ada Test' });
    const kalan = () => foreignCommits(s.repo, { since, env: s.env }).map((x) => x.who.name).sort();
    assert.equal(await onay(true), 2, 'eski commit sahibi adıyla onaylanır');
    assert.equal(await onay(''), 2);
    assert.equal(await onay('Yok Boyle <yok@ornek.com>'), 2);
    assert.deepEqual(kalan(), ['Baska Biri', 'Ucuncu Kisi']);
    id('Baska Biri', 'baska@ornek.com');
    assert.equal(await onay(true), 0);
    assert.deepEqual(kalan(), ['Ucuncu Kisi'], 'etkin kimliğin onayı ötekini kapsamaz');
    id('Ada Test', 'ada@ornek.com');
    assert.equal(await onay('Ucuncu Kisi <ucuncu@ornek.com>'), 0);
    assert.deepEqual(kalan(), []);
    git(s.repo, ['config', '--unset-all', 'keel.committerApproved']);
    id('Baska Biri', 'baska@ornek.com');
    // Birleştirme sürerken commit-msg kimliği ölçer.
    writeFileSync(path.join(s.repo, '.git/MERGE_HEAD'), git(s.repo, ['rev-parse', 'HEAD~1']).stdout);
    writeFileSync(path.join(s.tmp, 'msg'), 'Merge');
    const e = [];
    assert.equal(await runAdimCli({ root: s.repo, _: ['commit-msg', path.join(s.tmp, 'msg')], err: (x) => e.push(x) }), 1);
    assert.match(e.join(), /kimlik: commit kimliği Baska Biri/);
    rmSync(path.join(s.repo, '.git/MERGE_HEAD'));
    const cli = (o) => runCommitterCli({ root: s.repo, env: s.env, log: () => {}, ...o });
    assert.equal(await cli({ name: 'Baska Biri', email: 'baska@ornek.com' }), 2);
    assert.equal(await cli({ clear: true }), 2);
    assert.equal(await cli({ name: 'Baska Biri', email: 'baska@ornek.com', by: 'claude' }), 2);
    assert.equal(machineCommitter({ env: s.env }).name, 'Ada Test');
    assert.equal(await cli({ name: 'Baska Biri', email: 'baska@ornek.com', by: 'Ada Test' }), 0);
  } finally { if (old === undefined) delete process.env.KEEL_CONFIG; else process.env.KEEL_CONFIG = old; s.done(); }
});

test('ekip arkadaşının commit\'i rebase, ileri sarma ve çakışmalı cherry-pick ile yabancı sayılmaz', () => {
  const s = sandbox();
  try {
    const id = (n, e) => { git(s.repo, ['config', 'user.name', n]); git(s.repo, ['config', 'user.email', e]); };
    const save = (f, x, m) => { writeFileSync(path.join(s.repo, f), x); git(s.repo, ['add', f]); git(s.repo, ['commit', '-q', '--no-verify', '-m', m]); };
    saveMachineCommitter({ name: 'Ada Test', email: 'ada@ornek.com' }, { env: s.env });
    id('Ada Test', 'ada@ornek.com');
    save('a.txt', 'bir\n', 'taban');
    const since = new Date(Date.now() - 60000).toISOString();
    // Ekip arkadaşı başka bir klonda çalışır; buraya yalnız fetch ile gelir.
    const other = path.join(s.tmp, 'ekip');
    spawnSync('git', ['clone', '-q', s.repo, other]);
    const o = (...a) => { const r = spawnSync('git', ['-C', other, '-c', 'user.name=Ekip Arkadasi', '-c', 'user.email=ekip@ornek.com', ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); };
    writeFileSync(path.join(other, 'a.txt'), 'ekip\n'); o('commit', '-q', '--no-verify', '-am', 'ekip');
    git(s.repo, ['fetch', '-q', other, 'HEAD:refs/remotes/ekip/is']);
    const base = git(s.repo, ['rev-parse', 'HEAD']).stdout.trim();
    save('b.txt', 'x\n', 'benim');
    git(s.repo, ['rebase', '-q', 'ekip/is']);
    assert.equal(git(s.repo, ['log', '-1', '--format=%s', 'HEAD~1']).stdout.trim(), 'ekip', 'rebase oldu');
    assert.deepEqual(foreignCommits(s.repo, { since, env: s.env }), []);
    git(s.repo, ['reset', '-q', '--hard', base]);
    git(s.repo, ['rebase', '-q', 'ekip/is']);
    assert.deepEqual(foreignCommits(s.repo, { since, env: s.env }), []);
    git(s.repo, ['reset', '-q', '--hard', base]);
    save('a.txt', 'benim\n', 'cakisan');
    spawnSync('git', ['-C', s.repo, 'cherry-pick', 'ekip/is'], { env: s.env });
    writeFileSync(path.join(s.repo, 'a.txt'), 'cozum\n'); git(s.repo, ['add', 'a.txt']);
    git(s.repo, ['commit', '-q', '--no-verify', '--no-edit']);
    assert.equal(git(s.repo, ['log', '-1', '--format=%an']).stdout.trim(), 'Ekip Arkadasi');
    assert.deepEqual(foreignCommits(s.repo, { since, env: s.env }), []);
  } finally { s.done(); }
});

test('guardCommitter: makine kaydı yoksa global insan kimliğini kayda geçirir; ajan kimliğini geçirmez', () => {
  const s = sandbox();
  try {
    // Genel git config'de insan kimliği var, makine kaydı yok → ilk guard kaydı kurar.
    git(s.repo, ['config', '--global', 'user.name', 'Genel Kişi']);
    git(s.repo, ['config', '--global', 'user.email', 'genel@ornek.com']);
    const logs = [];
    const g = guardCommitter(s.repo, { env: s.env, log: (l) => logs.push(l) });
    assert.equal(g.ok, true);
    const m = machineCommitter({ env: s.env });
    assert.equal(m?.email, 'genel@ornek.com');
    assert.ok(logs.some((l) => l.includes('makine kaydı yoktu')));
  } finally { s.done(); }

  const s2 = sandbox();
  try {
    // Genel git config ajan kimliği taşıyorsa makine kaydı kurulmaz, commit durur.
    git(s2.repo, ['config', '--global', 'user.name', 'Devin']);
    git(s2.repo, ['config', '--global', 'user.email', 'devin@local']);
    const g = guardCommitter(s2.repo, { env: s2.env, log: () => {} });
    assert.equal(g.ok, false);
    assert.equal(machineCommitter({ env: s2.env }), null);
  } finally { s2.done(); }
});

test('ekip üyeleri (members): kullanıcı onayıyla eklenen üye izinli, ajan ekleme/onaylama reddedilir', async () => {
  const s = sandbox();
  try {
    const cli = (o) => runCommitterCli({ root: s.repo, env: s.env, log: () => {}, ...o });
    // Ana kimlik olmadan üye eklenemez.
    assert.equal(await cli({ addMember: true, name: 'Ayşe Yılmaz', email: 'ayse@ornek.com', by: 'Cihan Örnek' }), 2);

    saveMachineCommitter({ name: 'Cihan Örnek', email: 'cihan@ornek.com' }, { env: s.env });
    applyCommitter(s.repo, { name: 'Ayşe Yılmaz', email: 'ayse@ornek.com' });
    // Eklenmeden önce yabancı kimlik olarak durur.
    assert.equal(guardCommitter(s.repo, { env: s.env }).ok, false);

    // Onaysız veya ajan onayıyla ekleme reddedilir; ajan kimliği üye olarak eklenemez.
    assert.equal(await cli({ addMember: true, name: 'Ayşe Yılmaz', email: 'ayse@ornek.com' }), 2);
    assert.equal(await cli({ addMember: true, name: 'Ayşe Yılmaz', email: 'ayse@ornek.com', by: 'claude' }), 2);
    assert.equal(await cli({ addMember: true, name: 'Devin', email: 'devin@ornek.com', by: 'Cihan Örnek' }), 2);
    assert.throws(() => saveMachineMember({ name: 'Devin', email: 'devin@ornek.com' }, { by: 'Cihan Örnek', env: s.env }), /ajan kimliği/);
    assert.throws(() => saveMachineMember({ name: 'Ayşe Yılmaz', email: 'ayse@ornek.com' }, { by: 'gemini', env: s.env }), /ajan ekleyemez/);
    assert.deepEqual(machineMembers({ env: s.env }), []);

    // Kullanıcı onayıyla eklenir ve izin verilir.
    assert.equal(await cli({ addMember: true, name: 'Ayşe Yılmaz', email: 'ayse@ornek.com', by: 'Cihan Örnek' }), 0);
    assert.equal(guardCommitter(s.repo, { env: s.env }).ok, true);
    assert.equal(await cli({ check: true }), 0);

    // listMembers JSON çıktısı ana kimlik + üyeleri döner.
    const out = [];
    assert.equal(await runCommitterCli({ root: s.repo, env: s.env, listMembers: true, asJson: true, log: (x) => out.push(x) }), 0);
    const listed = JSON.parse(out.join('\n'));
    assert.equal(listed.primary.email, 'cihan@ornek.com');
    assert.equal(listed.members.length, 1);
    assert.equal(listed.members[0].email, 'ayse@ornek.com');

    // Ana kimlik güncellenince üyeler korunur.
    saveMachineCommitter({ name: 'Cihan K.', email: 'cihan@ornek.com' }, { env: s.env });
    assert.equal(machineMembers({ env: s.env }).length, 1);

    // foreignCommits de izinli üyeyi yabancı saymaz.
    const since = new Date(Date.now() - 5000).toISOString();
    git(s.repo, ['commit', '-q', '--allow-empty', '--no-verify', '-m', 'member commit']);
    assert.deepEqual(foreignCommits(s.repo, { since, env: s.env }), []);

    // Üye çıkarma: onaysız/ajan reddedilir, kullanıcı onayıyla silinir.
    assert.equal(await cli({ removeMember: true, email: 'ayse@ornek.com' }), 2);
    assert.equal(await cli({ removeMember: true, email: 'ayse@ornek.com', by: 'codex' }), 2);
    assert.throws(() => removeMachineMember('ayse@ornek.com', { by: 'claude', env: s.env }), /ajan değiştiremez/);
    assert.equal(await cli({ removeMember: true, email: 'ayse@ornek.com', by: 'Cihan K.' }), 0);
    assert.deepEqual(machineMembers({ env: s.env }), []);
    assert.equal(guardCommitter(s.repo, { env: s.env }).ok, false);
  } finally { s.done(); }
});
