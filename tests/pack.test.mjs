// pack.test.mjs — Domain Pack motoru, ops-generic, vcs:none ve keel deliver testleri (ADR 0053, Faz 2-3).
import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KEEL_ROOT = path.resolve(__dirname, '..');
const KEEL_CLI = path.join(KEEL_ROOT, 'scripts', 'keel.mjs');

const tmpRoot = mkdtempSync(path.join(os.tmpdir(), 'keel-pack-test-'));
const stateDir = path.join(tmpRoot, 'state-home');
after(() => { try { rmSync(tmpRoot, { recursive: true, force: true }); } catch {} });

function runKeel(args, { cwd = KEEL_ROOT, env = {} } = {}) {
  return spawnSync(process.execPath, [KEEL_CLI, ...args], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, KEEL_STATE_DIR: stateDir, ...env },
    windowsHide: true,
  });
}

describe('Keel Domain Packs & Non-Git Business Harness', () => {
  it('lists and verifies built-in ops-generic pack', () => {
    const ls = runKeel(['pack', 'list', '--json']);
    assert.equal(ls.status, 0, ls.stderr + ls.stdout);
    const items = JSON.parse(ls.stdout);
    assert.ok(items.some((p) => p.id === 'ops-generic' && p.vcs === 'none' && p.source === 'builtin'));

    const ver = runKeel(['pack', 'verify', 'ops-generic', '--json']);
    assert.equal(ver.status, 0, ver.stderr + ver.stdout);
    const res = JSON.parse(ver.stdout);
    assert.equal(res.fail, 0);
  });

  it('creates custom domain pack, verifies it, attaches non-git business folder, runs open/verify/deliver', () => {
    const packDir = path.join(tmpRoot, 'logistics-pack');
    const init = runKeel([
      'pack', 'init', 'Acil Lojistik',
      '--path', packDir,
      '--domain', 'logistics',
      '--vcs', 'none',
      '--json',
    ]);
    assert.equal(init.status, 0, init.stderr + init.stdout);
    const created = JSON.parse(init.stdout);
    assert.equal(created.id, 'acil-lojistik');
    assert.equal(created.vcs, 'none');

    const pv = runKeel(['pack', 'verify', packDir, '--json']);
    assert.equal(pv.status, 0, pv.stderr + pv.stdout);
    assert.equal(JSON.parse(pv.stdout).fail, 0);

    // Git OLMAYAN düz bir işletme klasörü
    const bizDir = path.join(tmpRoot, 'lojistik-operasyon');
    mkdirSync(bizDir, { recursive: true });
    writeFileSync(path.join(bizDir, 'notlar.md'), '# Operasyon Notları\n\nHaftalık sevkiyat planı.\n', 'utf8');

    const att = runKeel(['attach', bizDir, '--pack', packDir, '--name', 'Acil Lojistik Operasyon', '--json']);
    assert.equal(att.status, 0, att.stderr + att.stdout);
    const info = JSON.parse(att.stdout);
    assert.equal(info.mode, 'thin');
    assert.equal(info.vcs, 'none');
    assert.equal(info.pack, 'acil-lojistik');
    assert.deepEqual(info.hooks.installed, []);

    // open raporu pack skill'ini keşfetmeli
    const op = runKeel(['open', '--task', 'lojistik sevkiyat akışı', '--json'], { cwd: bizDir });
    assert.equal(op.status, 0, op.stderr + op.stdout);
    const opJson = JSON.parse(op.stdout);
    assert.equal(opJson.pack, 'acil-lojistik');
    assert.equal(opJson.vcs, 'none');
    assert.equal(opJson.verify.fail, 0);

    // verify git olmadan 0 FAIL / 0 WARN geçmeli
    const ver = runKeel(['verify', '--strict'], { cwd: bizDir });
    assert.equal(ver.status, 0, ver.stderr + ver.stdout);

    // deliver kaydı stateRoot'a yazılmalı, hedef klasöre .agents yazılmamalı; AI_AGENT otomatik kaydedilmeli
    const del = runKeel([
      'deliver',
      '--summary', 'Mart sevkiyat teklifi onaylandı',
      '--approved-by', 'Operasyon Müdürü',
      '--evidence', 'teklif-v2.pdf',
      '--json',
    ], { cwd: bizDir, env: { AI_AGENT: 'devin' } });
    assert.equal(del.status, 0, del.stderr + del.stdout);
    const delJson = JSON.parse(del.stdout);
    assert.match(delJson.id, /^DEL-\d{8}-01$/);
    assert.equal(delJson.agent, 'devin');
    assert.ok(!existsSync(path.join(bizDir, '.agents')), 'hedef işletme klasöründe .agents oluşmamalı');
    assert.ok(existsSync(path.join(info.stateRoot, '.agents', 'deliveries.md')));

    const delList = runKeel(['deliver', '--list', '--json'], { cwd: bizDir });
    assert.equal(delList.status, 0, delList.stderr + delList.stdout);
    const deliveries = JSON.parse(delList.stdout);
    assert.equal(deliveries.length, 1);
    assert.equal(deliveries[0].approvedBy, 'Operasyon Müdürü');
    assert.equal(deliveries[0].agent, 'devin');
  });

  it('attached (zero-footprint) + ops-generic pack leaves zero files in non-git folder', () => {
    const bizDir = path.join(tmpRoot, 'clinic-ops');
    mkdirSync(bizDir, { recursive: true });
    writeFileSync(path.join(bizDir, 'plan.md'), '# Klinik Plan\n', 'utf8');

    const att = runKeel(['attach', bizDir, '--mode', 'attached', '--pack', 'ops-generic', '--json']);
    assert.equal(att.status, 0, att.stderr + att.stdout);
    const info = JSON.parse(att.stdout);
    assert.equal(info.mode, 'attached');
    assert.equal(info.vcs, 'none');
    assert.deepEqual(info.written, []);
    assert.ok(!existsSync(path.join(bizDir, 'keel.json')));
    assert.ok(!existsSync(path.join(bizDir, 'AGENTS.md')));

    const ver = runKeel(['verify', '--strict'], { cwd: bizDir });
    assert.equal(ver.status, 0, ver.stderr + ver.stdout);
  });
});
