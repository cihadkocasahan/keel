// adim.test.mjs — adım, seçim, belge, yetenek ve paylaşım kapıları gerçek bir lite projede (ADR 0037–0040).
import './isolate.mjs';
import { test } from 'node:test';
import { isShared } from '../scripts/lib/secrets.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { copyOf } from './template.mjs';
import { fileURLToPath } from 'node:url';
import { choices, closeProblems, confirmChoice, noteOpening, shellArg, steps, unfinishedProblem } from '../scripts/lib/step.mjs';
import { userDocGap } from '../scripts/lib/doc-check.mjs';
import { initProject } from '../scripts/lib/init.mjs';
import { isLocalRemote } from '../scripts/lib/close.mjs';
import { scanText } from '../scripts/lib/secrets.mjs';
import { abilityRows, addAbility, AREAS, decide } from '../scripts/lib/capability.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const git = (cwd, ...args) => spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8' });
const ENV = { ...process.env, KEEL_SOHBET: '0', KEEL_HOME: keel, CLAUDE_CODE_SESSION_ID: 'test-a' };
const put = (root, f, t) => { mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); writeFileSync(path.join(root, f), t); };

function withProject(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-adim-'));
  const root = path.join(tmp, 'p');
  try {
    copyOf('p', root, (root) => {
      initProject(keel, { name: 'Adım Deneme', target: root, stack: 'generic', log: () => {} });
      git(root, 'init', '-q', '-b', 'master');
      for (const [k, v] of [['user.name', 'Deneme Kisi'], ['user.email', 'kisi@ornek.com'], ['core.autocrlf', 'false']]) git(root, 'config', k, v);
      git(root, 'add', '-A'); git(root, 'commit', '-q', '-m', 'init');
      git(root, 'switch', '-q', '-c', 'develop');
      git(root, 'config', 'core.hooksPath', '.githooks');
    });
    const run = (...args) => { const r = spawnSync(process.execPath, [path.join(root, '.agents/bin/keel.mjs'), ...args], { cwd: root, encoding: 'utf8', env: ENV }); return { rc: r.status, out: r.stdout + r.stderr }; };
    return fn({ root, run });
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
const talimat = (run) => run('talimat', 'add', '--said', 's', '--understood', 'u', '--plan', 'p', '--done-when', 'd').out.match(/T-\d{8}-\d{2}/)[0];
const cp = (run, msg, files, ...x) => run('checkpoint', `--message=${msg}`, `--files=${files}`, '--skip-gates', ...x);

test('checkpoint: açılış, talimat, test kanıtı ve kullanıcı belgesi olmadan özellik geçmez', () => withProject(({ root, run }) => {
  put(root, 'src/a.js', 'export const a = 1;\n');
  put(root, 'CHANGELOG.md', readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8').replace(/(## \[Unreleased\][^\n]*\n)/, '$1\n- a eklendi\n'));
  let r = cp(run, 'feat: a', 'src/a.js,CHANGELOG.md');
  assert.equal(r.rc, 1); assert.match(r.out, /açılış raporu alınmamış/); assert.match(r.out, /talimat:/);
  run('open', '--task', 'a');
  const id = talimat(run);
  run('queue', 'add', 'a'); run('queue', 'start');
  r = cp(run, 'feat: a', 'src/a.js,CHANGELOG.md');
  assert.equal(r.rc, 1); assert.match(r.out, /README ya da docs/);
  put(root, 'README.md', readFileSync(path.join(root, 'README.md'), 'utf8') + '\n## a\n\na değerini verir.\n');
  const files = 'src/a.js,CHANGELOG.md,README.md';
  r = cp(run, 'feat: a', files);
  assert.equal(r.rc, 1, r.out); assert.match(r.out, /test kanıtı yok/);
  assert.notEqual(run('adim', 'kos', '--', 'node -e "process.exit(3)"').rc, 0);
  r = cp(run, 'feat: a', files);
  assert.equal(r.rc, 1); assert.match(r.out, /son koşu kırmızı/);
  const preview = () => run('checkpoint', '--message', 'feat: a', '--files', files, '--dry-run');
  r = preview();
  assert.equal(r.rc, 1, 'önizleme gerçek commit ile aynı kapıda durur'); assert.match(r.out, /son koşu kırmızı/);
  assert.equal(run('adim', 'kos', '--', 'node -e "0"').rc, 0);
  const head = git(root, 'rev-parse', 'HEAD').stdout;
  r = preview();
  assert.equal(r.rc, 0, r.out); assert.match(r.out, /DRY-RUN/); assert.equal(git(root, 'rev-parse', 'HEAD').stdout, head);
  r = cp(run, 'feat: a', files);
  assert.equal(r.rc, 0, r.out);
  assert.match(git(root, 'log', '-1', '--format=%B').stdout, new RegExp(`Talimat: ${id}`), 'tek açık talimat kendiliğinden bağlanır');
}));

test('commit-msg: düz git commit talimatsız ve belgesiz özellikle geçmez; --no-verify kapanışta yakalanır', () => withProject(({ root }) => {
  put(root, 'src/b.js', 'export const b = 1;\n'); git(root, 'add', 'src/b.js');
  let r = git(root, 'commit', '-m', 'chore: b');
  assert.notEqual(r.status, 0); assert.match(r.stderr, /talimat/);
  r = git(root, 'commit', '-m', 'feat: b\n\nTrivial: deneme');
  assert.notEqual(r.status, 0); assert.match(r.stderr, /belge/);
  r = git(root, 'commit', '-m', 'feat: b\n\nTrivial: deneme\n\nCo-Authored-By: Devin <devin@ornek.com>');
  assert.notEqual(r.status, 0); assert.match(r.stderr, /imza/);
  r = git(root, 'commit', '-m', 'chore: b imza denemesi\n\nTrivial: deneme\n\nSigned-off-by: Cihad Kocaşahan <kisi@ornek.com>');
  assert.equal(r.status, 0, 'insan Signed-off-by geçer');
  put(root, 'src/d.js', 'export const d = 1;\n'); git(root, 'add', 'src/d.js');
  assert.equal(git(root, 'commit', '--no-verify', '-m', 'feat: d').status, 0);
  // Kapılar commit'le aynı saniyede açılmış olabilir; commit tarihi saniyeye yuvarlıdır, yine de görülmeli.
  const f = path.join(root, 'agent.config.json'); const c = JSON.parse(readFileSync(f, 'utf8'));
  c.sdlc.since = git(root, 'log', '-1', '--format=%aI').stdout.trim().replace(/([+-]\d\d:\d\d|Z)$/, '.900$1'); writeFileSync(f, JSON.stringify(c, null, 2));
  const p = closeProblems(root).join('\n');
  assert.match(p, /iz: talimata bağlanmamış commit/); assert.match(p, /belge: kullanıcı belgesine/);
}));

test('seçimler: onaysız durdurur, ajan seçimi geçer, değer değişince onay düşer', () => withProject(({ root, run }) => {
  assert.equal(choices(root).find((c) => c.id === 'dal-stratejisi').durum, 'onaysiz');
  assert.equal(run('adim', 'onayla', 'dal-stratejisi').rc, 2, '--by zorunlu');
  assert.equal(run('adim', 'onayla', 'dal-stratejisi', '--by', 'agent').rc, 0);
  assert.equal(choices(root).find((c) => c.id === 'dal-stratejisi').durum, 'ajan');
  const f = path.join(root, 'agent.config.json'); const c = JSON.parse(readFileSync(f, 'utf8'));
  c.branchStrategy = 'trunk'; writeFileSync(f, JSON.stringify(c, null, 2));
  assert.equal(choices(root).find((x) => x.id === 'dal-stratejisi').durum, 'degismis');
}));

test('yetenek: dış kaynak onaysız ve sürümsüz kaydolmaz; kayıtsız MCP ve yeni kanıt yakalanır', () => withProject(({ root }) => {
  const row = (id) => abilityRows(root).find((r) => r.id === `kurulum.${id}`);
  assert.equal(row('mcp').durum, 'onaysiz');
  assert.equal(decide(root, Object.keys(AREAS).join(','), { deger: 'yok', why: 'küçük deneme', by: 'agent' }), '');
  assert.ok(abilityRows(root).every((r) => r.durum === 'tamam'));
  const ext = { kaynak: 'topluluk', why: 'x', adres: 'https://example.com/x', lisans: 'MIT' };
  assert.match(addAbility(root, 'plugin', 'x', { ...ext, by: 'agent', surum: '1.0.0' }), /kullanıcı onayı/);
  assert.match(addAbility(root, 'plugin', 'x', { ...ext, by: 'user', surum: 'latest' }), /sabit sürüm/);
  assert.equal(addAbility(root, 'plugin', 'x', { ...ext, by: 'user', surum: '1.0.0' }), '');
  put(root, '.mcp.json', '{"mcpServers":{"db":{"command":"x"}}}');
  assert.match(row('mcp').not, /kayıtsız: db/);
  put(root, 'package.json', '{"dependencies":{"openai":"1.0.0"}}');
  assert.equal(row('eval').durum, 'degismis'); assert.match(row('eval').not, /LLM/);
  assert.equal(decide(root, 'ses', { deger: 'yok', why: 'x', by: 'agent' }).startsWith('bilinmeyen alan'), true);
  assert.equal(row('a2a').durum, 'tamam', 'yalnız ilgili alan açılır');
}));

test('yarım oturum: yeni sohbet kapatılmamış işi görür; devral notu ister', () => withProject(({ root, run }) => {
  noteOpening(root, { CLAUDE_CODE_SESSION_ID: 'eski' });
  put(root, 'x.txt', 'x\n');
  noteOpening(root, { CLAUDE_CODE_SESSION_ID: 'eski' });
  assert.equal(unfinishedProblem(root), '', 'aynı sohbet yarım sayılmaz');
  noteOpening(root, { CLAUDE_CODE_SESSION_ID: 'test-a' });
  assert.match(unfinishedProblem(root), /kapatılmamış/);
  assert.match(cp(run, 'docs: x', 'x.txt', '--trivial=x').out, /önceki oturum kapatılmamış/);
  assert.equal(run('adim', 'devral').rc, 2);
  assert.equal(run('adim', 'devral', '--note', 'x sürüyor').rc, 0);
  assert.equal(unfinishedProblem(root), '');
}));

test('yerel depo ayrımı ve belge açığı', () => {
  for (const u of ['http://localhost:3000/a/b.git', 'ssh://git@127.0.0.1:22/a', 'C:\\depo\\a.git', '/srv/a.git', 'git@gitea.lan:a/b.git']) assert.ok(isLocalRemote(u), u);
  for (const u of ['https://github.com/a/b.git', 'git@github.com:a/b.git', 'https://10.example.com/a', 'https://localhost.example.com/a']) assert.ok(!isLocalRemote(u), u);
  assert.equal(userDocGap(keel, ['src/a.js'], 'fix: a'), '');
  assert.match(userDocGap(keel, ['src/a.js', 'CHANGELOG.md'], 'feat: a'), /README/);
  assert.equal(userDocGap(keel, ['src/a.js', 'docs/working-guide.md'], 'feat: a'), '');
  assert.match(userDocGap(keel, ['src/a.js', 'README.md'], 'feat: a'), /README\.tr\.md/);
  assert.equal(userDocGap(keel, ['tests/a.test.js'], 'feat: a'), '');
});

test('paylaşım taraması: proje adı, e-posta, kullanıcı klasörü; genel örnekler geçer', () => {
  const t = (s) => scanText(s, ['gizli-proje', 'çınar']).map((x) => x.tur);
  assert.deepEqual(t('bak: Gizli-Proje ve CINAR'), ['proje adı', 'proje adı']);
  assert.deepEqual(t(['biri', 'firma.com'].join('@')), ['e-posta']);
  assert.deepEqual(t(['C:', 'Users', 'ayse', 'x'].join('\\')), ['kullanıcı klasörü']);
  assert.deepEqual(t('a@example.com C:\\Users\\<ad>\\x /home/user/x çınaraltı git@github.com'), []);
});

test('Keel’de README komutları gerçek; her adım kendi düzeyini söyler', () => {
  const src = readFileSync(path.join(keel, 'scripts/keel.mjs'), 'utf8');
  for (const f of ['README.md', 'README.tr.md', 'docs/working-guide.md']) {
    for (const m of readFileSync(path.join(keel, f), 'utf8').matchAll(/keel\.mjs ([a-z][\w-]*)/g)) assert.match(src, new RegExp(`['\\s]${m[1]}'?: |^  ${m[1]} `, 'm'), `${f}: ${m[1]}`);
  }
  assert.ok(steps(keel).every((s) => ['kapi', 'uyari', 'beyan', 'kapali'].includes(s.seviye)));
});

test('paylaşım kapısı: keel ve public işaretli proje; keel dosyası taşıyan özel proje değil', () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-paylasim-'));
  const card = (c) => writeFileSync(path.join(tmp, 'agent.config.json'), JSON.stringify(c));
  try {
    // Full profilli proje keel kökünün işaret dosyalarını da taşır.
    for (const f of ['payload/payload.json', 'scripts/keel.mjs', '.agents/VERSION', 'BOOTSTRAP.md']) { mkdirSync(path.dirname(path.join(tmp, f)), { recursive: true }); writeFileSync(path.join(tmp, f), '{}'); }
    card({ kind: 'project' }); assert.equal(isShared(tmp), false);
    card({ kind: 'project', paylasim: 'public' }); assert.equal(isShared(tmp), true);
    card({ kind: 'keel' }); assert.equal(isShared(tmp), true);
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});

test('thin profil: step check tanır; onay keel.json manifestine yazılır, agent.config.json oluşmaz (ADR 0053)', () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-thin-step-'));
  const prev = process.env.KEEL_STATE_DIR;
  process.env.KEEL_STATE_DIR = path.join(tmp, 'state');
  try {
    const root = path.join(tmp, 'p');
    mkdirSync(root, { recursive: true });
    writeFileSync(path.join(root, 'keel.json'), JSON.stringify({
      schema: 1, kind: 'project', profile: 'thin', name: 'Thin', slug: 'thin', keelVersion: '0.59.0', vcs: 'git', stack: 'generic',
      sdlc: { enforce: true, since: '2026-12-28T00:00:00.000Z', isBirimi: '2026-12-28T00:00:00.000Z', ders: '2026-12-28T00:00:00.000Z' },
    }, null, 2));
    const prof = choices(root, { keelRoot: keel }).find((c) => c.id === 'profil');
    assert.ok(prof, 'profil satırı olmalı');
    assert.notEqual(prof.durum, 'gecersiz', `thin profil geçersiz sayılmamalı: ${prof.not}`);
    const r = confirmChoice(root, 'profil', 'user');
    assert.deepEqual(r.ids, ['profil'], JSON.stringify(r));
    const after = JSON.parse(readFileSync(path.join(root, 'keel.json'), 'utf8'));
    assert.equal(after.secimler?.profil?.deger, 'thin');
    assert.equal(choices(root, { keelRoot: keel }).find((c) => c.id === 'profil').durum, 'tamam');
    assert.ok(!existsSync(path.join(root, 'agent.config.json')), 'thin projeye agent.config.json yazılmamalı');
  } finally {
    if (prev === undefined) delete process.env.KEEL_STATE_DIR; else process.env.KEEL_STATE_DIR = prev;
    rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
});

test('step run: kabuk işleci taşıyan parça tırnaklanır, boru sayılmaz', () => {
  assert.equal(shellArg('linux|risk', true), '"linux|risk"');
  assert.equal(shellArg('linux|risk', false), "'linux|risk'");
  assert.equal(shellArg('$HOME', false), "'$HOME'");
  assert.equal(shellArg("a'b", false), "'a'\\''b'");
  assert.equal(shellArg('tests/a.test.mjs', false), 'tests/a.test.mjs');
  assert.equal(shellArg('C:\\x\\y.mjs', true), 'C:\\x\\y.mjs');
});
