// mcp-smoke.mjs — MCP sunucusunun yalnız Node ile (PowerShell'siz) tam cevap verdiğini ölçer.
// Çalıştır: node tests/mcp-smoke.mjs        (çıkış 0 = geçti, 1 = kaldı)
// Araçlar keel.mjs'i çağırır: keel_verify gerçek denetimin çıkış kodunu, keel_status sayıları döndürür.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const child = spawn(process.execPath, [path.join(ROOT, 'mcp', 'keel-server.mjs')], { cwd: ROOT, stdio: ['pipe', 'pipe', 'pipe'] });
const pending = new Map();
let buf = '';
child.stdout.setEncoding('utf8');
child.stdout.on('data', (c) => {
  buf += c;
  let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i).trim();
    buf = buf.slice(i + 1);
    if (!line) continue;
    const msg = JSON.parse(line);
    if (pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  }
});
let nextId = 1;
const rpc = (method, params) => new Promise((resolve, reject) => {
  const id = nextId++;
  const t = setTimeout(() => reject(new Error(`zaman aşımı: ${method}`)), 120000);
  pending.set(id, (m) => { clearTimeout(t); resolve(m); });
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
});

const failures = [];
const check = (ok, label) => { console.log(`${ok ? '[PASS]' : '[FAIL]'} ${label}`); if (!ok) failures.push(label); };
const call = async (name, args = {}) => {
  const r = await rpc('tools/call', { name, arguments: args });
  return r.result?.content?.[0]?.text ?? '';
};

try {
  const init = await rpc('initialize', {});
  check(init.result?.serverInfo?.name === 'keel-server', 'initialize');
  const list = await rpc('tools/list', {});
  check((list.result?.tools || []).some((t) => t.name === 'keel_verify'), 'tools/list keel_verify içeriyor');

  const verify = await call('keel_verify');
  check(verify.trim().length > 0, 'keel_verify boş dönmüyor');
  const status = await call('keel_status');
  check(status.trim().length > 0, 'keel_status boş dönmüyor');
  const idx = await call('keel_index_check');
  check(idx.trim().length > 0, 'keel_index_check boş dönmüyor');

  check(/^exit=0/.test(verify), 'keel_verify: denetim yeşil (exit=0)');
  check(/"version"/.test(status) && /"skills"/.test(status), 'keel_status: sayılar JSON');
  check(/^exit=0/.test(idx), 'keel_index_check: INDEX güncel');
} catch (e) {
  failures.push(String(e.message || e));
  console.log('[FAIL] ' + (e.message || e));
} finally {
  child.kill();
}
console.log(failures.length ? `MCP SMOKE: ${failures.length} HATA` : 'MCP SMOKE: TAMAM');
process.exit(failures.length ? 1 : 0);
