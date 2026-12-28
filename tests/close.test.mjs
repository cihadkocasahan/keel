// kapat.test.mjs — "oturumu kapat" zinciri gerçek bir lite projede baştan sona (ADR 0038).
import './isolate.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { choices } from '../scripts/lib/step.mjs';
import { initProject } from '../scripts/lib/init.mjs';
import { AREAS, decide } from '../scripts/lib/capability.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const git = (cwd, ...args) => spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8' });
const ENV = { ...process.env, KEEL_SOHBET: '0', KEEL_HOME: keel, CLAUDE_CODE_SESSION_ID: 'test-a' };
const put = (root, f, t) => { mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); writeFileSync(path.join(root, f), t); };

function withProject(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-adim-'));
  const root = path.join(tmp, 'p');
  try {
    initProject(keel, { name: 'Adım Deneme', target: root, stack: 'generic', log: () => {} });
    git(root, 'init', '-q', '-b', 'master');
    for (const [k, v] of [['user.name', 'Deneme Kisi'], ['user.email', 'kisi@ornek.com'], ['core.autocrlf', 'false']]) git(root, 'config', k, v);
    git(root, 'add', '-A');
    // Kurulum commit'i oturumdan önceye ait: aynı saniyede atılırsa oturumun işi sayılır.
    const once = new Date(Date.now() - 60_000).toISOString();
    spawnSync('git', ['-C', root, 'commit', '-q', '-m', 'init'], { env: { ...process.env, GIT_AUTHOR_DATE: once, GIT_COMMITTER_DATE: once } });
    git(root, 'switch', '-q', '-c', 'develop');
    git(root, 'config', 'core.hooksPath', '.githooks');
    const run = (...args) => { const r = spawnSync(process.execPath, [path.join(root, '.agents/bin/keel.mjs'), ...args], { input: '', cwd: root, encoding: 'utf8', env: ENV }); return { rc: r.status, out: r.stdout + r.stderr }; };
    return fn({ root, run, tmp });
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
const talimat = (run) => run('talimat', 'add', '--said', 's', '--understood', 'u', '--plan', 'p', '--done-when', 'd').out.match(/T-\d{8}-\d{2}/)[0];
const cp = (run, msg, files, ...x) => run('checkpoint', `--message=${msg}`, `--files=${files}`, '--skip-gates', ...x);

test('kapat: eksikte durur, düzelince kaldığı yerden sürer, yalnız yerel depoya gönderir', () => withProject(({ root, run, tmp }) => {
  spawnSync('git', ['init', '-q', '--bare', path.join(tmp, 'yerel.git')]);
  git(root, 'remote', 'add', 'yerel', path.join(tmp, 'yerel.git'));
  git(root, 'remote', 'add', 'internet', 'https://example.com/x/y.git');
  run('open', '--task', 'k');
  let r = run('kapat', '--sohbet-yok', 'deneme');
  assert.equal(r.rc, 2); assert.match(r.out, /\[DUR\] denetim/);
  // Kapanışın istediği seçimler
  const f = path.join(root, 'agent.config.json'); const c = JSON.parse(readFileSync(f, 'utf8'));
  c.brief = { goal: 'deneme', done: ['x'] }; writeFileSync(f, JSON.stringify(c, null, 2));
  decide(root, Object.keys(AREAS).join(','), { deger: 'yok', why: 'deneme', by: 'agent' });
  run('adim', 'uygula'); run('adim', 'onayla', 'hepsi', '--by', 'agent');
  put(root, '.agentwork/cevap.json', JSON.stringify({ decidedBy: 'agent', answers: { 'first-release': 'core' } }));
  run('discover', '--answers', '.agentwork/cevap.json');
  assert.deepEqual(choices(root).filter((x) => ['onaysiz', 'degismis', 'uygulanmamis', 'gecersiz'].includes(x.durum)).map((x) => `${x.id}: ${x.not}`), []);
  const id = talimat(run);
  r = run('kapat', '--sohbet-yok', 'deneme');
  assert.match(r.out, /\[DUR\] talimat/, r.out);
  run('talimat', 'done', id, '--result', 'r', '--evidence', 'e');
  r = run('kapat', '--sohbet-yok', 'deneme');
  assert.match(r.out, /\[DUR\] is-commit/, r.out);
  const kirli = git(root, 'ls-files', '-mo', '--exclude-standard').stdout.trim().split('\n').join(',');
  r = cp(run, 'chore: record choices', kirli, '--trivial=kurulum');
  assert.equal(r.rc, 0, r.out);
  r = run('kapat', '--sohbet-yok', 'deneme');
  assert.match(r.out, /\[DUR\] durum: .*CONTEXT\.md/, r.out);
  assert.ok(existsSync(path.join(root, '.agentwork/kapat.json')), 'yarım kapanış kayıtlı');
  for (const d of ['CONTEXT.md', 'docs/handoff.md']) if (existsSync(path.join(root, d))) put(root, d, readFileSync(path.join(root, d), 'utf8').trimEnd() + '\n\nKapanış notu.\n');
  // Sohbet halkası (ADR 0042): özet boşsa da, son kullanıcı mesajının gerisindeyse de durur.
  const ham = path.join(tmp, 'claude/projects/x'); mkdirSync(ham, { recursive: true });
  const mesaj = (text, timestamp) => appendFileSync(path.join(ham, 'test-a.jsonl'), JSON.stringify({ type: 'user', timestamp, sessionId: 'test-a', message: { role: 'user', content: text } }) + '\n');
  mesaj('ilk istek', '2026-12-23T01:00:00.000Z');
  Object.assign(ENV, { KEEL_SOHBET: '1', CLAUDE_CONFIG_DIR: path.join(tmp, 'claude') });
  const kayit = path.join(root, '.agentwork/kapat.json');
  const st = JSON.parse(readFileSync(kayit, 'utf8')); delete st.sohbetYok; writeFileSync(kayit, JSON.stringify(st));
  assert.match(run('kapat').out, /\[DUR\] sohbet: özet (yazılmamış|geride kaldı)/);
  const ozet = path.join(root, 'docs/chats/2026-12-23-test-a-ozet.md');
  writeFileSync(ozet, readFileSync(ozet, 'utf8').replaceAll('(doldurulacak)', 'yazıldı'));
  assert.equal(run('sohbet', 'islendi').rc, 0);
  mesaj('sonradan gelen istek', '2026-12-23T02:00:00.000Z');
  r = run('kapat');
  assert.match(r.out, /\[DUR\] sohbet: özet geride kaldı/, r.out);
  assert.match(run('sohbet', 'yeni').out, /sonradan gelen istek/);
  writeFileSync(ozet, readFileSync(ozet, 'utf8') + '\nek\n');
  assert.equal(run('sohbet', 'islendi').rc, 0);
  r = run('kapat');
  assert.equal(r.rc, 0, r.out); assert.match(r.out, /sürüyor/); assert.match(r.out, /KAPAT: TAMAM/); assert.match(r.out, /gönderilmedi.*internet/);
  assert.equal(git(path.join(tmp, 'yerel.git'), 'rev-parse', 'develop').stdout, git(root, 'rev-parse', 'HEAD').stdout);
  assert.ok(!existsSync(path.join(root, '.agentwork/kapat.json')));
  assert.equal(git(root, 'status', '--porcelain').stdout, '');
}));
