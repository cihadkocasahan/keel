// packs.test.mjs — stack skill paketleri (ADR 0022): algılama, seçim, lite init/upgrade ile kurulum ve kaldırma,
// projenin kendi skill'ine dokunmama, Anthropic'ten alınan skill'lerin baytının değişmemesi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PACKS, detectPacks, parsePacks, readCardPacks } from '../scripts/lib/packs.mjs';
import { buildManifest, liteBytes, loadPayload, pathRewrites } from '../scripts/lib/manifest.mjs';
import { upgradeProject } from '../scripts/lib/upgrade.mjs';
import { conform } from '../scripts/lib/conform.mjs';
import { lockStatus, readLock } from '../scripts/lib/lock.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const card = (root) => JSON.parse(readFileSync(path.join(root, 'agent.config.json'), 'utf8'));

function withTmp(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-packs-'));
  return Promise.resolve(fn(tmp)).finally(() => rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
}
function touch(root, rel, text = '') {
  mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
  writeFileSync(path.join(root, rel), text);
}
function keelCli(args, cwd = keel) {
  return spawnSync(process.execPath, [path.join(keel, 'scripts/keel.mjs'), ...args], { cwd, encoding: 'utf8' });
}
function init(root, extra = []) {
  const r = keelCli(['init', 'Paket', '--path', root, '--non-interactive', ...extra]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  return r;
}

process.env.KEEL_DELEGATED ??= '1'; // testler motor kökünü doğrudan çalıştırır (eski kit.mjs shim'i)
test('paket listesi: payload ile kod aynı, her skill Keel’de var ve skills.rules satırı var', () => {
  const payload = loadPayload(keel);
  assert.deepEqual(Object.keys(payload.lite.packs), PACKS);
  const rules = readFileSync(path.join(keel, '.agents/rules/skills.rules'), 'utf8');
  for (const [pack, skills] of Object.entries(payload.lite.packs)) {
    assert.ok(skills.length, `boş paket: ${pack}`);
    for (const s of skills) {
      assert.ok(existsSync(path.join(keel, 'skills', s, 'SKILL.md')), `Keel’de yok: skills/${s}`);
      assert.match(rules, new RegExp(`^${s}\\tcapability\\t`, 'm'), `skills.rules satırı yok: ${s}`);
    }
  }
});

test('algılama: dosyalardan paket, ts varken js yok, --stack boş klasörde de paket getirir', () => withTmp((tmp) => {
  const a = path.join(tmp, 'a');
  touch(a, 'Cargo.toml', '[package]\nname = "a"\n');
  touch(a, 'migrations/001_init.sql', 'create table t (id int);');
  touch(a, 'Dockerfile', 'FROM rust:1.83');
  touch(a, 'tools/deploy.sh', '#!/usr/bin/env bash');
  assert.deepEqual(detectPacks(a), ['base', 'rust', 'sql', 'shell', 'docker']);

  const b = path.join(tmp, 'b');
  touch(b, 'package.json', '{"dependencies":{"react":"^19.0.0"},"devDependencies":{"typescript":"^5.6.0","vite":"^6.0.0"}}');
  touch(b, 'src/App.tsx', 'export {}');
  touch(b, 'index.html', '<!doctype html>');
  assert.deepEqual(detectPacks(b), ['base', 'ts', 'react', 'web']);

  const c = path.join(tmp, 'c');
  touch(c, 'App.dproj', '<Project/>');
  touch(c, 'Main.pas', 'unit Main;');
  touch(c, 'build.ps1', 'param()');
  assert.deepEqual(detectPacks(c), ['base', 'powershell']);

  const d = path.join(tmp, 'd');
  touch(d, 'app.lpi', '<CONFIG/>');
  touch(d, 'node_modules/x/index.js', '');
  assert.deepEqual(detectPacks(d), ['base']);

  assert.deepEqual(detectPacks(path.join(tmp, 'yok'), { stack: 'go' }), ['base', 'go']);
  assert.deepEqual(parsePacks('auto,webtest', ['base', 'py']), ['base', 'webtest', 'py']);
  assert.deepEqual(parsePacks('sql'), ['base', 'sql']);
  assert.throws(() => parsePacks('cobol'), /bilinmeyen paket/);
}));

test('lite init --packs: yalnız seçili paketlerin skill\'leri gelir, kilitte, verify temiz', () => withTmp((tmp) => {
  const root = path.join(tmp, 'p');
  const out = init(root, ['--packs', 'rust,sql']).stdout;
  assert.match(out, /\[paket\]\s+base, rust, sql/);
  assert.deepEqual(card(root).skillPacks, ['base', 'rust', 'sql']);
  for (const s of ['markdown-docs', 'json-yaml', 'rust-core', 'rust-pro-coder', 'sql-core']) {
    assert.ok(existsSync(path.join(root, 'skills', s, 'SKILL.md')), `yok: ${s}`);
  }
  for (const s of ['python-core', 'delphi-core', 'webapp-testing']) assert.ok(!existsSync(path.join(root, 'skills', s)), `olmamalı: ${s}`);
  // Keel içi başvurular (şablon, persona) lite kopyada çıkar.
  assert.doesNotMatch(readFileSync(path.join(root, 'skills/rust-core/SKILL.md'), 'utf8'), /templates\/skill\.md|personas/);
  const lock = readLock(root);
  assert.equal(lock.files['skills/sql-core/SKILL.md']?.owner, 'keel');
  assert.ok(lockStatus(root, lock).every((e) => e.state === 'clean'));
  const v = keelCli(['verify', '--root', root, '--strict']);
  assert.equal(v.status, 0, v.stdout);
}));

test('Anthropic\'ten alınan skill dosyaları lite kopyada bayt bayt aynı', () => {
  const payload = loadPayload(keel);
  const rewrites = pathRewrites(payload);
  for (const rel of ['skills/webapp-testing/SKILL.md', 'skills/webapp-testing/LICENSE.txt', 'skills/webapp-testing/scripts/with_server.py',
    'skills/frontend-design/SKILL.md', 'skills/frontend-design/LICENSE.txt']) {
    const abs = path.join(keel, rel);
    assert.ok(liteBytes(abs, rewrites).equals(readFileSync(abs)), rel);
  }
  const files = buildManifest(keel, { profile: 'lite', git: false, packs: ['base', 'webtest'] }).files;
  assert.ok(files['skills/webapp-testing/examples/console_logging.py']);
  assert.ok(files['skills/webapp-testing/NOTICE.md']);
});

test('packs --add / --remove + upgrade: skill gelir, gider; istenmeyen önerilmez', () => withTmp(async (tmp) => {
  const root = path.join(tmp, 'p');
  init(root, ['--packs', 'base']);
  touch(root, 'src/app.py', 'print(1)\n');
  touch(root, 'pyproject.toml', '[project]\nname = "p"\n');
  let c = conform(root);
  assert.ok(c.findings.some((f) => f.kind === 'paket' && /"py"/.test(f.message)), JSON.stringify(c.findings));

  let r = keelCli(['packs', '--root', root, '--add', 'py']);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(readCardPacks(root), ['base', 'py']);
  await upgradeProject(keel, root, { git: false, check: false });
  assert.ok(existsSync(path.join(root, 'skills/python-core/SKILL.md')));
  assert.ok(readLock(root).files['skills/python-core/SKILL.md']);

  r = keelCli(['packs', '--root', root, '--remove', 'py']);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(card(root).skillPacksSkip, ['py']);
  await upgradeProject(keel, root, { git: false, check: false });
  assert.ok(!existsSync(path.join(root, 'skills/python-core')));
  c = conform(root);
  assert.ok(!c.findings.some((f) => f.kind === 'paket'), JSON.stringify(c.findings));
}));

test('upgrade: künyede paket yoksa algılayıp yazar; projenin aynı adlı kendi skill\'ine dokunmaz', () => withTmp(async (tmp) => {
  const root = path.join(tmp, 'p');
  init(root, ['--packs', 'base']);
  const cfg = card(root);
  delete cfg.skillPacks;
  writeFileSync(path.join(root, 'agent.config.json'), JSON.stringify(cfg, null, 2));
  touch(root, 'Cargo.toml', '[package]\nname = "p"\n');
  const own = '---\nname: rust-core\ndescription: "Projenin kendi Rust kuralları: hata tipleri ve modül düzeni için yerel kural seti."\n---\n\n# Yerel\n';
  touch(root, 'skills/rust-core/SKILL.md', own);
  const plan = await upgradeProject(keel, root, { git: false, check: false });
  assert.deepEqual(plan.packs, { list: ['base', 'rust'], record: true });
  assert.ok(plan.manual.some((m) => m.path === 'skills/rust-core/'), JSON.stringify(plan.manual));
  assert.equal(readFileSync(path.join(root, 'skills/rust-core/SKILL.md'), 'utf8'), own);
  assert.ok(!readLock(root).files['skills/rust-core/SKILL.md']);
  assert.ok(existsSync(path.join(root, 'skills/rust-testing/SKILL.md')));
  assert.deepEqual(card(root).skillPacks, ['base', 'rust']);
}));
