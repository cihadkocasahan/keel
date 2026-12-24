// mcp-protocol.test.mjs — MCP sunucusu eski (initialize) ve yeni (2026-07-28, server/discover) istemciye aynı süreçte cevap verir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const M = 'io.modelcontextprotocol/';
const meta = (v = '2026-07-28') => ({ _meta: { [`${M}protocolVersion`]: v, [`${M}clientCapabilities`]: {} } });
function ask(...msgs) {
  const input = msgs.map((m) => JSON.stringify({ jsonrpc: '2.0', ...m })).join('\n') + '\n';
  const r = spawnSync(process.execPath, [path.join(keel, 'mcp/keel-server.mjs')], { cwd: keel, input, encoding: 'utf8', timeout: 30000 });
  assert.equal(r.status, 0, 'giriş kapanınca sunucu çıkar');
  return new Map(r.stdout.trim().split('\n').map((l) => JSON.parse(l)).map((m) => [m.id, m]));
}

test('eski istemci: initialize, bildirim, ping ve liste eski biçimde', () => {
  const r = ask({ id: 1, method: 'initialize', params: {} }, { method: 'notifications/initialized' }, { id: 2, method: 'ping' }, { id: 3, method: 'tools/list' }, { id: 4, method: 'yok' });
  assert.equal(r.size, 4);
  assert.equal(r.get(1).result.protocolVersion, '2024-11-05');
  assert.deepEqual(r.get(2).result, {});
  assert.deepEqual(Object.keys(r.get(3).result), ['tools'], 'yeni alanlar eski istemciye gitmez');
  assert.equal(r.get(4).error.code, -32601);
});

test('yeni istemci: discover, liste ve çağrı el sıkışmasız çalışır; sürüm ve _meta denetlenir', () => {
  const r = ask(
    { id: 1, method: 'server/discover', params: meta() },
    { id: 2, method: 'tools/list', params: meta() },
    { id: 3, method: 'tools/call', params: { name: 'keel_teams', arguments: {}, ...meta() } },
    { id: 4, method: 'tools/list', params: meta('1900-01-01') },
    { id: 5, method: 'server/discover' },
    { id: 6, method: 'resources/read', params: { uri: 'keel://AGENTS.md', ...meta() } },
    { id: 7, method: 'tools/call', params: { name: 'yok', ...meta() } },
  );
  const d = r.get(1).result;
  assert.deepEqual([d.resultType, d.supportedVersions, d.cacheScope, d._meta[`${M}serverInfo`].name], ['complete', ['2026-07-28'], 'private', 'keel-server']);
  assert.ok(r.get(2).result.tools.length > 5 && r.get(2).result.ttlMs > 0 && r.get(2).result.resultType === 'complete');
  assert.deepEqual([r.get(3).result.resultType, r.get(3).result.isError], ['complete', false]);
  assert.deepEqual(r.get(4).error.data, { supported: ['2026-07-28'], requested: '1900-01-01' });
  assert.equal(r.get(4).error.code, -32022);
  assert.equal(r.get(5).error.code, -32602);
  assert.match(r.get(6).result.contents[0].text, /AGENTS\.md/);
  assert.equal(r.get(7).error.code, -32602);
});
