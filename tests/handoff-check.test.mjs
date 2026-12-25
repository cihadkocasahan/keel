// handoff-check.test.mjs — scripts/handoff-check.mjs'in lite ve full profil davranışı.
// Çalıştır: node --test tests/handoff-check.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const SCRIPT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'handoff-check.mjs');

function project({ context, handoff }) {
  const dir = mkdtempSync(path.join(tmpdir(), 'hc-'));
  mkdirSync(path.join(dir, 'scripts'));
  mkdirSync(path.join(dir, 'docs'));
  copyFileSync(SCRIPT, path.join(dir, 'scripts', 'handoff-check.mjs'));
  writeFileSync(path.join(dir, 'CONTEXT.md'), context);
  writeFileSync(path.join(dir, 'docs', 'handoff.md'), handoff);
  return dir;
}
const run = (dir) => spawnSync(process.execPath, [path.join(dir, 'scripts', 'handoff-check.mjs')], { encoding: 'utf8' });

const LITE_CONTEXT = '# CONTEXT\n\n- **Aktif iş:** x\n- **Sıradaki adım:** İlk özelliği belirle.\n';
const LITE_HANDOFF = '# Handoff\n\n- **Sonraki adım:** `scripts/sync-context.ps1` ile başla.\n';
const full = (c, h) => ({
  context: `# CONTEXT\n<!-- @id:NEXT @required:true -->\n${c}\n<!-- @end -->\n`,
  handoff: `# Handoff\n<!-- @id:NEXT @required:true -->\n${h}\n<!-- @end -->\n`,
});

test('lite: taze projede adım satırları doluysa geçer (metinler farklı olabilir)', () => {
  const d = project({ context: LITE_CONTEXT, handoff: LITE_HANDOFF });
  const r = run(d);
  rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /lite:/);
});

test('lite: CONTEXT "Sıradaki adım" boşsa kalır', () => {
  const d = project({ context: '# CONTEXT\n\n- **Sıradaki adım:**\n', handoff: LITE_HANDOFF });
  const r = run(d);
  rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /CONTEXT "Sıradaki adım" dolu/);
});

test('lite: handoff "Sonraki adım" yoksa kalır', () => {
  const d = project({ context: LITE_CONTEXT, handoff: '# Handoff\n\nDurum: başlangıç\n' });
  const r = run(d);
  rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /handoff "Sonraki adım" dolu/);
});

test('lite: hiç adım satırı yoksa (anchor da yok) kalır', () => {
  const d = project({ context: '# CONTEXT\n', handoff: '# Handoff\n' });
  const r = run(d);
  rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  assert.equal(r.status, 1);
});

test('full: anchor\'lı NEXT blokları aynıysa geçer', () => {
  const d = project(full('1. node test', '1. node test'));
  const r = run(d);
  rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /CONTEXT NEXT = handoff NEXT/);
});

test('full: NEXT blokları farklıysa kalır (lite gevşekliği full\'ü etkilemez)', () => {
  const d = project(full('A adımı', 'B adımı'));
  const r = run(d);
  rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /≠/);
});

test('full: bir tarafta NEXT bloğu var, diğerinde yoksa kalır', () => {
  const d = project({ context: full('A', 'A').context, handoff: LITE_HANDOFF });
  const r = run(d);
  rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /handoff NEXT dolu/);
});

test('placeholder kalmışsa her profilde kalır', () => {
  const d = project({ context: LITE_CONTEXT + '\n{{ANS:X}}\n', handoff: LITE_HANDOFF });
  const r = run(d);
  rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /placeholder kaldı/);
});
