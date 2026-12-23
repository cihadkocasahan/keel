// arsiv.test.mjs — sürüme göre kayıt arşivi (ADR 0050): kapanan taşınır, açık kalır, kapılar arşivi okur.
import './yalit.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { archiveRecords } from '../scripts/lib/arsiv.mjs';
import { buildGraph } from '../scripts/lib/graph.mjs';
import { runQueueCli } from '../scripts/lib/queue.mjs';
import { loadLedger, runTalimatCli } from '../scripts/lib/talimat.mjs';

test('kapanan talimat ve iş sürüm klasörüne geçer; kimlik, sayaç ve yeniden açma sürer', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'kit-arsiv-'));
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
    assert.ok(!existsSync(path.join(root, '.agents/arsiv')));
    assert.deepEqual(archiveRecords(root, 'v1.0.0'), { talimat: 1, is: 1, klasor: '.agents/arsiv/v1.0.0' });
    assert.ok(!text('.agents/talimatlar.md').includes(a) && text('.agents/talimatlar.md').includes(b));
    assert.ok(!text('.agents/queue.md').includes('iş bir') && text('.agents/queue.md').includes('iş iki'));
    assert.deepEqual(loadLedger(root).map((e) => [e.id, e.state]), [[a, 'bitti'], [b, 'açık']], 'defteri okuyan arşivi de görür');
    assert.equal(buildGraph(root).nodes.find((n) => n.id === 'Q-001')?.status, 'done');
    t(['add'], { said: 'üç', understood: 'u', plan: 'p', doneWhen: 'd' });
    assert.ok(loadLedger(root).at(-1).id.endsWith('-03'), 'kimlik geri kullanılmaz');
    log.length = 0; t(['list']);
    assert.match(log.join('\n'), /arşivde 1 kayıt/);
    for (const f of ['.agents/talimatlar.md', '.agents/arsiv/v1.0.0/talimatlar.md', '.agents/arsiv/v1.0.0/isler.md']) assert.match(text(f), /[^\n]\n$/, `${f} tek satır sonuyla biter`);
    // Yeniden açılan canlıya döner; sonraki sürümde yalnız yeni arşivde durur.
    t(['ac', a], { note: 'eksik' });
    assert.ok(text('.agents/talimatlar.md').includes(a));
    t(['done', a], { result: 'r2', evidence: 'k2' });
    archiveRecords(root, 'v1.1.0');
    assert.ok(!text('.agents/arsiv/v1.0.0/talimatlar.md').includes(a));
    assert.equal(loadLedger(root).filter((e) => e.id === a).length, 1);
    assert.equal(loadLedger(root).find((e) => e.id === a).result, 'r2');
  } finally { rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});
