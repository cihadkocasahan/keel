// docs.test.mjs — doküman denetimi (scripts/lib/doc-check.mjs) ve MkDocs iskeleti (scripts/lib/docs-site.mjs).
import './isolate.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initProject } from '../scripts/lib/init.mjs';
import { brokenRefs, contextStale, docCheck, docFiles } from '../scripts/lib/doc-check.mjs';
import { docsInit } from '../scripts/lib/docs-site.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = (root, ...args) => spawnSync(process.execPath, [path.join(root, '.agents/bin/keel.mjs'), ...args], { encoding: 'utf8' });
const capture = () => { const out = []; const log = (l) => out.push(String(l)); log.text = () => out.join('\n'); return log; };

function withProject(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-docs-'));
  const root = path.join(tmp, 'p');
  try {
    initProject(keel, { name: 'Doküman Deneme', target: root, stack: 'generic', log: () => {} });
    return fn(root);
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

test('doc-check: yeni lite proje temiz; kırık yol uyarı, --strict 1', () => withProject((root) => {
  const ok = cli(root, 'doc-check', '--strict');
  assert.equal(ok.status, 0, ok.stdout);
  assert.match(ok.stdout, /\[OK\] Somut dokuman dosya referanslari dogrulandi \(\d+ kontrol\)\./);

  appendFileSync(path.join(root, 'README.md'), '\n- `scripts/yok.ps1`, `docs/<ad>.md` ve kod bloğu:\n```\n`scripts/blokta.ps1`\n```\n');
  const log = capture();
  assert.equal(docCheck(root, {}, log), 0, 'strict değilse 0');
  assert.match(log.text(), /\[HAYALI\/KIRIK REF\] README\.md -> scripts\/yok\.ps1 \(diskte yok\)/);
  assert.ok(!log.text().includes('blokta'), 'kod bloğu atlanır');
  assert.ok(!log.text().includes('<ad>'), 'yer tutucu atlanır');
  const strict = cli(root, 'doc-check', '--strict');
  assert.equal(strict.status, 1);
  assert.match(strict.stdout, /doc-check: BASARISIZ \(uyari=1, hata=0\)/);
}));

test('doc-check: kod değişip doküman değişmeyince DRIFT', () => withProject((root) => {
  const git = (...a) => spawnSync('git', ['-C', root, ...a], { encoding: 'utf8' });
  git('init', '-q');
  git('add', '-A');
  git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'ilk');
  mkdirSync(path.join(root, 'src'));
  writeFileSync(path.join(root, 'src/app.js'), '1\n');
  const log = capture();
  docCheck(root, {}, log);
  assert.match(log.text(), /\[DRIFT\] Kod\/script degisti \(1 dosya\)/);
  writeFileSync(path.join(root, 'CHANGELOG.md'), '# değişti\n');
  const after = capture();
  docCheck(root, {}, after);
  assert.ok(!after.text().includes('[DRIFT]'));
}));

test('docs-site init: üç dosya yazılır, var olan korunur; doc-check nav hedeflerini denetler', () => withProject((root) => {
  writeFileSync(path.join(root, 'docs/index.md'), '# Benim sayfam\n');
  const log = capture();
  docsInit(root, log);
  assert.match(log.text(), /\[korundu\] docs\/index\.md/);
  assert.match(log.text(), /\[eklendi\] docs\/nasil-guncellenir\.md/);
  assert.match(log.text(), /\[eklendi\] mkdocs\.yml/);
  assert.equal(readFileSync(path.join(root, 'docs/index.md'), 'utf8'), '# Benim sayfam\n');
  assert.match(readFileSync(path.join(root, 'mkdocs.yml'), 'utf8'), /^site_name: Doküman Deneme\r?\ndocs_dir: docs/);
  assert.match(cli(root, 'doc-check').stdout, /mkdocs\.yml nav hedefleri dogrulandi \(2 sayfa\)/);

  appendFileSync(path.join(root, 'mkdocs.yml'), '  - Eksik: yok.md\n');
  const r = cli(root, 'doc-check');
  assert.match(r.stdout, /\[MKDOCS KIRIK NAV\] mkdocs\.yml -> docs\/yok\.md \(diskte yok\)/);
  // build önce doc-check'i koşar: --strict ile kırık nav mkdocs'a gelmeden 1 döndürür.
  assert.equal(cli(root, 'docs-site', 'build', '--strict').status, 1);
}));

test('docs-site: mkdocs.yml yoksa build ve serve durur; bilinmeyen işlem 2', () => withProject((root) => {
  assert.ok(!existsSync(path.join(root, 'mkdocs.yml')));
  const b = cli(root, 'docs-site', 'build');
  assert.equal(b.status, 1);
  assert.match(b.stderr, /mkdocs\.yml bulunamadi/);
  assert.equal(cli(root, 'docs-site', 'serve').status, 1);
  assert.equal(cli(root, 'docs-site', 'yayinla').status, 2);
  assert.equal(cli(root, 'docs-site', 'init').status, 0);
  assert.ok(existsSync(path.join(root, 'mkdocs.yml')));
}));

test('doc-check: docs/ alt klasörleri taranır, handoffs arşivi atlanır; Go dosyası kod sayılır, test dosyası sayılmaz', () => withProject((root) => {
  mkdirSync(path.join(root, 'docs/rehber'), { recursive: true });
  writeFileSync(path.join(root, 'docs/rehber/kurulum.md'), '# Kurulum\n\n`scripts/yok.sh`\n');
  mkdirSync(path.join(root, 'docs/handoffs'), { recursive: true });
  writeFileSync(path.join(root, 'docs/handoffs/eski.md'), '`src/eski.rs`\n');
  const log = capture();
  docCheck(root, {}, log);
  assert.match(log.text(), /\[HAYALI\/KIRIK REF\] docs\/rehber\/kurulum\.md -> scripts\/yok\.sh/);
  assert.ok(!log.text().includes('eski.rs'), 'arşiv devirleri taranmaz');

  const git = (...a) => spawnSync('git', ['-C', root, ...a], { encoding: 'utf8' });
  rmSync(path.join(root, 'docs/rehber'), { recursive: true });
  git('init', '-q'); git('add', '-A'); git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'ilk');
  writeFileSync(path.join(root, 'main_test.go'), 'package main\n');
  const t = capture(); docCheck(root, {}, t);
  assert.ok(!t.text().includes('[DRIFT]'), 'test dosyası kod sayılmaz');
  writeFileSync(path.join(root, 'main.go'), 'package main\n');
  const g = capture(); docCheck(root, {}, g);
  assert.match(g.text(), /\[DRIFT\] Kod\/script degisti \(1 dosya\)/);
}));

test('doc-check: CHANGELOG [Unreleased] ve ADR listesi denetlenir', () => withProject((root) => {
  const ok = capture();
  assert.equal(docCheck(root, { strict: true }, ok), 0, ok.text());
  writeFileSync(path.join(root, 'CHANGELOG.md'), '# CHANGELOG\n\n## [0.1.0]\n');
  writeFileSync(path.join(root, 'docs/adr/0001-ilk.md'), '# ADR 0001 — İlk karar\n\n- **Durum:** Kabul edildi\n');
  const log = capture();
  assert.equal(docCheck(root, { strict: true }, log), 1);
  assert.match(log.text(), /\[CHANGELOG\] CHANGELOG\.md icinde "## \[Unreleased\]" bolumu yok/);
  assert.match(log.text(), /\[ADR LISTESI\] docs\/adr\/README\.md bayat/);
}));

test('doc-check: audit.rules R33 çalışma yolları kırık sayılmaz', () => withProject((root) => {
  mkdirSync(path.join(root, 'docs', 'adr'), { recursive: true });
  writeFileSync(path.join(root, 'docs', 'adr', '0009-x.md'), '# ADR 0009 — x\n\nSıra `.agents/queue.md` ve `.agents/logs/a.json`; kırık `docs/yok.md`.\n');
  const { broken } = brokenRefs(root, ['docs/adr/0009-x.md']);
  assert.deepEqual(broken, ['docs/adr/0009-x.md -> docs/yok.md']);
}));

test('doc-check: Keel kökünde skill ve persona yolları da denetlenir; skill içi betik ve şema çıktısı kırık değildir', () => withProject((root) => {
  const put = (f, t) => { mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); writeFileSync(path.join(root, f), t); };
  put('agent.config.json', '{"kind":"keel"}');
  put('.agents/schemas/prd.json', '{"output": "docs/prd.md"}');
  put('skills/a/scripts/x1.mjs', '');
  put('skills/a/SKILL.md', '`scripts/x1.mjs` `docs/prd.md` `docs/adr/0001-Yanlis.md`\n');
  put('.agents/personas/p.md', '`docs/kayip.md`\n');
  const files = docFiles(root).filter((f) => /^skills\/a\/|personas\/p\.md/.test(f));
  assert.deepEqual(brokenRefs(root, files).broken, ['skills/a/SKILL.md -> docs/adr/0001-Yanlis.md', '.agents/personas/p.md -> docs/kayip.md']);
  put('.agents/VERSION', '0.63.1\n'); put('CONTEXT.md', '> Son güncelleme: 2026-12-29 · Sürüm: 0.62.0\n');
  assert.match(contextStale(root), /sürümü 0\.62\.0, Keel 0\.63\.1/);
  put('CONTEXT.md', '> Son güncelleme: 2026-12-31 · Sürüm: 0.63.1\n');
  assert.equal(contextStale(root), '');
}));
