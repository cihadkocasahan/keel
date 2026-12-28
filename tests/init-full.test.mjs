// init-full.test.mjs — full profil kurulumu Node'da (keel.mjs init --profile full): yeni proje Keel’in
// full yükünün birebir kopyasıdır ve kilitlenir; yeniden kurulum proje malını korur; upgrade çalışır.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildManifest, sha256 } from '../scripts/lib/manifest.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(keel, 'scripts/keel.mjs');
const run = (args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });

function withTmp(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-full-'));
  try { return fn(tmp); } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

process.env.KEEL_DELEGATED ??= '1'; // testler motor kökünü doğrudan çalıştırır (eski kit.mjs shim'i)
test('yeni full proje: keel dosyaları birebir, kilit full, künye full, denetim 0 FAIL', () => withTmp((tmp) => {
  const target = path.join(tmp, 'siparis');
  const r = run(['init', 'Sipariş Servisi', '--profile', 'full', '--path', target, '--non-interactive']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /FAIL: 0/);

  const lock = JSON.parse(readFileSync(path.join(target, '.agents/keel.lock.json'), 'utf8'));
  assert.equal(lock.profile, 'full');
  const manifest = buildManifest(keel, { profile: 'full', git: false });
  for (const [rel, f] of Object.entries(manifest.files)) {
    if (f.owner === 'seed') { assert.ok(existsSync(path.join(target, rel)), rel); continue; } // tohum: şablondan yazılır, sonra projenin
    assert.equal(sha256(readFileSync(path.join(target, rel))), f.sha256, rel);
  }
  const card = JSON.parse(readFileSync(path.join(target, 'agent.config.json'), 'utf8'));
  assert.equal(card.profile, 'full');
  assert.equal(card.sourceKeel, keel);
  assert.deepEqual(card.outputs, ['AGENTS.md', 'CONTEXT.md', 'CHANGELOG.md', 'docs/handoff.md']);
  assert.ok(existsSync(path.join(target, '.answers/project.json')));
  assert.match(readFileSync(path.join(target, 'PROJE.md'), 'utf8'), /proje: siparis-servisi/);
  assert.ok(!existsSync(path.join(target, '.agents/sessions.json')), 'yerel dosya kopyalanmaz');
  for (const f of ['archive', 'lessons.md', 'sprints.json', 'ecosystem.json', 'skill-triggers.json', 'instructions.md', 'graph.json']) assert.ok(!existsSync(path.join(target, '.agents', f)), `Keel’in kendi kaydı projeye taşınmaz: ${f}`);
  const readme = readFileSync(path.join(target, 'README.md'), 'utf8');
  assert.match(readme, /^# Sipariş Servisi/); assert.doesNotMatch(readme, /<h1|assets\//, 'Keel’in README\'si projeye gitmez');
  assert.ok(!existsSync(path.join(target, 'docs/sprint-001.md')), 'Keel’in kendi sprintleri projeye taşınmaz');
  const wf = JSON.parse(readFileSync(path.join(target, '.agents/project-workflow.json'), 'utf8'));
  assert.notEqual(wf.projectKind, 'mcp-server', 'Keel’in mcp/ klasörü projeyi MCP sunucusu yapmaz');
  for (const f of ['scripts/workflow.mjs', 'scripts/workflow.ps1']) assert.ok(existsSync(path.join(target, f)), `full kurulum ${f} taşır`);
}));

test('yeniden full kurulum proje malını korur, keel dosyasını tazeler; sonra upgrade temiz', () => withTmp((tmp) => {
  const target = path.join(tmp, 'p');
  assert.equal(run(['init', 'P', '--profile', 'full', '--path', target, '--non-interactive']).status, 0);
  const agents = path.join(target, 'AGENTS.md');
  writeFileSync(agents, readFileSync(agents, 'utf8') + '\nözel satır\n');
  const tpl = path.join(target, 'templates/adr.md');
  writeFileSync(tpl, 'bozuk');

  const again = run(['init', 'P', '--profile', 'full', '--path', target, '--non-interactive', '--align']);
  assert.equal(again.status, 0, again.stdout + again.stderr);
  assert.match(again.stdout, /\[korundu\] AGENTS\.md/);
  assert.match(readFileSync(agents, 'utf8'), /özel satır/);
  assert.equal(readFileSync(tpl, 'utf8'), readFileSync(path.join(keel, 'templates/adr.md'), 'utf8'));
  const card = JSON.parse(readFileSync(path.join(target, 'agent.config.json'), 'utf8'));
  assert.equal(card.history.length, 2);

  const up = run(['upgrade', target, '--dry-run', '--json']);
  assert.equal(up.status, 0, up.stdout + up.stderr);
  const plan = JSON.parse(up.stdout);
  assert.equal((plan.manual ?? []).length, 0);

  // 0.50.0 Keel’in kendi kayıtlarını kilitle birlikte kopyalamıştı: el değmemişi arşive kalkar, projenin yazdığı kalır.
  const lockFile = path.join(target, '.agents/keel.lock.json');
  const lock = JSON.parse(readFileSync(lockFile, 'utf8'));
  for (const [f, disk] of [['lessons.md', 'keel'], ['sprints.json', 'keel + proje']]) {
    writeFileSync(path.join(target, '.agents', f), disk);
    lock.files[`.agents/${f}`] = { ...lock.files['templates/adr.md'], sha256: sha256(Buffer.from('keel')), owner: 'keel' };
  }
  writeFileSync(lockFile, JSON.stringify(lock, null, 2));
  const again2 = JSON.parse(run(['upgrade', target, '--dry-run', '--json']).stdout);
  const retired = again2.actions.filter((x) => x.action === 'retire').map((x) => x.path);
  assert.deepEqual(retired, ['.agents/lessons.md']);
  assert.ok(again2.manual.some((x) => x.path === '.agents/sprints.json'), 'kalan kayıt söylenir');
  assert.equal(run(['init', 'P', '--profile', 'full', '--path', target, '--non-interactive', '--align']).status, 0);
  assert.ok(!existsSync(path.join(target, '.agents/lessons.md')), 'align de el değmemişi kaldırır');
  assert.equal(readFileSync(path.join(target, '.agents/sprints.json'), 'utf8'), 'keel + proje');
}));

test('full kurulum cevap dosyasını okur', () => withTmp((tmp) => {
  const target = path.join(tmp, 'q');
  const answers = path.join(tmp, 'cevap.json');
  writeFileSync(answers, JSON.stringify({ PROJECT_NAME: 'Q Servisi', OWNER: 'ekip', DOMAIN: 'lojistik', GOAL: 'teslimatı izle' }));
  const r = run(['init', 'Q', '--profile', 'full', '--path', target, '--non-interactive', '--answers', answers]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(readFileSync(path.join(target, 'AGENTS.md'), 'utf8'), /lojistik/);
}));
