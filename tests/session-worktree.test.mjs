// session-worktree.test.mjs — paralel oturum için worktree + kısa ömürlü dal (ADR 0025, scripts/lib/worktree.mjs).
// Gerçek lite proje (init --git) üzerinde: ikinci oturum kendi ağacında ve dalında açılır, kayıt tek yerde,
// checkpoint kendi ağacında, end --merge iş dalına --no-ff birleştirip temizler, çakışmada durur.
import './isolate.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { copyOf } from './template.mjs';
import { fileURLToPath } from 'node:url';
import { branchSlug, coordRoot, samePath } from '../scripts/lib/worktree.mjs';
import { assertNoActiveSessions } from '../scripts/lib/sprint.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const keelCli = path.join(keel, 'scripts/keel.mjs');
const node = (cli, args, cwd) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', cwd });
const git = (cwd, args) => spawnSync('git', args, { cwd, encoding: 'utf8' });
const out = (r) => r.stdout + r.stderr;
const last = (r) => r.stdout.trim().split(/\r?\n/).at(-1);

function withProject(strategy, fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-wt-'));
  const root = path.join(tmp, 'p');
  try {
    copyOf(strategy, root, (root) => {
      const r = node(keelCli, ['init', 'Paralel Proje', '--path', root, '--git', '--branch-strategy', strategy, '--no-sdlc', '--non-interactive'], keel);
      assert.equal(r.status, 0, out(r));
      git(root, ['config', 'user.name', 'test']);
      git(root, ['config', 'user.email', 'test@example.invalid']);
      git(root, ['config', 'advice.ignoredHook', 'false']);
    });
    const keelIc = (dir) => (args) => node(path.join(dir, '.agents/bin/keel.mjs'), args, dir);
    return fn(root, keelIc);
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
const worktrees = (root) => git(root, ['worktree', 'list', '--porcelain']).stdout.split(/\r?\n/).filter((l) => l.startsWith('worktree ')).length;
const state = (root) => JSON.parse(readFileSync(path.join(root, '.agents/sessions.json'), 'utf8')).sessions;

process.env.KEEL_DELEGATED ??= '1'; // testler motor kökünü doğrudan çalıştırır (eski kit.mjs shim'i)
test('dal adı parçası: Türkçe harf ve boşluk güvenli', () => {
  assert.equal(branchSlug('İkinci Ajan'), 'ikinci-ajan');
  assert.equal(branchSlug('Çağrı Şükrü ÖZ'), 'cagri-sukru-oz');
  assert.equal(branchSlug('***'), 'ajan');
});

test('ikinci oturum kendi ağacında ve dalında; kayıt tek yerde; checkpoint kendi ağacında; end --merge birleştirir ve temizler', () => withProject('develop-master', (root, keelIc) => {
  const run = keelIc(root);
  const a = run(['session', 'start', '--agent', 'ana', '--scope', 'docs/notes']);
  assert.equal(a.status, 0, out(a));
  assert.doesNotMatch(a.stdout, /calisma agaci/, 'tek oturum ana ağaçta kalır');
  const idA = last(a);

  const b = run(['session', 'start', '--agent', 'yan', '--scope', 'src']);
  assert.equal(b.status, 0, out(b));
  const idB = last(b);
  const rec = state(root).find((s) => s.id === idB);
  assert.equal(rec.isolated, true);
  assert.equal(rec.base, 'develop');
  assert.match(rec.branch, /^feature\/yan-[0-9a-f]{8}$/);
  assert.ok(existsSync(rec.worktree), 'ağaç açıldı');
  assert.equal(worktrees(root), 2);
  assert.equal(git(root, ['status', '--porcelain']).stdout.trim(), '', 'ağaç ana ağacın git status\'unda görünmez');

  // Ağaçtan da aynı kayıt görülür.
  assert.ok(samePath(coordRoot(rec.worktree), root));
  const list = keelIc(rec.worktree)(['session', 'list']);
  assert.match(list.stdout, new RegExp(idA)); assert.match(list.stdout, new RegExp(idB));

  // Oturum kendi ağacında commit atar; başka ağaçtan reddedilir; INDEX.md dalda yazılmaz.
  mkdirSync(path.join(rec.worktree, 'src'), { recursive: true });
  writeFileSync(path.join(rec.worktree, 'src/a.js'), 'export const a = 1;\n');
  const wrong = run(['checkpoint', '--session-id', idB, '--files', 'src/a.js', '--no-docs', 'test', '--message', 'feat: a']);
  assert.notEqual(wrong.status, 0); assert.match(out(wrong), /kendi çalışma ağacında/);
  const cp = keelIc(rec.worktree)(['checkpoint', '--session-id', idB, '--files', 'src/a.js', '--no-docs', 'test', '--message', 'feat: a']);
  assert.equal(cp.status, 0, out(cp));
  assert.equal(git(rec.worktree, ['branch', '--show-current']).stdout.trim(), rec.branch);
  assert.ok(!existsSync(path.join(root, 'src/a.js')), 'ana ağaç değişmedi');

  // Ana ağaçtaki oturum da kendi işini kaydeder (ayrık kapsam).
  mkdirSync(path.join(root, 'docs/notes'), { recursive: true });
  writeFileSync(path.join(root, 'docs/notes/n.md'), '# Not\n');
  assert.equal(run(['checkpoint', '--session-id', idA, '--files', 'docs/notes/n.md', '--message', 'docs: note']).status, 0);

  // Sprint kapanışı ve dal normalizasyonu aktif oturumda durur.
  assert.throws(() => assertNoActiveSessions(root, 'sprint kapanışı'), /aktif oturumları kapatın/);

  const noEvidence = run(['session', 'end', '--id', idB, '--merge']);
  assert.equal(noEvidence.status, 2);
  assert.match(out(noEvidence), /--verification/);
  assert.equal(state(root).find((s) => s.id === idB).status, 'active', 'kanıtsız kapanış reddedildi, oturum açık');

  const end = run(['session', 'end', '--id', idB, '--merge', '--summary', 'a eklendi', '--verification', 'verify 0']);
  assert.equal(end.status, 0, out(end));
  assert.match(end.stdout, /birlesti: feature\/yan-/);
  assert.equal(git(root, ['branch', '--show-current']).stdout.trim(), 'develop');
  assert.ok(existsSync(path.join(root, 'src/a.js')), 'iş develop\'a geldi');
  assert.equal(git(root, ['rev-list', '--parents', '-n', '1', 'HEAD']).stdout.trim().split(' ').length, 3, '--no-ff birleştirme commit\'i');
  assert.equal(worktrees(root), 1, 'ağaç silindi');
  assert.equal(git(root, ['branch', '--list', rec.branch]).stdout.trim(), '', 'dal silindi');
  const closed = state(root).find((s) => s.id === idB);
  assert.equal(closed.status, 'closed');
  assert.equal(closed.merge.into, 'develop');

  // Ana ağaçtaki son oturum kapanınca INDEX.md tazelenir.
  const endA = run(['session', 'end', '--id', idA, '--summary', 'not', '--verification', 'verify 0']);
  assert.equal(endA.status, 0, out(endA));
  assert.equal(run(['index', '--check']).status, 0, 'INDEX güncel');
  assert.equal(git(root, ['status', '--porcelain']).stdout.trim(), '');
  assert.doesNotThrow(() => assertNoActiveSessions(root, 'sprint kapanışı'));
}));

test('çakışmada durur, oturum açık kalır; çözülünce birleşir', () => withProject('develop-master', (root, keelIc) => {
  const run = keelIc(root);
  mkdirSync(path.join(root, 'src'), { recursive: true });
  writeFileSync(path.join(root, 'src/a.js'), 'export const a = 0;\n');
  assert.equal(run(['checkpoint', '--files', 'src/a.js', '--no-docs', 'test', '--message', 'feat: a0']).status, 0);
  const b = run(['session', 'start', '--agent', 'yan', '--scope', 'src', '--isolate']);
  assert.equal(b.status, 0, out(b));
  const idB = last(b);
  const wt = state(root).find((s) => s.id === idB).worktree;
  writeFileSync(path.join(wt, 'src/a.js'), 'export const a = 2;\n');
  assert.equal(keelIc(wt)(['checkpoint', '--session-id', idB, '--files', 'src/a.js', '--no-docs', 'test', '--message', 'fix: a2']).status, 0);
  writeFileSync(path.join(root, 'src/a.js'), 'export const a = 3;\n');
  assert.equal(run(['checkpoint', '--files', 'src/a.js', '--no-docs', 'test', '--message', 'fix: a3']).status, 0, 'ana ağaçta oturum yok: oturumsuz commit serbest');

  writeFileSync(path.join(wt, 'src/b.js'), 'x\n');
  const dirty = run(['session', 'end', '--id', idB, '--merge', '--verification', 'verify 0']);
  assert.equal(dirty.status, 2); assert.match(dirty.stdout, /kaydedilmemis/);
  rmSync(path.join(wt, 'src/b.js'));

  const clash = run(['session', 'end', '--id', idB, '--merge', '--verification', 'verify 0']);
  assert.equal(clash.status, 2, out(clash));
  assert.match(clash.stdout, /src\/a\.js/);
  assert.equal(git(wt, ['status', '--porcelain']).stdout.trim(), '', 'yarım birleştirme geri alındı');
  assert.equal(state(root).find((s) => s.id === idB).status, 'active');

  git(wt, ['merge', '-q', 'develop']);
  writeFileSync(path.join(wt, 'src/a.js'), 'export const a = 4;\n');
  git(wt, ['add', 'src/a.js']);
  git(wt, ['commit', '-q', '--no-verify', '-m', 'merge develop']);
  const ok = run(['session', 'end', '--id', idB, '--merge', '--skip-gates', '--verification', 'verify 0']);
  assert.equal(ok.status, 0, out(ok));
  assert.equal(readFileSync(path.join(root, 'src/a.js'), 'utf8').replace(/\r\n/g, '\n'), 'export const a = 4;\n', 'çözülen hâl iş dalında (Windows autocrlf CRLF yazabilir)');
}));

test('trunk: dal master\'dan açılır; --no-isolate ana ağaçta tutar; devralan aynı ağaçta sürer', () => withProject('trunk', (root, keelIc) => {
  const run = keelIc(root);
  assert.equal(run(['session', 'start', '--agent', 'a', '--scope', 'docs']).status, 0);
  const plain = run(['session', 'start', '--agent', 'b', '--scope', 'src', '--no-isolate']);
  assert.equal(plain.status, 0, out(plain));
  assert.equal(state(root).find((s) => s.id === last(plain)).isolated, undefined);
  const c = run(['session', 'start', '--agent', 'c', '--scope', 'tests']);
  const idC = last(c);
  const rec = state(root).find((s) => s.id === idC);
  assert.equal(rec.base, 'master');

  const end = run(['session', 'end', '--id', idC, '--summary', 'yarım', '--next', 'devam', '--to-agent', 'd', '--verification', 'verify 0']);
  assert.equal(end.status, 0, out(end));
  assert.ok(existsSync(rec.worktree), 'merge olmadan ağaç durur');
  const d = run(['session', 'start', '--agent', 'd', '--from-handoff', idC]);
  assert.equal(d.status, 0, out(d));
  const recD = state(root).find((s) => s.id === last(d));
  assert.ok(samePath(recD.worktree, rec.worktree)); assert.equal(recD.branch, rec.branch);
  const done = run(['session', 'end', '--id', last(d), '--merge', '--skip-gates', '--verification', 'verify 0']);
  assert.equal(done.status, 0, out(done));
  assert.match(done.stdout, /yeni is yoktu/);
  assert.equal(worktrees(root), 1);
}));

test('izole oturum INDEX girdisi commit\'lerken INDEX.md dalda tazelenmez; merge sonrası ana ağaçta tazelenir', () => withProject('develop-master', (root, keelIc) => {
  const run = keelIc(root);
  const a = run(['session', 'start', '--agent', 'ana', '--scope', 'src']);
  assert.equal(a.status, 0, out(a));
  const idA = last(a);
  const b = run(['session', 'start', '--agent', 'yan', '--scope', '.agents/VERSION']);
  assert.equal(b.status, 0, out(b));
  const idB = last(b);
  const wt = state(root).find((s) => s.id === idB).worktree;
  assert.ok(wt, 'ikinci oturum izole ağaçta');

  const vf = path.join(wt, '.agents/VERSION');
  writeFileSync(vf, readFileSync(vf, 'utf8').trim() + '-dev\n');
  const cp = keelIc(wt)(['checkpoint', '--session-id', idB, '--files', '.agents/VERSION', '--message', 'chore(release): prepare']);
  assert.equal(cp.status, 0, out(cp));
  assert.doesNotMatch(cp.stdout, /INDEX\.md tazelendi/, 'izole dalda INDEX.md yazılmaz');
  assert.doesNotMatch(git(wt, ['show', '--name-only', '--format=', 'HEAD']).stdout, /INDEX\.md/);
  assert.equal(keelIc(wt)(['index', '--check']).status !== 0, true, 'VERSION değişti, INDEX bilerek bayat');

  const end = run(['session', 'end', '--id', idB, '--merge', '--skip-gates', '--verification', 'verify 0']);
  assert.equal(end.status, 0, out(end));
  assert.match(readFileSync(path.join(root, '.agents/VERSION'), 'utf8'), /-dev/, 'sürüm dosyası iş dalına geldi');
  // Ana ağaçta hâlâ açık oturum varken INDEX tazelenmez; son oturum kapanınca tazelenir.
  assert.equal(run(['session', 'end', '--id', idA, '--summary', 'ana iş', '--verification', 'verify 0']).status, 0);
  assert.equal(run(['index', '--check']).status, 0, 'son oturum kapanınca INDEX tazelendi');
  assert.equal(git(root, ['status', '--porcelain']).stdout.trim(), '');
}));
