// memory-sink.mjs — tur notunu belleğe yazar: her zaman yerel JSONL (.agentwork/memory), mem0 bulunursa oraya da.
//
//   node scripts/keel.mjs memory-sink --message "<özet>" [--project <ad>] [--sha <kısa>] [--next "<sıradaki>"] [--state TAMAM]
//
// mem0 kurulmaz, yalnız bulunursa kullanılır (findMem0). Aranan yerler: ajan araçlarının MCP ayarları (Claude Code
// `.mcp.json` ve `~/.claude.json`, Kiro `.kiro/settings/mcp.json`, Antigravity/Gemini `~/.gemini/settings.json`,
// Codex `~/.codex/config.toml`, Zed `context_servers`) içinde adı mem0 geçen sunucu, ya da MEM0_API_KEY ortamı.
// Çağrılabilen stdio sunucusuna initialize + add_memory gönderilir (anahtar bu koda girmez); yoksa REST
// (MEM0_BASE_URL + MEM0_API_KEY). İkisi de yoksa yalnız yerel yazılır; hata üretmez.
// scripts/memory-sink.ps1 bu modüle devreden ince sarmalayıcıdır; checkpoint modülü doğrudan çağırır.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isoLocal } from './util.mjs';

const readJson = (file) => {
  try { return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')) : null; } catch { return null; }
};
const mem0Key = (obj) => Object.keys(obj ?? {}).find((k) => /mem0/i.test(k));

// Bulunan mem0 kaynakları. server: ilk çağrılabilen stdio tanımı ({ command, args, env }); rest: ortam anahtarı var mı.
export function findMem0({ root = process.cwd(), env = process.env, home = env.USERPROFILE || env.HOME || os.homedir() } = {}) {
  const sources = [];
  let server = null;
  const take = (label, servers) => {
    const key = mem0Key(servers);
    if (!key) return;
    sources.push(label);
    const def = servers[key];
    if (!server && def && typeof def === 'object' && def.command) server = { command: def.command, args: def.args ?? [], env: def.env ?? {} };
  };
  const appData = env.APPDATA;
  const files = [
    ['Claude Code (.mcp.json)', path.join(root, '.mcp.json'), 'mcpServers'],
    ['Claude Code (~/.claude.json)', home && path.join(home, '.claude.json'), 'mcpServers'],
    ['Kiro (.kiro/settings/mcp.json)', path.join(root, '.kiro/settings/mcp.json'), 'mcpServers'],
    ['Kiro (~/.kiro/settings/mcp.json)', home && path.join(home, '.kiro/settings/mcp.json'), 'mcpServers'],
    ['Antigravity/Gemini (~/.gemini/settings.json)', home && path.join(home, '.gemini/settings.json'), 'mcpServers'],
    ['Zed', appData ? path.join(appData, 'Zed', 'settings.json') : home && path.join(home, '.config/zed/settings.json'), 'context_servers'],
  ];
  for (const [label, file, field] of files) if (file) take(label, readJson(file)?.[field]);
  const codex = home && path.join(home, '.codex/config.toml');
  try { if (codex && existsSync(codex) && /^\s*\[mcp_servers\.[^\]]*mem0[^\]]*\]/im.test(readFileSync(codex, 'utf8'))) sources.push('Codex (~/.codex/config.toml)'); } catch { /* okunamadı */ }
  const rest = Boolean(String(env.MEM0_API_KEY ?? '').trim());
  if (rest) sources.push('MEM0_API_KEY');
  return { found: sources.length > 0, sources, server, rest };
}

// Bellek durumu tek satır: kurulum ve oturum açılışı gösterir. mem0 yoksa önerir, kurmaz.
export function memoryLine(m) {
  return m.found
    ? `Bellek: mem0 (${m.sources.join(', ')}) + yerel .agentwork/memory`
    : 'Bellek: yerel (.agentwork/memory). mem0 bulunamadı — öneri: mem0 MCP sunucusunu ajan aracının MCP ayarına ekle ya da MEM0_API_KEY tanımla (https://docs.mem0.ai); keel kurmaz';
}

// stdio mem0 sunucusuna initialize + add_memory gönderir; başarıda true. settings: eski Zed biçimi
// ({ context_servers: { 'mem0-mcp': {...} } }) ya da doğrudan sunucu tanımı; verilmezse findMem0 bulur.
export function addViaMcp(text, metadata, settings) {
  let srv;
  if (settings === undefined) srv = findMem0().server;
  else if (settings?.command) srv = settings;
  else srv = settings?.context_servers?.[mem0Key(settings?.context_servers)];
  if (!srv?.command) return false;
  const lines = [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'memory-sink', version: '1' } } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'add_memory', arguments: { content: text, metadata } } },
  ].map((m) => JSON.stringify(m)).join('\n') + '\n';
  const cmd = String(srv.command);
  const args = [].concat(srv.args ?? []).filter(Boolean).map(String);
  // Windows'ta shell:true argümanları escape'siz birleştirir; boşluklu mutlak .exe yolu kırılır.
  // .cmd/.bat/.ps1 ve PATH'teki çıplak isimler (npx, uvx) shell ister; .exe/doğrudan yol shell'siz koşar.
  const needsShell = process.platform === 'win32'
    && (/\.(cmd|bat|ps1)$/i.test(cmd) || (!/\.(exe|com)$/i.test(cmd) && !/[\\/]/.test(cmd)));
  const env = { ...process.env, ...(srv.env ?? {}) };
  const r = needsShell
    ? spawnSync([cmd, ...args.map((a) => (/\s/.test(a) ? `"${a.replace(/"/g, '""')}"` : a))].join(' '),
      { input: lines, encoding: 'utf8', timeout: 30000, shell: true, windowsHide: true, env })
    : spawnSync(cmd, args, { input: lines, encoding: 'utf8', timeout: 30000, windowsHide: true, env });
  const out = String(r.stdout ?? '');
  return r.error == null && /"id":\s*2/.test(out) && !out.includes('"error"');
}

async function addViaRest(text, metadata, log) {
  const base = process.env.MEM0_BASE_URL;
  const key = process.env.MEM0_API_KEY;
  if (!base?.trim() || !key?.trim()) {
    log('  mem0  : atlandı (çağrılabilen mem0 MCP sunucusu yok; MEM0_BASE_URL / MEM0_API_KEY de yok)');
    return;
  }
  try {
    const res = await fetch(base.replace(/\/+$/, '') + '/v1/memories/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Token ${key}` },
      // user_id eski adla kalır: mem0 kayıtları bu kimlikte (ADR 0032).
      body: JSON.stringify({ messages: [{ role: 'user', content: text }], user_id: 'agent-env-setup', metadata }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    log('  mem0  : yazıldı');
  } catch (e) {
    log(`  mem0  : atlandı (${e.message})`);
  }
}

export async function memorySink(root, { message, project = '', sha = '', next = '', state = 'TAMAM' }, log = console.log, { mcp = addViaMcp } = {}) {
  if (!message) throw new Error('--message gerekli');
  const note = { at: isoLocal(), project, state, sha, message, next };
  const dir = path.join(root, '.agentwork', 'memory');
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'notes.jsonl');
  appendFileSync(file, JSON.stringify(note) + '\r\n');
  log(`  bellek: ${file}`);

  let content = `[${project}] ${message}`;
  if (sha) content += ` (sha ${sha})`;
  if (next) content += ` · sıradaki: ${next}`;
  // Test koşusundaki deneme commit'i kullanıcının gerçek belleğine yazılmaz (node --test ortamı alt süreçlere geçer).
  if (mcp === addViaMcp && (process.env.KEEL_MEM0 === '0' || process.env.NODE_TEST_CONTEXT)) { log('  mem0  : atlandı (test ya da KEEL_MEM0=0)'); return; }
  if (mcp(content, note, findMem0({ root }).server ?? null)) { log('  mem0  : yazıldı (MCP)'); return; }
  await addViaRest(content, note, log);
}

export async function runMemorySinkCli(o) {
  const str = (v) => (v === undefined || v === true ? '' : String(v));
  try {
    await memorySink(o.root, { message: str(o.message), project: str(o.project), sha: str(o.sha), next: str(o.next), state: str(o.state) || 'TAMAM' });
    return 0;
  } catch (e) {
    console.error(`memory-sink: ${e.message}`);
    return 2;
  }
}
