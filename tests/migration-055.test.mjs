// migration-055.test.mjs — 0.55.0 migration moves Turkish data paths to English without data loss.
import './isolate.mjs';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { after, before } from '../migrations/0.55.0.mjs';

const withTmp = (fn) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'keel-mig055-'));
  try { return fn(dir); }
  finally { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
};

test('0.55.0 dry-run lists renames without modifying disk', () => withTmp((dir) => {
  mkdirSync(path.join(dir, '.agents/arsiv/v0.54.0'), { recursive: true });
  mkdirSync(path.join(dir, 'docs/sohbet'), { recursive: true });
  writeFileSync(path.join(dir, '.agents/talimatlar.md'), '# Talimat\n');
  writeFileSync(path.join(dir, '.agents/dersler.md'), '# Ders\n');
  writeFileSync(path.join(dir, '.agents/arsiv/v0.54.0/talimatlar.md'), '# Arsiv\n');
  writeFileSync(path.join(dir, '.agents/arsiv/v0.54.0/isler.md'), '# Isler\n');
  writeFileSync(path.join(dir, 'docs/sohbet/2026-12-26-a-ozet.md'), '# Ozet\n');

  const changes = before({ target: dir, dryRun: true });
  assert.ok(changes.some((c) => c.includes('.agents/talimatlar.md → .agents/instructions.md')));
  assert.ok(changes.some((c) => c.includes('.agents/dersler.md → .agents/lessons.md')));
  assert.ok(changes.some((c) => c.includes('.agents/arsiv → .agents/archive')));
  assert.ok(changes.some((c) => c.includes('docs/sohbet → docs/chats')));
  assert.ok(existsSync(path.join(dir, '.agents/talimatlar.md')));
  assert.ok(!existsSync(path.join(dir, '.agents/instructions.md')));
}));

test('0.55.0 moves Turkish data paths to English and updates R33 audit.rules', () => withTmp((dir) => {
  mkdirSync(path.join(dir, '.agents/arsiv/v0.54.0'), { recursive: true });
  mkdirSync(path.join(dir, '.agents/arsiv/surumsuz'), { recursive: true });
  mkdirSync(path.join(dir, '.agents/rules'), { recursive: true });
  mkdirSync(path.join(dir, 'docs/sohbet'), { recursive: true });
  mkdirSync(path.join(dir, '.agentwork/sohbet'), { recursive: true });
  writeFileSync(path.join(dir, '.agents/talimatlar.md'), 'ledger-content\n');
  writeFileSync(path.join(dir, '.agents/dersler.md'), 'lesson-content\n');
  writeFileSync(path.join(dir, '.agents/ekosistem.json'), '{"ok":true}\n');
  writeFileSync(path.join(dir, '.agents/skill-tetik.json'), '{"sorular":[]}\n');
  writeFileSync(path.join(dir, '.agents/arsiv/v0.54.0/talimatlar.md'), 'arch-t\n');
  writeFileSync(path.join(dir, '.agents/arsiv/v0.54.0/isler.md'), 'arch-q\n');
  writeFileSync(path.join(dir, '.agents/arsiv/surumsuz/isler.md'), 'unrel-q\n');
  writeFileSync(path.join(dir, 'docs/sohbet/a.md'), 'chat-sum\n');
  writeFileSync(path.join(dir, '.agentwork/sohbet/a.md'), 'chat-dump\n');
  writeFileSync(path.join(dir, '.agents/rules/audit.rules'), 'R33\tFAIL\tpath-refs\tAGENTS.md\tdocs/sohbet/\tmsg\n');

  before({ target: dir, dryRun: false });
  after({ target: dir, dryRun: false });

  assert.equal(readFileSync(path.join(dir, '.agents/instructions.md'), 'utf8'), 'ledger-content\n');
  assert.equal(readFileSync(path.join(dir, '.agents/lessons.md'), 'utf8'), 'lesson-content\n');
  assert.equal(readFileSync(path.join(dir, '.agents/ecosystem.json'), 'utf8'), '{"ok":true}\n');
  assert.equal(readFileSync(path.join(dir, '.agents/skill-triggers.json'), 'utf8'), '{"sorular":[]}\n');
  assert.equal(readFileSync(path.join(dir, '.agents/archive/v0.54.0/instructions.md'), 'utf8'), 'arch-t\n');
  assert.equal(readFileSync(path.join(dir, '.agents/archive/v0.54.0/items.md'), 'utf8'), 'arch-q\n');
  assert.equal(readFileSync(path.join(dir, '.agents/archive/unreleased/items.md'), 'utf8'), 'unrel-q\n');
  assert.equal(readFileSync(path.join(dir, 'docs/chats/a.md'), 'utf8'), 'chat-sum\n');
  assert.equal(readFileSync(path.join(dir, '.agentwork/chats/a.md'), 'utf8'), 'chat-dump\n');
  assert.ok(!existsSync(path.join(dir, '.agents/talimatlar.md')));
  assert.ok(!existsSync(path.join(dir, '.agents/arsiv')));
  assert.match(readFileSync(path.join(dir, '.agents/rules/audit.rules'), 'utf8'), /docs\/chats\//);

  // Idempotent on second run
  assert.deepEqual(before({ target: dir, dryRun: false }), []);
  assert.deepEqual(after({ target: dir, dryRun: false }), []);
}));
