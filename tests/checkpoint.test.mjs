// checkpoint.test.mjs — kapılar, seçili commit, kapsam denetimi, kritik yüzey duraklaması ve devir eşitleme
// (scripts/lib/checkpoint.mjs). Lite proje init.mjs ile kurulur ve projenin kendi keel.mjs'i çağrılır.
import './isolate.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { copyOf } from './template.mjs';
import { fileURLToPath } from 'node:url';
import { initProject } from '../scripts/lib/init.mjs';
import { criticalHits } from '../scripts/lib/checkpoint.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const git = (cwd, ...args) => spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8' });

function withProject(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-checkpoint-'));
  const root = path.join(tmp, 'p');
  try {
    copyOf('p', root, (root) => {
      initProject(keel, { name: 'Checkpoint Deneme', target: root, stack: 'generic', sdlc: false, log: () => {} }); // SDLC kapıları: tests/sdlc.test.mjs
      git(root, 'init', '-q');
      git(root, 'config', 'user.name', 't');
      git(root, 'config', 'user.email', 't@local');
      git(root, 'config', 'core.autocrlf', 'false');
      git(root, 'add', '-A');
      git(root, 'commit', '-q', '-m', 'init');
    });
    const run = (...args) => spawnSync(process.execPath, [path.join(root, '.agents/bin/keel.mjs'), 'checkpoint', ...args], { cwd: root, encoding: 'utf8' });
    const session = (...args) => spawnSync(process.execPath, [path.join(root, '.agents/bin/keel.mjs'), 'session', ...args, `--path=${root}`], { encoding: 'utf8' });
    return fn({ root, run, session });
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

const count = (root) => Number(git(root, 'rev-list', '--count', 'HEAD').stdout.trim());

test('seçici commit: verify kapısı yalnız seçilen dosyaları ölçer (Q-012)', () => withProject(({ root, run }) => {
  mkdirSync(path.join(root, 'src'));
  writeFileSync(path.join(root, 'src/app.js'), 'console.log(1);\n');
  writeFileSync(path.join(root, 'bozuk.ps1'), 'Write-Host "ğüş"\n'); // BOM\'suz non-ASCII → encoding FAIL
  const ok = run('--message=Add app', '--files=src/app.js', '--no-docs=deneme');
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  assert.match(ok.stdout, /CHECKPOINT: TAMAM/);
  const blocked = run('--message=Add ps1', '--files=bozuk.ps1', '--no-docs=deneme');
  assert.equal(blocked.status, 1, 'seçilen dosyadaki FAIL commit\'i durdurur');
  assert.match(blocked.stdout, /verify seçilen dosyalarda/);
}));

test('kullanım hataları: mesaj yok 2, dosya seçimi yok, virgüllü tek argüman', () => withProject(({ root, run }) => {
  assert.equal(run('--files=a').status, 2);
  assert.notEqual(run('--message=x').status, 0);
  writeFileSync(path.join(root, 'a.txt'), 'a\n');
  const comma = run('--message=x', '--files-json=["a.txt,b.txt"]', '--skip-gates');
  assert.equal(comma.status, 1);
  assert.match(comma.stderr, /tek argüman/);
  assert.equal(count(root), 1);
}));

test('dry-run commit atmaz; seçilen dosya kapılardan geçip commit edilir', () => withProject(({ root, run }) => {
  mkdirSync(path.join(root, 'src'));
  writeFileSync(path.join(root, 'src/app.js'), 'console.log(1);\n');
  writeFileSync(path.join(root, 'notlar.txt'), 'seçilmedi\n');
  const gate = run('--message=Add app', '--files=src/app.js', '--dry-run');
  assert.equal(gate.status, 1, 'kod var doküman yok: doküman kapısı');
  assert.match(gate.stdout, /\[doküman\] kod değişti \(src\/app\.js\) ama doküman seçilmedi/);
  const dry = run('--message=Add app', '--files=src/app.js', '--dry-run', '--no-docs=deneme betiği');
  assert.equal(dry.status, 0, dry.stdout + dry.stderr);
  assert.match(dry.stdout, /DRY-RUN/);
  assert.equal(count(root), 1);

  const ok = run('--message=Add app — ğüş', '--files=src/app.js', '--no-docs=deneme betiği');
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  assert.match(ok.stdout, /CHECKPOINT: TAMAM/);
  assert.equal(count(root), 2);
  assert.equal(git(root, 'log', '-1', '--format=%s').stdout.trim(), 'Add app — ğüş');
  assert.match(git(root, 'log', '-1', '--format=%b').stdout, /Docs: not updated \(deneme betiği\)/);
  assert.deepEqual(git(root, 'show', '--name-only', '--format=', 'HEAD').stdout.trim().split('\n'), ['src/app.js']);
  assert.match(git(root, 'status', '--porcelain').stdout, /notlar\.txt/, 'seçilmeyen dosya dokunulmadan kalır');
}));

test('commit trailerları: Session/Agent yazılır, oturum commiti kendi kimliğini taşır (Q-007)', () => withProject(({ root, run, session }) => {
  writeFileSync(path.join(root, 'a.txt'), 'a\n');
  // AI_AGENT'ı açık ver: CI'da ortam değişkeni yok, detectAgent '' döner ve Agent trailer'ı yazılmaz (ortama bağlı test kırılırdı).
  const plain = spawnSync(process.execPath, [path.join(root, '.agents/bin/keel.mjs'), 'checkpoint', '--message=Add a', '--files=a.txt', '--skip-gates'], { cwd: root, encoding: 'utf8', env: { ...process.env, AI_AGENT: 'ci-test' } });
  assert.equal(plain.status, 0, plain.stdout + plain.stderr);
  const body = git(root, 'log', '-1', '--format=%b').stdout;
  assert.match(body, /^Session: none$/m);
  assert.match(body, /^Agent: ci-test$/m);

  mkdirSync(path.join(root, 'src'));
  const id = session('start', '--agent=devin-test', '--scope=src').stdout.trim().split(/\r?\n/).at(-1);
  writeFileSync(path.join(root, 'src/b.js'), '1\n');
  const s = run('--message=Add b', '--files=src/b.js', `--session-id=${id}`, '--skip-gates');
  assert.equal(s.status, 0, s.stdout + s.stderr);
  const sbody = git(root, 'log', '-1', '--format=%b').stdout;
  assert.match(sbody, new RegExp(`^Session: ${id}$`, 'm'));
  assert.match(sbody, /^Agent: devin-test$/m);
}));

test('kapı kırmızıysa commit atılmaz (verify FAIL)', () => withProject(({ root, run }) => {
  rmSync(path.join(root, '.agents/claims.md'));
  writeFileSync(path.join(root, 'yeni-belge.md'), '# Yeni\n');
  // Q-012: seçici commit'te verify yalnız seçilen dosyaları ölçer; kusur seçime girince durur.
  const unrelated = run('--message=Add doc', '--files=yeni-belge.md', '--no-docs=deneme');
  assert.equal(unrelated.status, 0, unrelated.stdout + unrelated.stderr);
  const r = run('--message=Drop claims', '--files=.agents/claims.md', '--no-docs=deneme');
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /CHECKPOINT: FAIL/);
  assert.equal(count(root), 2);
}));

test('aktif oturumda kapsam dışı ve ortak durum dosyaları reddedilir', () => withProject(({ root, run, session }) => {
  const id = session('start', '--agent=a', '--scope=src').stdout.trim().split(/\r?\n/).at(-1);
  mkdirSync(path.join(root, 'src'));
  writeFileSync(path.join(root, 'src/a.js'), '1\n');
  writeFileSync(path.join(root, 'disari.txt'), '1\n');
  const noId = run('--message=x', '--files=src/a.js', '--skip-gates');
  assert.match(noId.stderr, /Aktif oturum var/);
  const out = run('--message=x', '--files=disari.txt', `--session-id=${id}`, '--skip-gates');
  assert.match(out.stderr, /kapsamı dışında/);
  assert.notEqual(run('--message=x', '--all', `--session-id=${id}`).status, 0);
  const ok = run('--message=Add a', '--files=src/a.js', `--session-id=${id}`, '--skip-gates');
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  assert.equal(count(root), 2);
}));

test('kritik yüzey onaysız 2 ile durur; açık onayla geçer', () => withProject(({ root, run }) => {
  writeFileSync(path.join(root, 'Dockerfile'), 'FROM scratch\n');
  const stop = run('--message=Add image', '--files=Dockerfile', '--skip-gates');
  assert.equal(stop.status, 0, 'kapılar atlanınca kritik denetim de atlanır');
  git(root, 'reset', '-q', '--soft', 'HEAD~1');
  const r = run('--message=Add image', '--files=Dockerfile', '--no-docs=boş imaj');
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stdout, /\[INTERRUPT\]/);
  const ack = run('--message=Add image', '--files=Dockerfile', '--acknowledge-critical', '--no-docs=boş imaj');
  assert.equal(ack.status, 0, ack.stdout + ack.stderr);
  assert.deepEqual(criticalHits(root, ['./Dockerfile', 'src/a.js', 'backups/x']), ['Dockerfile', 'backups/x']);
}));

test('kritik yüzey kayıtlı kullanıcı onayıyla tekrar sorulmaz (Q-008)', () => withProject(({ root, run }) => {
  writeFileSync(path.join(root, 'Dockerfile'), 'FROM scratch\n');
  writeFileSync(path.join(root, 'docs/decisions.md'), [
    '# Karar günlüğü', '',
    '## 2026-12-22 — boş imaj kararı', '',
    '<!-- karar:K-001 class:kullanici -->',
    '- **Tarih:** 2026-12-22', '- **Sınıf:** kullanıcı onayı', '- **Ne:** boş imaj build', '',
    '## 2026-12-22 — boş imaj onayı', '',
    '<!-- onay:K-002 by:kullanıcı for:K-001 -->',
    '- **Tarih:** 2026-12-22', '- **Sınıf:** kullanıcı onayı', '- **Ne:** boş imaj build',
    '- **Kapsam:** Dockerfile', '- **Onaylayan:** kullanıcı', '',
  ].join('\n'));
  // INDEX.md docs/decisions.md'yi izler: dizini tazeleyip karar günlüğünü de commit'le.
  spawnSync(process.execPath, [path.join(root, '.agents/bin/keel.mjs'), 'index'], { cwd: root, encoding: 'utf8' });
  git(root, 'add', 'INDEX.md', 'docs/decisions.md'); // Dockerfile değişik kalmalı (seçilecek dosya)
  git(root, 'commit', '-q', '-m', 'docs: add karar günlüğü');
  const ok = run('--message=Add image', '--files=Dockerfile', '--no-docs=boş imaj');
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  assert.match(ok.stdout, /\[onay\] kritik yüzey/);
}));

test('İngilizce başlıklı devirde de tarih ve son iş yenilenir', () => withProject(({ root, run }) => {
  writeFileSync(path.join(root, 'CONTEXT.md'), '# C\n');
  writeFileSync(path.join(root, 'docs/handoff.md'), '# H\n\n- **Date:** 2000-01-01\n- **Last work:** old\n\n<!-- @id:DONE -->\n- elle yazılan\n' + Array.from({ length: 12 }, (_, i) => `- 2000-02-${String(i + 1).padStart(2, '0')} — iş ${i + 1}\n`).join('') + '<!-- @end -->\n');
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'blocks');
  writeFileSync(path.join(root, 'yeni.txt'), 'x\n');
  const r = run('--message=Ship first slice', '--all', '--skip-gates');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const handoff = readFileSync(path.join(root, 'docs/handoff.md'), 'utf8');
  assert.match(handoff, /- \*\*Last work:\*\* Ship first slice/);
  assert.equal(handoff.match(/^- \d{4}-\d{2}-\d{2} — /gm).length, 8, 'yalnız son sekiz iş kalır');
  assert.match(handoff, /elle yazılan/); assert.match(handoff, /iş 12/); assert.ok(!handoff.includes('— iş 5\n'));
  assert.ok(!handoff.includes('2000-01-01'));
}));

test('--all devri eşitler, DONE satırı ekler; milestone arşiv devri yazar', () => withProject(({ root, run }) => {
  writeFileSync(path.join(root, 'CONTEXT.md'), '# C\r\n\r\n<!-- @id:NOW -->\r\nşimdi\r\n<!-- @end -->\r\n<!-- @id:NEXT -->\r\nyeni adım\r\n<!-- @end -->\r\n');
  writeFileSync(path.join(root, 'docs/handoff.md'), '# H\r\n\r\n- **Tarih:** 2000-01-01\r\n- **Son iş:** eski\r\n\r\n<!-- @id:DONE -->\r\n<!-- @end -->\r\n<!-- @id:NEXT -->\r\neski adım\r\n<!-- @end -->\r\n');
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'blocks');
  writeFileSync(path.join(root, 'yeni.txt'), 'x\n');
  const r = run('--message=Ship first slice', '--all', '--milestone=İlk Dilim', '--skip-gates');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const handoff = readFileSync(path.join(root, 'docs/handoff.md'), 'utf8');
  assert.match(handoff, /- \*\*Son iş:\*\* \[milestone İlk Dilim\] Ship first slice/);
  assert.match(handoff, /— \[milestone İlk Dilim\] Ship first slice\r\n/);
  assert.match(handoff, /<!-- @id:NEXT -->\r\nyeni adım\r\n<!-- @end -->/, 'NEXT CONTEXT ile eşit');
  assert.ok(!handoff.includes('2000-01-01'));
  const archived = readdirSync(path.join(root, 'docs/handoffs'));
  assert.equal(archived.length, 1);
  assert.match(archived[0], /^\d{4}-\d{2}-\d{2}-ilk-dilim-\d{9}-[0-9a-f]{8}\.md$/);
  const committed = git(root, 'show', '--name-only', '--format=', 'HEAD').stdout;
  assert.match(committed, /docs\/handoff\.md/);
  assert.match(committed, /yeni\.txt/);
  assert.equal(git(root, 'status', '--porcelain').stdout.trim(), '');
}));

test('milestone notu INDEX.md dosyasını bayat bırakmaz; dry-run yalnız söyler (Q-017)', () => withProject(({ root, run }) => {
  const index = (...a) => spawnSync(process.execPath, [path.join(root, '.agents/bin/keel.mjs'), 'index', ...a], { cwd: root, encoding: 'utf8' });
  assert.equal(index().status, 0);
  git(root, 'add', '-A'); git(root, 'commit', '-q', '-m', 'index');
  writeFileSync(path.join(root, 'yeni.txt'), 'x\n');
  const dry = run('--message=Ship', '--all', '--milestone=Dilim', '--dry-run');
  assert.match(dry.stdout, /milestone notu yazar ve INDEX\.md dosyasını tazeler/, dry.stdout + dry.stderr);
  assert.equal(git(root, 'status', '--porcelain').stdout.trim(), '?? yeni.txt');
  const r = run('--message=Ship', '--all', '--milestone=Dilim');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(index('--check').status, 0, 'commit sonrası dizin güncel');
  assert.equal(git(root, 'status', '--porcelain').stdout.trim(), '');
}));

test('sürüm dosyası commit\'i INDEX.md\'yi tazeler ve commit\'e katar (release-prepare vakası)', () => withProject(({ root, run, session }) => {
  const index = (...a) => spawnSync(process.execPath, [path.join(root, '.agents/bin/keel.mjs'), 'index', ...a], { cwd: root, encoding: 'utf8' });
  assert.equal(index('--check').status, 0);
  const vf = path.join(root, '.agents/VERSION');
  writeFileSync(vf, readFileSync(vf, 'utf8').trim() + '-dev\n');
  // Oturum kapsamında da aynı davranış: INDEX.md commit'e katılır, bayat kalmaz.
  const id = session('start', '--agent=a', '--scope=.agents/VERSION,INDEX.md').stdout.trim().split(/\r?\n/).at(-1);
  const r = run('--message=chore(release): prepare v9.9.9', '--files=.agents/VERSION', `--session-id=${id}`);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /INDEX\.md tazelendi/);
  assert.match(git(root, 'show', '--name-only', '--format=', 'HEAD').stdout, /INDEX\.md/);
  assert.equal(index('--check').status, 0, 'commit sonrası dizin güncel');
  assert.equal(git(root, 'status', '--porcelain').stdout.trim(), '');
}));

test('doküman kapısı: feat/fix CHANGELOG ister, seçilen dokümanda kırık yol durdurur, test kodu kod sayılmaz', () => withProject(({ root, run }) => {
  mkdirSync(path.join(root, 'src'));
  writeFileSync(path.join(root, 'src/app.go'), 'package main\n');
  writeFileSync(path.join(root, 'README.md'), '# P\n\n## Getting Started\n\nUygulama `src/app.go` içinde.\n\n## Documentation\n\n- docs/\n');
  const noLog = run('--message=feat: add app', '--files=src/app.go,README.md', '--dry-run');
  assert.equal(noLog.status, 1, noLog.stdout);
  assert.match(noLog.stdout, /CHANGELOG\.md \[Unreleased\] satırı eklenmedi/);
  writeFileSync(path.join(root, 'CHANGELOG.md'), '# CHANGELOG\n\n## [Unreleased]\n\n- Uygulama eklendi.\n');
  const ok = run('--message=feat: add app', '--files=src/app.go,README.md,CHANGELOG.md', '--dry-run');
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);

  writeFileSync(path.join(root, 'docs/kurulum.md'), '# Kurulum\n\nBetik: `scripts/yok.sh`\n');
  spawnSync(process.execPath, [path.join(root, '.agents/bin/keel.mjs'), 'index'], { cwd: root });
  const broken = run('--message=docs: add setup', '--files=docs/kurulum.md,INDEX.md', '--dry-run');
  assert.equal(broken.status, 1);
  assert.match(broken.stdout, /kırık yol: docs\/kurulum\.md -> scripts\/yok\.sh/);

  mkdirSync(path.join(root, 'tests'));
  writeFileSync(path.join(root, 'tests/app.test.js'), '1\n');
  const t = run('--message=test: cover app', '--files=tests/app.test.js', '--dry-run');
  assert.equal(t.status, 0, t.stdout + t.stderr);
}));

test('lite: CONTEXT seçilince handoff "Sonraki adım" ve "Son iş" eşitlenir', () => withProject(({ root, run }) => {
  const ctx = path.join(root, 'CONTEXT.md');
  writeFileSync(ctx, readFileSync(ctx, 'utf8').replace(/- \*\*Sıradaki adım:\*\*.*/, '- **Sıradaki adım:** Giriş ekranını yaz.'));
  const r = run('--message=docs: plan login', '--files=CONTEXT.md');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const handoff = readFileSync(path.join(root, 'docs/handoff.md'), 'utf8');
  assert.match(handoff, /- \*\*Sonraki adım:\*\* Giriş ekranını yaz\./);
  assert.match(handoff, /- \*\*Son iş:\*\* docs: plan login/);
  assert.match(git(root, 'show', '--name-only', '--format=', 'HEAD').stdout, /docs\/handoff\.md/);
}));

test('çok sayıda izlenmeyen dosya (git çıktısı > 1 MB) checkpoint seçimini bozmaz', () => withProject(({ root, run }) => {
  const dir = path.join(root, 'build', 'x'.repeat(100));
  mkdirSync(dir, { recursive: true });
  for (let i = 0; i < 10000; i++) writeFileSync(path.join(dir, `f${i}`), '');
  writeFileSync(path.join(root, 'a.txt'), 'a\n');
  const r = run('--message=x', '--files=a.txt', '--skip-gates');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(count(root), 2);
}));

test('oturumlu commit: ağaçta tekse CHANGELOG kapsam istemeden girer ve feat/fix için zorunludur; paralelde girmez (Q-121)', () => withProject(({ root, run, session }) => {
  const id = session('start', '--agent=a', '--scope=src').stdout.trim().split(/\r?\n/).at(-1);
  mkdirSync(path.join(root, 'src'));
  const put = (n) => { writeFileSync(path.join(root, `src/${n}.js`), `${n}\n`); writeFileSync(path.join(root, 'CHANGELOG.md'), `# Changelog\n\n## [Unreleased]\n\n- ${n}\n`); };
  put('a');
  const missing = run('--message=fix: a', '--files=src/a.js', `--session-id=${id}`, '--skip-gates', '--dry-run');
  const ok = run('--message=fix: a', '--files=src/a.js,CHANGELOG.md', `--session-id=${id}`);
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  assert.match(git(root, 'show', '--name-only', '--format=%b', 'HEAD').stdout, new RegExp(`Session: ${id}[\\s\\S]*CHANGELOG\\.md`));
  assert.equal(missing.status, 0, 'SDLC kapalı projede --skip-gates belge kapısını koşmaz');
  put('b');
  const noLine = run('--message=fix: b', '--files=src/b.js', `--session-id=${id}`);
  assert.equal(noLine.status, 1); assert.match(noLine.stdout, /doküman/);
  writeFileSync(path.join(root, 'CONTEXT.md'), readFileSync(path.join(root, 'CONTEXT.md'), 'utf8') + '\n');
  assert.match(run('--message=docs: c', '--files=CONTEXT.md', `--session-id=${id}`, '--skip-gates').stderr, /CONTEXT\.md/);
  assert.equal(session('start', '--agent=b', '--scope=docs', '--no-isolate').status, 0);
  assert.match(run('--message=fix: b', '--files=src/b.js,CHANGELOG.md', `--session-id=${id}`, '--skip-gates').stderr, /CHANGELOG\.md/);
}));
