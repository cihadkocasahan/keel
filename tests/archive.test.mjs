// arsiv.test.mjs — sürüme göre kayıt arşivi (ADR 0050): kapanan taşınır, açık kalır, kapılar arşivi okur.
import './isolate.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { archiveRecords } from '../scripts/lib/archive.mjs';
import { buildGraph } from '../scripts/lib/graph.mjs';
import { runQueueCli } from '../scripts/lib/queue.mjs';
import { recordState } from '../scripts/lib/work-unit.mjs';
import { ledgerProblems, loadLedger, runTalimatCli } from '../scripts/lib/instruction.mjs';

test('kapanan talimat ve iş sürüm klasörüne geçer; kimlik, sayaç ve yeniden açma sürer', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'keel-arsiv-'));
  const log = [];
  const t = (_, o = {}) => runTalimatCli({ root, _, log: (x) => log.push(x), err: (x) => log.push(x), ...o });
  const q = (_, o = {}) => runQueueCli({ root, _, log: () => {}, err: () => {}, ...o });
  const text = (f) => readFileSync(path.join(root, f), 'utf8');
  try {
    for (const said of ['bir', 'iki']) t(['add'], { said, understood: 'u', plan: 'p', doneWhen: 'd' });
    const [a, b] = loadLedger(root).map((e) => e.id);
    t(['done', a], { result: 'r', evidence: 'k' });
    q(['add', 'iş bir']); q(['add', 'iş iki']); q(['start']); q(['done']);
    assert.equal(archiveRecords(root, '../kotu').error !== undefined, true);
    assert.equal(archiveRecords(root, 'v1.0.0', { dryRun: true }).talimat, 1);
    assert.ok(!existsSync(path.join(root, '.agents/archive')));
    assert.deepEqual(archiveRecords(root, 'v1.0.0'), { talimat: 1, is: 1, klasor: '.agents/archive/v1.0.0' });
    assert.ok(!text('.agents/instructions.md').includes(a) && text('.agents/instructions.md').includes(b));
    assert.ok(!text('.agents/queue.md').includes('iş bir') && text('.agents/queue.md').includes('iş iki'));
    assert.deepEqual(loadLedger(root).map((e) => [e.id, e.state]), [[a, 'bitti'], [b, 'açık']], 'defteri okuyan arşivi de görür');
    assert.equal(buildGraph(root).nodes.find((n) => n.id === 'Q-001')?.status, 'done');
    t(['add'], { said: 'üç', understood: 'u', plan: 'p', doneWhen: 'd' });
    assert.ok(loadLedger(root).at(-1).id.endsWith('-03'), 'kimlik geri kullanılmaz');
    log.length = 0; t(['list']);
    assert.match(log.join('\n'), /arşivde 1 kayıt/);
    for (const f of ['.agents/instructions.md', '.agents/archive/v1.0.0/instructions.md', '.agents/archive/v1.0.0/items.md']) assert.match(text(f), /[^\n]\n$/, `${f} tek satır sonuyla biter`);
    // Yeniden açılan canlıya döner; sonraki sürümde yalnız yeni arşivde durur.
    t(['ac', a], { note: 'eksik' });
    assert.ok(text('.agents/instructions.md').includes(a));
    t(['done', a], { result: 'r2', evidence: 'k2' });
    archiveRecords(root, 'v1.1.0');
    assert.ok(!text('.agents/archive/v1.0.0/instructions.md').includes(a));
    assert.equal(loadLedger(root).filter((e) => e.id === a).length, 1);
    assert.equal(loadLedger(root).find((e) => e.id === a).result, 'r2');
  } finally { rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});

test('kimliği çakışan kayıt taşınmaz ve kaybolmaz; elli işten fazlası düşmez', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'keel-arsiv-'));
  const rec = (id, state, said) => `## ${id} · ${state}\n\n- **Tarih:** 2026-01-01\n- **Söylenen:** ${said}\n- **Anlaşılan:** u\n- **Plan:** p\n- **Bitti ölçütü:** d\n${state === 'bitti' ? '- **Sonuç:** r\n- **Kanıt:** k\n' : ''}\n`;
  const ledger = (...r) => writeFileSync(path.join(root, '.agents/instructions.md'), `# Talimat defteri\n\n${r.join('')}`);
  try {
    mkdirSync(path.join(root, '.agents'));
    ledger(rec('T-20260101-01', 'bitti', 'BIR'), rec('T-20260101-01', 'açık', 'IKI'));
    assert.match(archiveRecords(root, 'v1').error, /aynı kimlik/);
    assert.match(readFileSync(path.join(root, '.agents/instructions.md'), 'utf8'), /BIR[\s\S]*IKI/);
    ledger(rec('T-20260101-01', 'bitti', 'BIR'));
    assert.equal(archiveRecords(root, 'v1').talimat, 1);
    ledger(rec('T-20260101-01', 'bitti', 'BASKA DAL'));
    assert.match(archiveRecords(root, 'v2').error, /T-20260101-01/);
    assert.match(readFileSync(path.join(root, '.agents/archive/v1/instructions.md'), 'utf8'), /BIR/);
    assert.ok(ledgerProblems(root).some((x) => /arşivde başka bir kayıtta/.test(x)));
    for (let i = 0; i < 60; i++) { runQueueCli({ root, _: ['add', `iş ${i}`], log: () => {}, err: () => {} }); runQueueCli({ root, _: ['done', '1'], log: () => {}, err: () => {} }); }
    const all = ['.agents/queue.md', '.agents/archive/unreleased/items.md'].map((f) => readFileSync(path.join(root, f), 'utf8')).join('\n');
    for (let i = 0; i < 60; i++) assert.match(all, new RegExp(`iş ${i} ·`));
  } finally { rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});

test('arşivdeki kapalı talimat commit kapısında da kapalıdır', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'keel-arsiv-'));
  const git = (...a) => { const r = spawnSync('git', ['-C', root, '-c', 'user.name=Deneme Kisi', '-c', 'user.email=kisi@ornek.com', ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); };
  const t = (_, o = {}) => runTalimatCli({ root, _, log: () => {}, err: () => {}, ...o });
  try {
    t(['add'], { said: 'bir', understood: 'u', plan: 'p', doneWhen: 'd' });
    const id = loadLedger(root)[0].id;
    t(['done', id], { result: 'r', evidence: 'k' });
    archiveRecords(root, 'v1'); git('init', '-q'); git('add', '-A'); git('commit', '-q', '-m', 'arsiv');
    assert.equal(recordState(root, id), 'kapali');
    t(['duzelt', id], { understood: 'daha' });
    assert.equal(recordState(root, id), 'kapali', 'düzeltme kaydı açmaz');
    t(['ac', id], { note: 'eksik' });
    assert.equal(recordState(root, id), 'acik');
  } finally { rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});
