// memory-sink.mjs — tur notunu belleğe yazar: her zaman yerel JSONL, mem0 yapılandırıldıysa oraya da.
//
//   node scripts/kit.mjs memory-sink --message "<özet>" [--project <ad>] [--sha <kısa>] [--next "<sıradaki>"] [--state TAMAM]
//
// mem0 iki yoldan denenir: Zed ayarlarında `mem0-mcp` bağlam sunucusu varsa stdio üzerinden (anahtar bu koda
// girmez), yoksa MEM0_BASE_URL + MEM0_API_KEY ortamı. İkisi de yoksa yalnız yerel yazılır; hata üretmez.
// scripts/memory-sink.ps1 bu modüle devreden ince sarmalayıcıdır; checkpoint modülü doğrudan çağırır.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { isoLocal } from './util.mjs';

function zedSettings() {
  const appData = process.env.APPDATA;
  if (!appData) return null;
  const file = path.join(appData, 'Zed', 'settings.json');
  if (!existsSync(file)) return null;
  try { return JSON.parse(readFileSync(file, 'utf8').replace(/^﻿/, '')); } catch { return null; }
}

// Zed'de tanımlı mem0-mcp proxy'sine initialize + add_memory gönderir; başarıda true.
export function addViaMcp(text, metadata, settings = zedSettings()) {
  const srv = settings?.context_servers?.['mem0-mcp'];
  if (!srv?.command) return false;
  const lines = [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'memory-sink', version: '1' } } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'add_memory', arguments: { content: text, metadata } } },
  ].map((m) => JSON.stringify(m)).join('\n') + '\n';
  const r = spawnSync(String(srv.command), [].concat(srv.args ?? []).filter(Boolean).map(String),
    { input: lines, encoding: 'utf8', timeout: 30000, shell: process.platform === 'win32', windowsHide: true });
  const out = String(r.stdout ?? '');
  return r.error == null && /"id":\s*2/.test(out) && !out.includes('"error"');
}

async function addViaRest(text, metadata, log) {
  const base = process.env.MEM0_BASE_URL;
  const key = process.env.MEM0_API_KEY;
  if (!base?.trim() || !key?.trim()) {
    log('  mem0  : atlandı (Zed\\settings.json içinde mem0-mcp yok; MEM0_BASE_URL / MEM0_API_KEY de yok)');
    return;
  }
  try {
    const res = await fetch(base.replace(/\/+$/, '') + '/v1/memories/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Token ${key}` },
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
  const dir = path.join(root, '.zwork', 'memory');
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'notes.jsonl');
  appendFileSync(file, JSON.stringify(note) + '\r\n');
  log(`  bellek: ${file}`);

  let content = `[${project}] ${message}`;
  if (sha) content += ` (sha ${sha})`;
  if (next) content += ` · sıradaki: ${next}`;
  if (mcp(content, note)) { log('  mem0  : yazıldı (MCP: mem0-mcp)'); return; }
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
