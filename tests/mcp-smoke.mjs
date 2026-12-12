// mcp-smoke.mjs — MCP sunucusunun PowerShell yokken de anlamlı cevap verdiğini ölçer.
// Çalıştır: node tests/mcp-smoke.mjs        (çıkış 0 = geçti, 1 = kaldı)
// PowerShell YOKSA: araçlar boş dönmemeli; açık bir "PowerShell yok" mesajı vermeli ve
//                   kit_verify asgari ölçüme (scripts/handoff-check.mjs) düşmeli.
// PowerShell VARSA: kit_verify gerçek verify.ps1 sonucunu (exit=...) döndürmeli.
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const hasPS = ['pwsh', 'powershell'].some((b) => {
  const r = spawnSync(b, ['-NoProfile', '-Command', 'exit 0'], { encoding: 'utf8', timeout: 20000 });
  return !r.error && r.status === 0;
});

const child = spawn(process.execPath, [path.join(ROOT, 'mcp', 'kit-server.mjs')], { cwd: ROOT, stdio: ['pipe', 'pipe', 'pipe'] });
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
  console.log(`PowerShell: ${hasPS ? 'var' : 'YOK'}`);
  const init = await rpc('initialize', {});
  check(init.result?.serverInfo?.name === 'kit-server', 'initialize');
  const list = await rpc('tools/list', {});
  check((list.result?.tools || []).some((t) => t.name === 'kit_verify'), 'tools/list kit_verify içeriyor');

  const verify = await call('kit_verify');
  check(verify.trim().length > 0, 'kit_verify boş dönmüyor');
  const status = await call('kit_status');
  check(status.trim().length > 0, 'kit_status boş dönmüyor');
  const idx = await call('kit_index_check');
  check(idx.trim().length > 0, 'kit_index_check boş dönmüyor');

  if (!hasPS) {
    check(/PowerShell/i.test(verify) && /pwsh|powershell/i.test(verify), 'kit_verify: PowerShell yok mesajı açık');
    check(/handoff-check|asgari/i.test(verify), 'kit_verify: asgari ölçüme (handoff-check) düştü');
    check(/exit=0/.test(verify), 'kit_verify: asgari ölçüm yeşil (exit=0)');
    check(/PowerShell/i.test(status), 'kit_status: PowerShell yok mesajı açık');
  } else {
    check(/exit=\d+/.test(verify), 'kit_verify: gerçek verify çıkış kodu döndü');
  }
} catch (e) {
  failures.push(String(e.message || e));
  console.log('[FAIL] ' + (e.message || e));
} finally {
  child.kill();
}
console.log(failures.length ? `MCP SMOKE: ${failures.length} HATA` : 'MCP SMOKE: TAMAM');
process.exit(failures.length ? 1 : 0);
