// context.test.mjs — oturum açılış/kapanış kontrolü (scripts/lib/context.mjs): çıktı ve sorun sayısı.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initProject } from '../scripts/lib/init.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = (root, ...args) => spawnSync(process.execPath, [path.join(root, '.agents/bin/keel.mjs'), ...args], { encoding: 'utf8' });

function withTemp(fn) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'keel-context-'));
  try { return fn(dir); } finally { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

test('lite projede open temiz döner; ekip, skill ve git satırları yazılır', () => withTemp((tmp) => {
  const root = path.join(tmp, 'p');
  initProject(keel, { name: 'Context Deneme', target: root, stack: 'generic', log: () => {} });
  const r = cli(root, 'context', 'open', '--compact');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /=== Session Openup ===/);
  assert.match(r.stdout, /--- CONTEXT\.md \(ilk 15 satir\) ---/);
  assert.match(r.stdout, /^ekip: .* \| tum ekipler: project-delivery \|/m);
  assert.match(r.stdout, /^skills: /m);
  assert.match(r.stdout, /^git: /m);
}));

test('close: eksik dosya sayısı çıkış kodudur; lite projede verify ile birlikte temiz', () => withTemp((tmp) => {
  const empty = path.join(tmp, 'bos');
  initProject(keel, { name: 'Bos', target: empty, stack: 'generic', sdlc: false, log: () => {} });
  rmSync(path.join(empty, 'CHANGELOG.md'));
  rmSync(path.join(empty, 'docs/handoff.md'));
  const r = cli(empty, 'context', 'close', '--compact', '--skip-verify');
  assert.equal(r.status, 2, r.stdout);
  assert.match(r.stdout, /\[EKSIK\] CHANGELOG\.md - CHANGELOG\.md/);
  assert.match(r.stdout, /2 sorun var/);

  const root = path.join(tmp, 'p');
  initProject(keel, { name: 'Context Deneme', target: root, stack: 'generic', log: () => {} });
  const gated = cli(root, 'context', 'close', '--skip-verify');
  assert.notEqual(gated.status, 0, 'kapılar açıkken kayıtsız seçimle kapanmaz');
  assert.match(gated.stdout, /\[ADIM\] kurulum: \d+ alan karara bağlanmamış/);
  const card = path.join(root, 'agent.config.json');
  writeFileSync(card, readFileSync(card, 'utf8').replace(/("enforce":\s*)true/, '$1false'));
  const ok = cli(root, 'context', 'close');
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  assert.match(ok.stdout, /Tum kontroller gecti\./);
}));

test('open --handoff-id devri gösterir; bilinmeyen kimlik 1 döner', () => withTemp((tmp) => {
  const root = path.join(tmp, 'p');
  initProject(keel, { name: 'Context Deneme', target: root, stack: 'generic', sdlc: false, log: () => {} });
  const start = cli(root, 'session', 'start', '--agent=a', '--scope=src', `--path=${root}`);
  const id = start.stdout.trim().split(/\r?\n/).at(-1);
  assert.equal(cli(root, 'session', 'end', `--id=${id}`, '--summary=bitti', '--next=sonraki', '--verification=verify 0', `--path=${root}`).status, 0);
  const open = cli(root, 'context', 'open', '--compact');
  assert.match(open.stdout, new RegExp(`devir: ${id} \\| a → `));
  const show = cli(root, 'context', 'open', `--handoff-id=${id}`);
  assert.equal(show.status, 0, show.stderr);
  assert.equal(JSON.parse(show.stdout).summary, 'bitti');
  assert.equal(cli(root, 'context', 'open', '--handoff-id=yok').status, 1);
}));
