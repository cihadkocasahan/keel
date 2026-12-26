// talimat.test.mjs — talimat defteri: kayıt, kimlik, kapanış, denetim, checkpoint/session bağları.
import './isolate.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { addEntry, ledgerProblems, loadLedger, nextId, parseLedger, runTalimatCli, LEDGER_PATH } from '../scripts/lib/instruction.mjs';

const tmp = () => mkdtempSync(path.join(os.tmpdir(), 'keel-talimat-'));
const rm = (d) => rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
const quiet = { log: () => {}, err: () => {} };
const git = (d, ...a) => spawnSync('git', ['-C', d, ...a], { encoding: 'utf8' });

test('kimlik gün içinde artar ve gün değişince sıfırlanır', () => {
  const e = [];
  addEntry(e, { said: 'a', understood: 'b', plan: 'c', doneWhen: 'd', date: '2026-12-14' });
  addEntry(e, { said: 'a', understood: 'b', plan: 'c', doneWhen: 'd', date: '2026-12-14' });
  assert.deepEqual(e.map((x) => x.id), ['T-20261214-01', 'T-20261214-02']);
  assert.equal(nextId(e, '2026-12-15'), 'T-20261215-01');
});

test('eksik alanla kayıt açılmaz', () => {
  const r = addEntry([], { said: 'x', understood: '', plan: 'p', doneWhen: '' });
  assert.match(r.error, /--understood/);
  assert.match(r.error, /--done-when/);
});

test('add → dosya yazılır, parse aynı alanları geri okur; done sonuç+kanıt ister', () => {
  const d = tmp();
  try {
    assert.equal(runTalimatCli({ root: d, _: ['add'], said: 'portalı mockup gibi yap', understood: 'stil birebir', plan: 'hz.css kopyası', doneWhen: 'kapı TAMAM', session: 's1', ...quiet }), 0);
    const [e] = loadLedger(d);
    assert.equal(e.state, 'açık');
    assert.equal(e.said, 'portalı mockup gibi yap');
    assert.equal(e.session, 's1');
    assert.equal(runTalimatCli({ root: d, _: ['done', e.id], result: 'yapıldı', ...quiet }), 2);
    assert.equal(runTalimatCli({ root: d, _: ['done', e.id], result: 'yapıldı', evidence: 'abc123 CI yeşil', ...quiet }), 0);
    const back = parseLedger(readFileSync(path.join(d, LEDGER_PATH), 'utf8'));
    assert.equal(back[0].state, 'bitti');
    assert.equal(back[0].evidence, 'abc123 CI yeşil');
  } finally { rm(d); }
});

test('denetim: karşılıksız talimat ve defterde olmayan CHANGELOG kimliği yakalanır', () => {
  const d = tmp();
  try {
    runTalimatCli({ root: d, _: ['add'], said: 's', understood: 'u', plan: 'p', doneWhen: 'w', ...quiet });
    const id = loadLedger(d)[0].id;
    runTalimatCli({ root: d, _: ['done', id], result: 'r', evidence: 'e', ...quiet });
    writeFileSync(path.join(d, 'CHANGELOG.md'), '# C\n\n## [Unreleased]\n\n- bir şey (T-20200101-01)\n');
    const p = ledgerProblems(d);
    assert.ok(p.some((x) => x.includes(id) && x.includes('karşılıksız')));
    assert.ok(p.some((x) => x.includes('T-20200101-01')));
    writeFileSync(path.join(d, 'CHANGELOG.md'), `# C\n\n## [Unreleased]\n\n- bir şey (${id})\n`);
    assert.deepEqual(ledgerProblems(d), []);
  } finally { rm(d); }
});

test('commit mesajındaki kimlik de karşılık sayılır', () => {
  const d = tmp();
  try {
    git(d, 'init', '-q');
    runTalimatCli({ root: d, _: ['add'], said: 's', understood: 'u', plan: 'p', doneWhen: 'w', ...quiet });
    const id = loadLedger(d)[0].id;
    runTalimatCli({ root: d, _: ['done', id], result: 'r', evidence: 'e', ...quiet });
    git(d, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', `feat: x\n\nTalimat: ${id}`);
    assert.deepEqual(ledgerProblems(d), []);
  } finally { rm(d); }
});

test('defter yoksa denetim sessizdir', () => {
  const d = tmp();
  try { assert.deepEqual(ledgerProblems(d), []); } finally { rm(d); }
});

test('handoff kopyası göreli bağlantıları docs/ altına göre yeniden yazar', async () => {
  const { rebaseLinks } = await import('../scripts/lib/checkpoint.mjs');
  assert.equal(rebaseLinks('[s](docs/sprint-006.md) [r](README.md#x) [u](https://a.b) [h](#yer)'), '[s](sprint-006.md) [r](../README.md#x) [u](https://a.b) [h](#yer)');
});
