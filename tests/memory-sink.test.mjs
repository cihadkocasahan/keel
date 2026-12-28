// memory-sink.test.mjs — tur notu: yerel JSONL her zaman, mem0 MCP üzerinden ya da atlanır.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { addViaMcp, findMem0, memoryLine, memorySink } from '../scripts/lib/memory-sink.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function withTemp(fn) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'keel-mem-'));
  return Promise.resolve(fn(dir)).finally(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
}

process.env.KEEL_DELEGATED ??= '1'; // testler motor kökünü doğrudan çalıştırır (eski kit.mjs shim'i)
test('yerel not her zaman yazılır; MCP başarılıysa REST denenmez', () => withTemp(async (root) => {
  const lines = [];
  const calls = [];
  await memorySink(root, { message: 'özet ğüş', project: 'p', sha: 'abc', next: 'test' }, (s) => lines.push(s),
    { mcp: (text, meta) => { calls.push([text, meta]); return true; } });
  const raw = readFileSync(path.join(root, '.agentwork/memory/notes.jsonl'), 'utf8');
  assert.ok(raw.endsWith('\r\n'));
  const note = JSON.parse(raw.trim());
  assert.equal(note.message, 'özet ğüş');
  assert.equal(note.state, 'TAMAM');
  assert.equal(calls[0][0], '[p] özet ğüş (sha abc) · sıradaki: test');
  assert.ok(lines.some((l) => /mem0  : yazıldı \(MCP/.test(l)));
}));

test('MCP ve ortam yoksa mem0 atlanır, hata üretmez; mesajsız çağrı reddedilir', () => withTemp(async (root) => {
  const saved = { b: process.env.MEM0_BASE_URL, k: process.env.MEM0_API_KEY };
  delete process.env.MEM0_BASE_URL; delete process.env.MEM0_API_KEY;
  try {
    const lines = [];
    await memorySink(root, { message: 'x' }, (s) => lines.push(s), { mcp: () => false });
    assert.ok(lines.some((l) => /mem0  : atlandı/.test(l)));
    await assert.rejects(memorySink(root, { message: '' }, () => {}), /--message/);
  } finally {
    if (saved.b !== undefined) process.env.MEM0_BASE_URL = saved.b;
    if (saved.k !== undefined) process.env.MEM0_API_KEY = saved.k;
  }
}));

test('addViaMcp: stdio sunucusu id 2 yanıtı verirse başarılı, hata verirse değil', () => withTemp((dir) => {
  const ok = path.join(dir, 'ok.mjs');
  writeFileSync(ok, "process.stdin.resume(); process.stdin.on('end', () => console.log(JSON.stringify({ jsonrpc: '2.0', id: 2, result: {} })));\n");
  const bad = path.join(dir, 'bad.mjs');
  writeFileSync(bad, "process.stdin.resume(); process.stdin.on('end', () => console.log(JSON.stringify({ jsonrpc: '2.0', id: 2, error: { code: 1 } })));\n");
  const srv = (file) => ({ context_servers: { 'mem0-mcp': { command: process.execPath, args: [file] } } });
  assert.equal(addViaMcp('t', {}, srv(ok)), true);
  assert.equal(addViaMcp('t', {}, srv(bad)), false);
  assert.equal(addViaMcp('t', {}, null), false);
}));

test('keel.mjs memory-sink: CLI yerel notu yazar', () => withTemp((root) => {
  const r = spawnSync(process.execPath, [path.join(keel, 'scripts/keel.mjs'), 'memory-sink', '--root', root, '--message', 'cli notu'],
    { encoding: 'utf8', env: { ...process.env, APPDATA: '', MEM0_BASE_URL: '', MEM0_API_KEY: '' } });
  assert.equal(r.status, 0, r.stderr);
  assert.match(readFileSync(path.join(root, '.agentwork/memory/notes.jsonl'), 'utf8'), /"message":"cli notu"/);
}));

test('findMem0: ajan aracının MCP ayarındaki mem0 sunucusunu bulur, yoksa yerel bellek önerir', () => withTemp((dir) => {
  const home = path.join(dir, 'home'), root = path.join(dir, 'p');
  mkdirSync(home, { recursive: true }); mkdirSync(root, { recursive: true });
  const env = { HOME: home, USERPROFILE: home };
  let m = findMem0({ root, env, home });
  assert.equal(m.found, false);
  assert.match(memoryLine(m), /mem0 bulunamadı — öneri/);
  writeFileSync(path.join(root, '.mcp.json'), JSON.stringify({ mcpServers: { 'mem0-memory': { command: 'node', args: ['x.mjs'] } } }));
  mkdirSync(path.join(home, '.codex'), { recursive: true });
  writeFileSync(path.join(home, '.codex/config.toml'), '[mcp_servers.mem0]\ncommand = "npx"\n');
  m = findMem0({ root, env: { ...env, MEM0_API_KEY: 'k' }, home });
  assert.equal(m.found, true);
  assert.deepEqual(m.server, { command: 'node', args: ['x.mjs'], env: {} });
  assert.deepEqual(m.sources, ['Claude Code (.mcp.json)', 'Codex (~/.codex/config.toml)', 'MEM0_API_KEY']);
  assert.match(memoryLine(m), /^Bellek: mem0 \(/);
}));
