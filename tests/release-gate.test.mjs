// surum.test.mjs — sürüm kuralı ve kapısı (ADR 0041): numara, kullanıcı onayı, şartlar, açılış satırı.
import './isolate.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { copyOf } from './template.mjs';
import { fileURLToPath } from 'node:url';
import { initProject } from '../scripts/lib/init.mjs';
import { closeProblems, writeStamp } from '../scripts/lib/step.mjs';
import { openQuestions, recordDecisions } from '../scripts/lib/discover.mjs';
import { buildIndex, indexIsCurrent } from '../scripts/lib/index.mjs';
import { recordKarar, recordOnay, revertKarar } from '../scripts/lib/decision.mjs';
import { changeKind, formatUnreleased, nextVersion, releaseProblems, unreleased, versionFileProblems } from '../scripts/lib/release.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENV = { ...process.env, KEEL_SOHBET: '0', KEEL_HOME: keel };
const git = (cwd, ...args) => spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8' });
const n = (x) => ({ bozan: 0, feat: 0, fix: 0, kod: 0, ...x });

test('numara kuralı: düzeltme yama, özellik ara, bozan 0.x\'te ara 1.0 sonrası ana; belge sürüm çıkarmaz', () => {
  assert.equal(nextVersion('v0.48.3', n({ fix: 3 })), 'v0.48.4');
  assert.equal(nextVersion('v0.48.3', n({ kod: 1 })), 'v0.48.4');
  assert.equal(nextVersion('v0.48.3', n({ fix: 2, feat: 1 })), 'v0.49.0');
  assert.equal(nextVersion('v0.48.3', n({ bozan: 1 })), 'v0.49.0');
  assert.equal(nextVersion('v1.4.2', n({ bozan: 1, feat: 2 })), 'v2.0.0');
  assert.equal(nextVersion('v1.4.2', n({})), '');
  assert.equal(nextVersion('', n({ fix: 1 })), 'v0.1.0');
  assert.deepEqual(['feat(x): a', 'fix: a', 'refactor: a', 'docs: a', 'chore: a', 'test: a', 'fix!: a', 'fix: a\n\nBREAKING CHANGE: b', 'Merge x'].map(changeKind), ['feat', 'fix', 'kod', '', '', '', 'bozan', 'bozan', '']);
});

test('sürüm dosyaları: kart, plugin ve package geride kalırsa kapı durur (v0.63.1 CI kırmızısı)', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'keel-surum-dosya-'));
  try {
    const put = (card, plugin) => {
      mkdirSync(path.join(root, '.agents'), { recursive: true });
      writeFileSync(path.join(root, '.agents/VERSION'), '0.63.1\n');
      writeFileSync(path.join(root, 'package.json'), '{"version":"0.63.1"}');
      writeFileSync(path.join(root, 'agent.config.json'), JSON.stringify({ keelVersion: card }));
      writeFileSync(path.join(root, 'plugin.json'), JSON.stringify({ version: plugin }));
    };
    put('0.63.1', '0.63.1');
    assert.deepEqual(versionFileProblems(root, 'v0.63.1'), []);
    put('0.63.0', '0.63.0');
    assert.deepEqual(versionFileProblems(root, 'v0.63.1'), ['numara: agent.config.json 0.63.0, sürüm v0.63.1', 'numara: plugin.json 0.63.0, sürüm v0.63.1']);
    rmSync(path.join(root, 'plugin.json'));
    assert.match(versionFileProblems(root, 'v0.63.1').join(), /plugin\.json okunamadı/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('dizin: sürüm değişince INDEX.md bayat sayılır, satır sonu farkı sayılmaz', () => withProject(({ root }) => {
  const f = path.join(root, 'INDEX.md');
  const md = buildIndex(root).markdown.replace(/\r\n/g, '\n');
  writeFileSync(f, md.replace(/\n/g, '\r\n'));
  assert.equal(indexIsCurrent(root), true);
  writeFileSync(f, md + 'eski\n');
  assert.equal(indexIsCurrent(root), false);
  rmSync(f);
  assert.equal(indexIsCurrent(root), false);
}));

function withProject(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-surum-'));
  const root = path.join(tmp, 'p');
  try {
    copyOf('p', root, (root) => {
      initProject(keel, { name: 'Sürüm Deneme', target: root, stack: 'generic', log: () => {} });
      git(root, 'init', '-q', '-b', 'master');
      for (const [k, v] of [['user.name', 'Deneme Kisi'], ['user.email', 'kisi@ornek.com'], ['core.autocrlf', 'false']]) git(root, 'config', k, v);
    });
    let n = 0;
    const commit = (msg) => { writeFileSync(path.join(root, 'is.txt'), `${++n}\n`); git(root, 'add', '-A'); assert.equal(git(root, 'commit', '-q', '--no-verify', '-m', msg).status, 0); };
    commit('init');
    git(root, 'tag', '-a', 'v0.1.0', '-m', 'ilk');
    git(root, 'switch', '-q', '-c', 'develop');
    const run = (...args) => { const r = spawnSync(process.execPath, [path.join(root, '.agents/bin/keel.mjs'), ...args], { cwd: root, encoding: 'utf8', env: ENV }); return { rc: r.status, out: r.stdout + r.stderr }; };
    return fn({ root, run, commit });
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
const tags = (root) => git(root, 'tag').stdout.split('\n').filter(Boolean);
const setCard = (root, fn) => { const f = path.join(root, 'agent.config.json'); const c = JSON.parse(readFileSync(f, 'utf8')); fn(c); writeFileSync(f, JSON.stringify(c, null, 2) + '\n'); };

test('açılış: son etiketten beri sürüm dalına gitmemiş işi sayar; belge ve birleşmiş iş sayılmaz', () => withProject(({ root, run, commit }) => {
  commit('docs: not');
  assert.equal(formatUnreleased(unreleased(root)), '');
  assert.doesNotMatch(run('open', '--task', 'x').out, /Yayımlanmamış/);
  assert.match(releaseProblems(root).join(), /belge ve kayıt değişikliği sürüm çıkarmaz/);
  commit('fix: a'); commit('fix: b'); commit('feat: c');
  assert.match(run('open', '--task', 'x').out, /Yayımlanmamış: 1 özellik, 2 düzeltme \(v0\.1\.0 sonrası\) → öneri v0\.2\.0; kararı kullanıcı verir/);
  git(root, 'switch', '-q', 'master'); git(root, 'merge', '-q', '--no-ff', 'develop', '-m', 'birleşti'); git(root, 'switch', '-q', 'develop');
  assert.match(formatUnreleased(unreleased(root)), /^Etiketsiz: 1 özellik, 2 düzeltme master dalında/);
  // Özeti son kullanıcı mesajının gerisinde kalan sohbetle sürüm çıkmaz (ADR 0042).
  const ham = path.join(root, '.agentwork/claude/projects/x'); mkdirSync(ham, { recursive: true });
  writeFileSync(path.join(ham, 'surum-a.jsonl'), JSON.stringify({ type: 'user', timestamp: '2026-12-23T01:00:00.000Z', sessionId: 'surum-a', message: { role: 'user', content: 'istek' } }) + '\n');
  mkdirSync(path.join(root, 'docs/chats'), { recursive: true });
  writeFileSync(path.join(root, 'docs/chats/2026-12-23-a-ozet.md'), '<!-- sohbet:surum-a -->\n# Sohbet özeti\n');
  const eski = { ...process.env };
  try {
    Object.assign(process.env, { CLAUDE_CONFIG_DIR: path.join(root, '.agentwork/claude'), CLAUDE_CODE_SESSION_ID: 'surum-a', KEEL_SOHBET: '1' });
    assert.match(releaseProblems(root, { tag: 'v0.2.0' }).join('\n'), /1 kullanıcı mesajı özete işlenmemiş/);
  } finally { for (const k of ['CLAUDE_CONFIG_DIR', 'CLAUDE_CODE_SESSION_ID', 'KEEL_SOHBET']) { if (eski[k] === undefined) delete process.env[k]; else process.env[k] = eski[k]; } }
  rmSync(path.join(root, 'docs/chats'), { recursive: true });
  const u = unreleased(root);
  assert.equal(u.bekleyen.feat, 0, 'sürüm dalına gitti'); assert.equal(u.oneri, 'v0.2.0', 'etiketlenmediği için numara önerisi durur');
}));

test('onay: yalnız o sürüm için, kullanıcı adına ve geri alınmamış kayıt sayılır; küçük numara reddedilir', () => withProject(({ root, commit }) => {
  commit('feat: a');
  const missing = (tag) => releaseProblems(root, { tag }).some((x) => x.startsWith('onay:'));
  assert.ok(missing('v0.2.0'));
  recordOnay(root, { what: 'x', kapsam: 'surum/v0.3.0', by: 'Kisi' }); assert.ok(missing('v0.2.0'), 'başka sürümün onayı');
  recordOnay(root, { what: 'x', kapsam: 'surum', by: 'Kisi' }); assert.ok(missing('v0.2.0'), 'toptan onay olmaz');
  recordOnay(root, { what: 'x', kapsam: 'surum/v0.2.0', by: 'claude' }); assert.ok(missing('v0.2.0'), 'ajan kendine onay veremez');
  const id = recordKarar(root, { cls: 'kullanici', what: 'x', kapsam: 'surum/v0.2.0' });
  recordOnay(root, { what: 'x', kapsam: 'surum/v0.2.0', by: 'Kisi', forId: id }); assert.ok(!missing('v0.2.0'));
  revertKarar(root, id); assert.ok(missing('v0.2.0'), 'geri alınan onay düşer');
  assert.match(releaseProblems(root, { tag: 'v0.1.1' }).join('\n'), /v0\.1\.1 küçük; .*en az v0\.2\.0/);
  assert.match(releaseProblems(root, { tag: 'sprint-001' }).join(), /sürüm numarası değil/);
}));

test('ilk sürüm: iş önceden birleşmişse açık numara kabul edilir', () => withProject(({ root, commit }) => {
  git(root, 'tag', '-d', 'v0.1.0'); commit('feat: a');
  git(root, 'switch', '-q', 'master'); git(root, 'merge', '-q', '--no-ff', 'develop', '-m', 'birleşti'); git(root, 'switch', '-q', 'develop');
  assert.match(releaseProblems(root).join(), /sürüm çıkarmaz/);
  assert.match(releaseProblems(root, { tag: 'v0.1.0' }).join(), /onay: v0\.1\.0/);
}));

test('sprint close: onaysız sürüm durur, --no-release geçer; onay ve kanıtla birleşir, etiketlenir', () => withProject(({ root, run, commit }) => {
  mkdirSync(path.join(root, 'docs'), { recursive: true });
  writeFileSync(path.join(root, 'docs/sprint-001.md'), '# Sprint\n\n<!-- @id:GATES @required:true -->\n- `node --version` → sürüm\n<!-- @end -->\n');
  setCard(root, (c) => { c.brief = { goal: 'deneme' }; });
  commit('feat: a\n\nTrivial: deneme\nDocs: not needed (deneme)');
  assert.equal(run('sprint', 'open', '001').rc, 0);
  commit('docs: sprint aç');
  let r = run('sprint', 'close', '001');
  assert.equal(r.rc, 1, r.out);
  for (const x of [/onay: v0\.2\.0 için kullanıcı onayı yok/, /test: koşulmuş test kanıtı yok/, /kanıt: CI sonucu/]) assert.match(r.out, x);
  assert.deepEqual(tags(root), ['v0.1.0']);
  assert.match(readFileSync(path.join(root, '.agents/sprints.json'), 'utf8'), /"open"/, 'sprint açık kaldı');
  const bad = path.join(root, '..', 'bozuk-hook'); mkdirSync(bad);
  writeFileSync(path.join(bad, 'pre-commit'), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  const hooks = git(root, 'config', 'core.hooksPath').stdout.trim();
  git(root, 'config', 'core.hooksPath', bad);
  assert.equal(run('sprint', 'close', '001', '--no-release').rc, 1, 'kapanış commit\'i atılamadı');
  if (hooks) git(root, 'config', 'core.hooksPath', hooks); else git(root, 'config', '--unset', 'core.hooksPath');
  r = run('sprint', 'close', '001', '--no-release');
  assert.equal(r.rc, 0, r.out); assert.match(r.out, /önceki kapanışın commit'i eksik, tamamlanıyor/);
  assert.equal(git(root, 'status', '--porcelain', '--', '.agents/sprints.json').stdout, '');
  const log = () => readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');
  assert.doesNotMatch(log(), /\[0\.2\.0\]|\[sprint-001\]/, 'sürümsüz kapanış [Unreleased] girdilerini yerinde bırakır');

  recordOnay(root, { what: 'v0.2.0', kapsam: 'surum/v0.2.0', by: 'Kisi' });
  writeStamp(root, { kanit: { komut: 'x', cikis: 0, bitis: new Date().toISOString() } });
  commit('docs: onay');
  const close = ['sprint', 'close', '001', '--kanit', 'CI: yok; yükseltme: gerekmez, deneme'];
  r = run(...close);
  assert.equal(r.rc, 1, 'kayıtsız seçimle sürüm çıkmaz'); assert.match(r.out, /dal-stratejisi:|kurulum:/);
  // Seçim ve geçmiş eksikleri kendi testlerinde; burada kapanış denetimi susturulmadan karşılanır.
  setCard(root, (c) => { c.sdlc.since = ''; });
  const left = closeProblems(root).filter((x) => !/^(kapat|surum|onceki|acilis):/.test(x));
  if (left.length) satisfy(root, run, left);
  commit('docs: seçimler\n\nTrivial: deneme');
  writeFileSync(path.join(root, 'kirli.txt'), 'x');
  assert.match(run(...close).out, /commit edilmemiş değişiklik/, 'kapalı sprintten sürüm de temiz ağaç ister');
  rmSync(path.join(root, 'kirli.txt'));
  const plan = path.join(root, 'docs/sprint-001.md'), planText = readFileSync(plan, 'utf8');
  writeFileSync(plan, planText.replace('node --version', 'node -e "process.exit(1)"')); commit('docs: kırmızı kapı\n\nTrivial: deneme');
  r = run(...close);
  assert.equal(r.rc, 1); assert.match(r.out, /kapılar kırmızı/); assert.deepEqual(tags(root), ['v0.1.0']);
  writeFileSync(plan, planText); commit('docs: yeşil kapı\n\nTrivial: deneme');
  r = run(...close, '--dry-run');
  assert.equal(r.rc, 0, r.out); assert.deepEqual(tags(root), ['v0.1.0'], 'dry-run yazmaz');
  r = run(...close);
  assert.equal(r.rc, 0, r.out);
  assert.deepEqual(tags(root), ['v0.1.0', 'v0.2.0']);
  assert.match(log(), /## \[0\.2\.0\] - /);
  assert.equal(git(root, 'merge-base', '--is-ancestor', 'develop', 'master').status, 0);
  assert.equal(formatUnreleased(unreleased(root)), '');
}));

function satisfy(root, run, left) {
  git(root, 'config', 'core.hooksPath', '.githooks');
  run('yetenek', 'karar', [...new Set(left.join(' ').match(/bağlanmamış \(([^)]*)\)/)?.[1].split(', ') ?? [])].join(','), '--deger', 'yok', '--why', 'deneme', '--by', 'agent');
  run('mode', '--set', 'generic'); run('adim', 'uygula');
  recordDecisions(root, { decidedBy: 'user', answers: Object.fromEntries(openQuestions(root).open.map((q) => [q.id, q.options[0].value])) });
  const id = run('talimat', 'add', '--said', 's', '--understood', 'u', '--plan', 'p', '--done-when', 'd').out.match(/T-\d{8}-\d{2}/)[0];
  run('talimat', 'done', id, '--result', 'r', '--evidence', 'e');
  setCard(root, (c) => { c.sdlc.since = new Date(Date.now() + 1000).toISOString(); });
  run('adim', 'onayla', 'hepsi', '--by', 'user');
  const rest = closeProblems(root).filter((x) => !/^(kapat|surum|onceki|acilis):/.test(x));
  assert.deepEqual(rest, [], 'deneme projesi kapanışa hazır olmalı');
}

test('elle atılan onaysız etiket kapanışta yakalanır; kapı öncesi etiket ve onaylı etiket sorulmaz', () => withProject(({ root, commit }) => {
  setCard(root, (c) => { c.sdlc.isBirimi = new Date(Date.now() - 60000).toISOString(); });
  commit('feat: a');
  recordOnay(root, { what: 'x', kapsam: 'surum/v0.1.0', by: 'Kisi' });
  assert.doesNotMatch(closeProblems(root).join('\n'), /surum:/);
  git(root, 'tag', '-a', 'v0.2.0', '-m', 'elle'); git(root, 'tag', '-a', 'v0.3.0-rc.1', '-m', 'elle');
  assert.match(closeProblems(root).join('\n'), /surum: onaysız sürüm etiketi: v0\.2\.0, v0\.3\.0-rc\.1/);
  setCard(root, (c) => { c.sdlc.isBirimi = new Date(Date.now() + 60000).toISOString(); });
  assert.doesNotMatch(closeProblems(root).join('\n'), /surum:/);
}));
