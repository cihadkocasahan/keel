// queue-parallel.test.mjs — Çoklu istemci / paralel oturum iş sahiplenme (claim), dağıtım (assign) ve release testleri.
import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KEEL_ROOT = path.resolve(__dirname, '..');
const KEEL_CLI = path.join(KEEL_ROOT, 'scripts', 'keel.mjs');

const tmpRoot = mkdtempSync(path.join(os.tmpdir(), 'keel-qparallel-'));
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

describe('Parallel Multi-Agent Queue (claim, assign, release, session-scoped done)', () => {
  it('allows orchestrator to assign Q-001 to devin and claude to claim Q-002 in parallel without collision', () => {
    const proj = path.join(tmpRoot, 'multi-agent-app');
    mkdirSync(proj, { recursive: true });
    const att = runKeel(['attach', proj, '--vcs', 'none', '--name', 'Multi Agent App', '--json']);
    assert.equal(att.status, 0, att.stderr + att.stdout);
    const info = JSON.parse(att.stdout);

    assert.equal(runKeel(['queue', 'add', 'API uçları', '--p', 'P1'], { cwd: proj }).status, 0);
    assert.equal(runKeel(['queue', 'add', 'Arayüz ekranları', '--p', 'P1'], { cwd: proj }).status, 0);
    assert.equal(runKeel(['queue', 'add', 'Entegrasyon testleri', '--p', 'P2'], { cwd: proj }).status, 0);

    // Orkestratör Q-001'i devin-1 oturumuna dağıtır + posta kutusuna mesaj düşer
    const asg = runKeel([
      'queue', 'assign', 'Q-001',
      '--session', 'devin-1',
      '--agent', 'devin',
      '--scope', 'src/api/',
      '--note', 'REST şemasını koru',
    ], { cwd: proj, env: { AI_AGENT: 'antigravity' } });
    assert.equal(asg.status, 0, asg.stderr + asg.stdout);

    // Mail kutusuna atama mesajı düşmüş olmalı (hedef repoda .agents oluşmadan!)
    const mailFile = path.join(info.stateRoot, '.agents', 'sessions', 'mail.jsonl');
    assert.ok(existsSync(mailFile), 'mail.jsonl stateRoot içinde olmalı');
    assert.ok(!existsSync(path.join(proj, '.agents')), 'hedef projede .agents oluşmamalı');
    assert.match(readFileSync(mailFile, 'utf8'), /"to":"devin-1"/);

    // İkinci istemci (claude-code) Q-002'yi paralel sahiplenir
    const clm = runKeel([
      'queue', 'claim', 'Q-002',
      '--session', 'claude-1',
      '--scope', 'src/ui/',
    ], { cwd: proj, env: { AI_AGENT: 'claude-code' } });
    assert.equal(clm.status, 0, clm.stderr + clm.stdout);

    // Çakışma koruması: claude-1, devin-1'in sahiplendiği Q-001'i alamaz
    const clash = runKeel(['queue', 'claim', 'Q-001', '--session', 'claude-2'], { cwd: proj });
    assert.equal(clash.status, 2);

    // Her iki iş aynı anda Aktif bölümünde olmalı
    const ls = runKeel(['queue', 'list', '--json'], { cwd: proj });
    assert.equal(ls.status, 0);
    const data = JSON.parse(ls.stdout);
    assert.equal(data.active.length, 2);
    assert.equal(data.active.find((x) => x.id === 'Q-001').meta.session, 'devin-1');
    assert.equal(data.active.find((x) => x.id === 'Q-002').meta.agent, 'claude-code');

    // devin-1 sadece kendi işini kapatır; claude-1'in işi aktif kalır
    const done1 = runKeel(['queue', 'done', '--session', 'devin-1', '--note', 'bitti'], { cwd: proj });
    assert.equal(done1.status, 0, done1.stderr + done1.stdout);

    const ls2 = JSON.parse(runKeel(['queue', 'list', '--json'], { cwd: proj }).stdout);
    assert.equal(ls2.active.length, 1);
    assert.equal(ls2.active[0].id, 'Q-002');
    assert.equal(ls2.done[0].id, 'Q-001');

    // claude-1 işini serbest bırakır -> Sırada bölümüne döner
    const rel = runKeel(['queue', 'release', 'Q-002', '--note', 'sonraya bırakıldı'], { cwd: proj });
    assert.equal(rel.status, 0, rel.stderr + rel.stdout);
    const ls3 = JSON.parse(runKeel(['queue', 'list', '--json'], { cwd: proj }).stdout);
    assert.equal(ls3.active.length, 0);
    assert.ok(ls3.queued.some((x) => x.id === 'Q-002'));
  });
});
