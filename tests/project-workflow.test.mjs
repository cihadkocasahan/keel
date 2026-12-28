// project-workflow.test.mjs — ekip profili önizlemesi ve teslim kanıtı denetimi (scripts/lib/project-workflow.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initProject } from '../scripts/lib/init.mjs';
import { projectPath, verifyEvidence } from '../scripts/lib/project-workflow.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = (...args) => spawnSync(process.execPath, [path.join(keel, 'scripts/keel.mjs'), 'project-workflow', ...args], { encoding: 'utf8' });
const rev = 'a'.repeat(40);

function withTemp(fn) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'keel-pw-'));
  try { return fn(dir); } finally { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

process.env.KEEL_DELEGATED ??= '1'; // testler motor kökünü doğrudan çalıştırır (eski kit.mjs shim'i)
test('inspect: profil yoksa sinyallerden önizleme, varsa kayıtlı profil', () => withTemp((tmp) => {
  writeFileSync(path.join(tmp, 'Dockerfile'), 'FROM scratch\n');
  const r = cli('inspect', `--path=${tmp}`, '--stack=rust');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^\[onizleme\] \.agents\/project-workflow\.json/);
  const p = JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
  assert.equal(p.stack, 'rust');
  assert.deepEqual(p.signals, { release: ['Dockerfile'] });
  assert.ok(p.gates.some((g) => g.id === 'release-acceptance'));
  assert.equal(cli('inspect', `--path=${tmp}`, '--stack=cobol').status, 2);

  const root = path.join(tmp, 'p');
  initProject(keel, { name: 'P', target: root, stack: 'generic', log: () => {} });
  const saved = cli('inspect', `--path=${root}`);
  assert.ok(!saved.stdout.includes('[onizleme]'));
  assert.equal(JSON.parse(saved.stdout).team, 'teams/project-delivery/TEAM.md');
}));

test('verify: geçen kanıt, revizyon, inceleyen, proje dışı yol, eksik kapı ve aday SHA-256', () => withTemp((tmp) => {
  const root = path.join(tmp, 'p');
  writeFileSync(path.join(tmp, 'setup.iss'), '');
  initProject(keel, { name: 'P', target: root, stack: 'generic', log: () => {} });
  writeFileSync(path.join(root, 'setup.iss'), 'fixture');
  // Profil init anında yazıldı; release alanı sonradan eklendiği için profile elle eklenir.
  const profileFile = path.join(root, '.agents/project-workflow.json');
  const profile = JSON.parse(spawnSync(process.execPath, ['-e', `process.stdout.write(require('fs').readFileSync(${JSON.stringify(profileFile)},'utf8'))`], { encoding: 'utf8' }).stdout);
  profile.signals = { release: ['setup.iss'] };
  profile.gates.push({ id: 'release-acceptance', stages: ['Release'], area: 'release', independent: false });
  writeFileSync(profileFile, JSON.stringify(profile, null, 2));
  writeFileSync(path.join(root, 'evidence.txt'), 'synthetic fixture evidence');
  const record = { revision: rev, implementer: 'builder', results: [
    { id: 'scope', status: 'passed', artifact: 'evidence.txt' },
    { id: 'verification', status: 'passed', artifact: 'evidence.txt' },
    { id: 'independent-review', status: 'passed', artifact: 'evidence.txt', reviewer: 'reviewer' },
  ] };
  const save = () => writeFileSync(path.join(root, 'evidence.json'), JSON.stringify(record));
  const run = (o) => { const out = []; verifyEvidence(root, { revision: rev, evidence: 'evidence.json', ...o }, (l) => out.push(l)); return out; };
  const rejects = (o, text) => assert.throws(() => run(o), (e) => e.message.includes(text), text);
  save();

  assert.deepEqual(run({ stage: 'Review' }), ['[gecti] scope', '[gecti] verification', '[gecti] independent-review']);
  rejects({ stage: 'Release' }, 'product-acceptance');
  rejects({ stage: 'Review', revision: 'b'.repeat(40) }, 'revizyona');
  rejects({ stage: 'Review', revision: 'abc' }, 'tam Git -Revision');
  rejects({ stage: 'Review', area: ['uydurma'] }, 'Bilinmeyen kapsam');
  record.results[2].reviewer = 'builder'; save();
  rejects({ stage: 'Review' }, 'inceleyen');
  record.results[2].reviewer = 'reviewer';
  record.results[1].artifact = '../evidence.txt'; save();
  rejects({ stage: 'Review' }, 'Proje disi');
  record.results[1].artifact = 'evidence.txt';
  record.results.push({ id: 'product-acceptance', status: 'passed', artifact: 'evidence.txt' }); save();
  rejects({ stage: 'Release' }, 'release-acceptance');
  record.results.push({ id: 'release-acceptance', status: 'passed', artifact: 'evidence.txt' }); save();
  assert.equal(run({ stage: 'Release' }).length, 5);
  rejects({ stage: 'Release', candidate: 'setup.iss' }, 'SHA-256');
  record.candidateSha256 = createHash('sha256').update('fixture').digest('hex').toUpperCase(); save();
  assert.equal(run({ stage: 'release', candidate: 'setup.iss' }).length, 5, 'aşama ve SHA büyük/küçük harf duyarsız');

  const viaCli = cli('verify', `--path=${root}`, '--stage=Review', `--revision=${rev}`, '--evidence=evidence.json');
  assert.equal(viaCli.status, 0, viaCli.stderr);
  const bad = cli('verify', `--path=${root}`, '--stage=Review', `--revision=${rev}`, '--evidence=../x.json');
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /^project-workflow: Proje disi yol: \.\.\/x\.json/);
}));

test('projectPath: mutlak yol ve bağlantı reddedilir', (t) => withTemp((tmp) => {
  assert.throws(() => projectPath(tmp, path.join(tmp, 'a')), /goreli yol/);
  assert.throws(() => projectPath(tmp, ''), /goreli yol/);
  writeFileSync(path.join(tmp, 'gercek.txt'), 'x');
  try { symlinkSync(path.join(tmp, 'gercek.txt'), path.join(tmp, 'bag.txt')); }
  catch { t.skip('bu sistemde bağlantı oluşturulamıyor'); return; }
  assert.throws(() => projectPath(tmp, 'bag.txt'), /Baglanti/);
}));
