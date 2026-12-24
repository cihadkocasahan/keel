// modplan.test.mjs — Q-010: open'un mod kararı deterministik (modplan.mjs);
// talimat defteri aynı kararı `Mod:` alanına yazar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { decideMode, planParts, subagentCapability } from '../scripts/lib/modplan.mjs';
import { addEntry, loadLedger, parseLedger, runTalimatCli } from '../scripts/lib/talimat.mjs';
import { open, formatOpen } from '../scripts/lib/open.mjs';

function tmp() {
  const d = mkdtempSync(path.join(os.tmpdir(), 'keel-modplan-'));
  return { d, done: () => rmSync(d, { recursive: true, force: true }) };
}
const put = (d, rel, text) => { const p = path.join(d, rel); mkdirSync(path.dirname(p), { recursive: true }); writeFileSync(p, text, 'utf8'); };

test('planParts: farklı üst klasörler bağımsız kapsam sayılır', () => {
  const r = planParts('src/a.ts ve docs/b.md dosyalarını güncelle');
  assert.deepEqual(r.scopes.sort(), ['docs', 'src']);
  assert.equal(r.parts.length, 2);
});

test('planParts: madde işaretleri parça olur; aynı dosya iki parçadaysa çakışma', () => {
  const ok = planParts('- frontend/x.tsx düzelt\n- backend/y.py düzelt');
  assert.equal(ok.parts.length, 2);
  assert.equal(ok.conflicts.length, 0);
  const clash = planParts('- src/a.ts birinci iş\n- src/a.ts ikinci iş');
  assert.ok(clash.conflicts.includes('src/a.ts'));
});

test('decideMode: tek kapsam → tek ajan', () => {
  const d = decideMode({ task: 'src/app.ts içindeki hatayı düzelt', env: { CLAUDECODE: '1' } });
  assert.equal(d.effective, 'tek-ajan');
});

test('decideMode: 2+ parça + alt ajan var → subagent', () => {
  const d = decideMode({ task: 'frontend/a.tsx ve backend/b.py güncelle', env: { CLAUDECODE: '1' } });
  assert.equal(d.mod, 'subagent');
  assert.equal(d.effective, 'subagent');
});

test('decideMode: 2+ parça ama araç yok → "alt ajan yok, seri"', () => {
  const d = decideMode({ task: 'frontend/a.tsx ve backend/b.py güncelle', env: {} });
  assert.equal(d.mod, 'subagent');
  assert.equal(d.effective, 'tek-ajan');
  assert.match(d.reason, /alt ajan yok, seri/);
});

test('decideMode: dosya çakışması → seri', () => {
  const d = decideMode({ task: '- src/a.ts x\n- src/a.ts y', env: { CLAUDECODE: '1' } });
  assert.equal(d.effective, 'tek-ajan');
  assert.match(d.reason, /dosya çakışması/);
});

test('subagentCapability: KEEL_SUBAGENT zorlar, varsayılan yok', () => {
  assert.equal(subagentCapability({ CLAUDECODE: '1' }), 'var');
  assert.equal(subagentCapability({ KEEL_SUBAGENT: 'var' }), 'var');
  assert.equal(subagentCapability({}), 'yok');
});

test('talimat add: Mod alanı deftere yazılır ve geri okunur', () => {
  const { d, done } = tmp();
  try {
    const entries = [];
    const r = runTalimatCli({
      root: d, _: ['add'],
      said: 'iki dosyayı düzelt', understood: 'src ve docs', plan: 'src/a.ts ve docs/b.md', doneWhen: 'test yeşil',
      log: () => {}, err: () => {},
    });
    assert.equal(r, 0);
    const loaded = loadLedger(d);
    assert.equal(loaded.length, 1);
    assert.match(loaded[0].mod, /tek ajan|subagent/);
    assert.ok(loaded[0].mod.includes('—'));
    // parse roundtrip: Mod alanı korunur
    const reparsed = parseLedger(readFileSync(path.join(d, '.agents/talimatlar.md'), 'utf8'));
    assert.equal(reparsed[0].mod, loaded[0].mod);
  } finally { done(); }
});

test('open: Mod satırı karar ve parçaları gösterir', () => {
  const { d, done } = tmp();
  try {
    put(d, 'AGENTS.md', '# x');
    put(d, 'CONTEXT.md', '# x\n## Sıradaki adım\n\nönceki iş\n<!-- @end -->');
    put(d, 'agent.config.json', '{"kind":"project","name":"t","keelVersion":"0.47.0"}');
    const r = open(d, { task: 'frontend/a.tsx ve backend/b.py güncelle', env: {} });
    const text = formatOpen(r);
    assert.match(text, /Mod: tek ajan — öneri subagent ama .*alt ajan yok, seri/);
    assert.match(text, /frontend|backend/);
  } finally { done(); }
});
