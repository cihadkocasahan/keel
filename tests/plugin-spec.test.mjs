// plugin-spec.test.mjs — verify R39: Agent Plugins 1.1.0 paket uyumluluğu.
// plugin.json/mcp.json/hooks.json yapısal doğrulama; plugin.json yoksa sessiz.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { verify } from '../scripts/lib/verify.mjs';

const RULE = 'R39\tFAIL\tplugin-spec\t.\t\tAgent Plugins paketi spec disi.\n';
const V = 'https://agent-plugins.org/schemas/1.1.0';

function withTmp(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-pspec-'));
  return Promise.resolve(fn(tmp)).finally(() => rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
}
const put = (root, rel, data) => { const f = path.join(root, rel); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, typeof data === 'string' ? data : JSON.stringify(data, null, 2)); };
const setup = (root, files = {}) => { put(root, '.agents/rules/audit.rules', RULE); for (const [k, v] of Object.entries(files)) put(root, k, v); };
const findings = (root) => verify(root).findings.filter((f) => f.id === 'R39');
const sev = (root) => findings(root).map((f) => f.severity);

const goodPlugin = { $schema: `${V}/plugin.schema.json`, name: 'keel', version: '0.60.1' };
const goodMcp = { $schema: `${V}/mcp.schema.json`, mcpServers: { keel: { type: 'stdio', command: 'node', args: ['mcp/keel-server.mjs'] } } };

test('plugin.json yoksa sessiz; geçerli 1.1.0 paketi temiz', () => withTmp((root) => {
  setup(root);
  assert.deepEqual(findings(root), []);
  setup(root, { 'plugin.json': goodPlugin, 'mcp.json': goodMcp });
  assert.deepEqual(findings(root), []);
}));

test('fatal ihlaller FAIL: name yok/kötü, $schema yanlış, kapalı alan dışı', () => withTmp((root) => {
  setup(root, { 'plugin.json': { ...goodPlugin, name: 'My-Plugin' } });
  assert.ok(sev(root).includes('FAIL'));
  setup(root, { 'plugin.json': { name: 'keel' } });
  assert.ok(findings(root).some((f) => f.severity === 'FAIL' && f.message.includes('$schema')));
  setup(root, { 'plugin.json': { ...goodPlugin, bogus: 1 } });
  assert.ok(sev(root).includes('WARN'), 'bilinmeyen üst alan spec gereği fatal değil');
  setup(root, { 'plugin.json': { ...goodPlugin, author: { name: 'x', token: 's' } } });
  assert.ok(sev(root).includes('FAIL'), 'author kapalı küme');
}));

test('eski/bilinmeyen spec sürümü WARN; mcp/hooks sürüm uyumsuzluğu FAIL', () => withTmp((root) => {
  setup(root, { 'plugin.json': { ...goodPlugin, $schema: 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json' } });
  assert.deepEqual(sev(root), ['WARN']);
  setup(root, { 'plugin.json': goodPlugin, 'mcp.json': { ...goodMcp, $schema: 'https://agent-plugins.org/schemas/9.9.9/mcp.schema.json' } });
  assert.ok(findings(root).some((f) => f.severity === 'FAIL' && f.message.includes('aynı olmalı')));
}));

test('mcp sunucu ve hooks handler yapısı doğrulanır', () => withTmp((root) => {
  setup(root, {
    'plugin.json': goodPlugin,
    'mcp.json': { $schema: `${V}/mcp.schema.json`, mcpServers: { bad: { type: 'stdio', command: 'node', cwd: '../outside' } } },
    'hooks.json': { $schema: `${V}/hooks.schema.json`, hooks: { UserPromptSubmit: [{ command: 'node hook.js --flag' }] } },
  });
  const fs = findings(root);
  assert.ok(fs.some((f) => f.severity === 'FAIL' && f.message.includes('cwd')));
  assert.ok(fs.some((f) => f.severity === 'WARN' && f.message.includes('tek token')));
  setup(root, {
    'plugin.json': goodPlugin,
    'hooks.json': { $schema: `${V}/hooks.schema.json`, hooks: { Stop: [{ command: './hooks/stop', extra: 1 }] } },
  });
  assert.ok(findings(root).some((f) => f.severity === 'FAIL' && f.message.includes('kapalı alan')));
}));

test('plugin.json version .agents/VERSION ile uyumsuzsa WARN', () => withTmp((root) => {
  setup(root, { 'plugin.json': goodPlugin, '.agents/VERSION': '9.9.9' });
  assert.ok(findings(root).some((f) => f.severity === 'WARN' && f.message.includes('VERSION')));
}));
