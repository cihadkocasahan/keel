// kesif.test.mjs — Q-011 repo taraması: kanıtlı öneri, capabilities.json kaydı, kuyruk dedup, çözüm.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanProject, runKesif } from '../scripts/lib/repo-scan.mjs';
import { loadCapabilities, pendingSuggestions } from '../scripts/lib/capabilities.mjs';
import { runAgentCli } from '../scripts/lib/agent.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(keel, 'scripts/keel.mjs');

function withTemp(fn) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'keel-kesif-'));
  try { return fn(dir); } finally { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
const write = (root, rel, text) => { const p = path.join(root, rel); mkdirSync(path.dirname(p), { recursive: true }); writeFileSync(p, text); };
const project = (root, { team = false, workflow = true } = {}) => {
  write(root, 'agent.config.json', JSON.stringify({ kind: 'project', profile: 'lite', keelVersion: '0.47.0' }));
  if (workflow) write(root, '.agents/project-workflow.json', JSON.stringify({
    schema: 1, stack: 'rust',
    team: team ? 'teams/x/TEAM.md' : '',
    roles: ['coordination', 'implementation', 'review'],
    gates: [{ id: 'review', stages: ['Review'], area: 'core', independent: true }],
  }));
};

process.env.KEEL_DELEGATED ??= '1'; // testler motor kökünü doğrudan çalıştırır (eski kit.mjs shim'i)
test('tarama: ekip yok + bağımsız inceleme → team önerisi, kanıtla', () => withTemp((root) => {
  project(root);
  const r = scanProject(root, { env: {} });
  const t = r.suggestions.find((s) => s.kind === 'team');
  assert.ok(t, 'team önerisi üretilmeli');
  assert.match(t.evidence, /team yok/);
  assert.match(t.cmd, /new-team/);
}));

test('tarama: ekip tanımlıysa team önerisi yok; workflow yoksa da yok', () => withTemp((root) => {
  project(root, { team: true });
  assert.equal(scanProject(root, { env: {} }).suggestions.filter((s) => s.kind === 'team').length, 0);
  const bare = mkdtempSync(path.join(os.tmpdir(), 'keel-kesif-'));
  try { assert.equal(scanProject(bare, { env: {} }).suggestions.length, 0, 'kanıtsız dizin sessiz'); }
  finally { rmSync(bare, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}));

test('tarama: alt ajan önerisi rol sözleşmesiyle gelir (builder varsayılanı, Q-087)', () => withTemp((root) => {
  project(root);
  mkdirSync(path.join(root, '.claude', 'agents'), { recursive: true });
  const a = scanProject(root, { env: {} }).suggestions.find((s) => s.kind === 'agent');
  assert.ok(a, 'agent önerisi üretilmeli');
  assert.match(a.cmd, /--role builder/);
  assert.match(a.why, /roles\/builder\.md/);
}));

test('runKesif: capabilities + kuyruk önerisi yazar, ikinci tarama dedup', () => withTemp((root) => {
  project(root);
  const r1 = runKesif(root, { keelVersion: '0.47.0', env: {} });
  assert.ok(r1.added.includes('team:' + path.basename(root)));
  const cap = loadCapabilities(root);
  assert.equal(cap.keelVersion, '0.47.0');
  assert.ok(cap.scannedAt);
  assert.ok(pendingSuggestions(root).some((e) => e.kind === 'team'));
  const q = readFileSync(path.join(root, '.agents/queue.md'), 'utf8');
  assert.match(q, /\[kesif\] team:/);
  assert.match(q, /kaynak: keşif|keşif/);
  const r2 = runKesif(root, { keelVersion: '0.47.0', env: {} });
  assert.equal(r2.added.length, 0, 'ikinci tarama yeni öneri üretmez');
  const q2 = readFileSync(path.join(root, '.agents/queue.md'), 'utf8');
  assert.equal((q2.match(/\[kesif\] team:/g) || []).length, 1, 'kuyrukta tek kayıt');
}));

test('çözüm: ekip tanımlanınca bekleyen team önerisi kapanır', () => withTemp((root) => {
  project(root);
  runKesif(root, { keelVersion: '0.47.0', env: {} });
  project(root, { team: true });
  runKesif(root, { keelVersion: '0.47.0', env: {} });
  const e = loadCapabilities(root).entries.find((x) => x.kind === 'team');
  assert.equal(e.status, 'kullanildi');
  assert.ok(e.lastUsed);
}));

test('agent new: .claude/agents dosyası + uretimde yetenek kaydı', () => withTemp((root) => {
  project(root);
  mkdirSync(path.join(root, '.claude'), { recursive: true });
  const logs = [];
  const code = runAgentCli({ root, args: ['new', 'kod-inceleyici', '--desc', 'diff inceler'], env: { CLAUDECODE: '1' }, log: (m) => logs.push(m), err: (m) => logs.push(m) });
  assert.equal(code, 0, logs.join('\n'));
  const f = path.join(root, '.claude/agents/kod-inceleyici.md');
  assert.ok(existsSync(f));
  const body = readFileSync(f, 'utf8');
  assert.match(body, /name: kod-inceleyici/);
  assert.match(body, /orchestration\.md/);
  const cap = loadCapabilities(root);
  const e = cap.entries.find((x) => x.kind === 'agent' && x.name === 'kod-inceleyici');
  assert.equal(e.status, 'uretimde');
}));

test('agent new: runtime bilinmiyorsa dosya yazmaz, öneri kaydı düşer', () => withTemp((root) => {
  project(root);
  const code = runAgentCli({ root, args: ['new', 'x'], env: {}, log: () => {}, err: () => {} });
  assert.equal(code, 0);
  assert.equal(existsSync(path.join(root, '.claude/agents/x.md')), false);
  const e = loadCapabilities(root).entries.find((x) => x.kind === 'agent');
  assert.equal(e.status, 'onerildi');
}));
