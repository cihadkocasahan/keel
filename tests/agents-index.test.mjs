// agents-index.test.mjs — AGENTS.md kısa kural + skill dizini, ayrıntı skill'lerde (ADR 0019): dizindeki her
// skill projede ve Keel’de var, orkestratör yalnız var olan skill'e yönlendirir, full yükseltme dizinsiz AGENTS.md'yi söyler.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { planUpgrade } from '../scripts/lib/upgrade.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(p, 'utf8');
// Tablo satırlarında backtick içindeki skill adları (`session-openup` gibi; komut ve yol değil).
const skillNames = (text) => [...text.matchAll(/^\|[^|\n]*\|\s*([^|\n]+)\|/gm)]
  .flatMap((m) => [...m[1].matchAll(/`([a-z0-9-]+)`/g)].map((x) => x[1]));

function withTmp(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-idx-'));
  return Promise.resolve(fn(tmp)).finally(() => rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
}
function init(root, extra = []) {
  const r = spawnSync(process.execPath, [path.join(keel, 'scripts/keel.mjs'), 'init', 'Dizin', '--path', root, '--non-interactive', ...extra], { cwd: keel, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
}

process.env.KEEL_DELEGATED ??= '1'; // testler motor kökünü doğrudan çalıştırır (eski kit.mjs shim'i)
test('lite: AGENTS.md dizinindeki ve orkestratördeki her skill projede var; open akış satırını verir', () => withTmp((tmp) => {
  const root = path.join(tmp, 'p');
  init(root);
  const agents = read(path.join(root, 'AGENTS.md'));
  assert.ok(Buffer.byteLength(agents) < 7800, `lite AGENTS.md kısa kalmalı: ${Buffer.byteLength(agents)}`);
  const named = new Set([...skillNames(agents), ...skillNames(read(path.join(root, 'skills/keel-akis/SKILL.md')))]);
  for (const n of ['session-openup', 'checkpoint-commit', 'session-close', 'keel-upgrade', 'docs-sync', 'sprint-plan', 'dal-stratejisi', 'skill-uretici']) {
    assert.ok(named.has(n), `dizinde yok: ${n}`);
  }
  for (const n of named) assert.ok(existsSync(path.join(root, 'skills', n, 'SKILL.md')), `projede yok: skills/${n}`);
  assert.doesNotMatch(read(path.join(root, 'skills/keel-akis/SKILL.md')), /session-bootstrap|@profile/, 'full bölümü lite kopyada kalmaz');
  assert.match(read(path.join(root, 'skills/checkpoint-commit/SKILL.md')), /node \.agents\/bin\/keel\.mjs checkpoint/);
  const open = spawnSync(process.execPath, [path.join(root, '.agents/bin/keel.mjs'), 'open'], { cwd: root, encoding: 'utf8' });
  assert.match(open.stdout, /Akış: skills\/keel-akis\/SKILL\.md/);
}));

test('keel: AGENTS.md ve orkestratördeki her skill Keel’de var, AGENTS.md 16 KiB altında', () => {
  const agents = read(path.join(keel, 'AGENTS.md'));
  assert.ok(Buffer.byteLength(agents) < 16384);
  const named = new Set([...skillNames(agents), ...skillNames(read(path.join(keel, 'skills/keel-akis/SKILL.md'))),
    ...skillNames(read(path.join(keel, 'templates/project-agents.md')))]);
  assert.ok(named.size >= 10);
  for (const n of named) assert.ok(existsSync(path.join(keel, 'skills', n, 'SKILL.md')), `Keel’de yok: skills/${n}`);
});

test('full yükseltme: skill dizini olmayan AGENTS.md için manual satırı verir, dizinli olanda vermez', () => withTmp(async (tmp) => {
  const root = path.join(tmp, 'f');
  init(root, ['--profile', 'full']);
  const clean = await planUpgrade(keel, root, { git: false });
  assert.ok(!clean.manual.some((m) => m.path === 'AGENTS.md'), JSON.stringify(clean.manual));
  writeFileSync(path.join(root, 'AGENTS.md'), '# AGENTS.md — eski\n\n## 2. Değişmez kurallar\n');
  const old = await planUpgrade(keel, root, { git: false });
  assert.ok(old.manual.some((m) => m.path === 'AGENTS.md' && /ADR 0019/.test(m.reason)));
}));
