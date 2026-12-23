// kit-server.mjs — Bu kiti MCP üzerinden yönetim için adaptör.
// Kural: kit.mjs tek kaynak; bu sunucu yalnız çağırır (ADR 0013, ADR 0015).
// Çalıştır: node mcp/kit-server.mjs   (stdio, newline-delimited JSON-RPC)
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { slugify } from '../scripts/lib/util.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const PROTOCOL = '2024-11-05'; // initialize ile bağlanan eski istemciler
// 2026-07-28: el sıkışma ve oturum yok; her istek sürümünü ve yeteneğini _meta içinde taşır.
const MODERN = ['2026-07-28'];
const M = 'io.modelcontextprotocol/';
const serverInfo = () => ({ name: 'kit-server', version: readText('.agents/VERSION').trim() || '0.0.0' });
const HOUR = 3600000;

// Tüm araçlar kitin tek giriş noktasını çağırır: node scripts/kit.mjs (ADR 0015, PowerShell gerekmez).
function runKit(args = [], timeout = 180000) {
  const cli = path.join(ROOT, 'scripts', 'kit.mjs');
  if (!existsSync(cli)) return { code: 1, out: 'scripts/kit.mjs yok' };
  const r = spawnSync(process.execPath, [cli, ...args.map(String)], { cwd: ROOT, encoding: 'utf8', timeout, windowsHide: true });
  return { code: r.status === null ? 1 : r.status, out: (r.stdout || '') + (r.stderr || '') };
}

// Yazma işlemleri için kütük: docs/team/mcp-ledger.json (yerel, gitignore)
function logWrite(tool, args, result) {
  try {
    const dir = path.join(ROOT, 'docs/team');
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    const file = path.join(dir, 'mcp-ledger.json');
    let list = [];
    if (existsSync(file)) {
      try {
        const prev = JSON.parse(readFileSync(file, 'utf8'));
        if (Array.isArray(prev)) list = prev;
      } catch {}
    }
    list.push({ at: new Date().toISOString(), tool, args, exit: result.code });
    writeFileSync(file, JSON.stringify(list.slice(-100), null, 2), 'utf8');
  } catch {}
}

function safeProjectPath(rel) {
  const p = path.resolve(ROOT, rel);
  const base = path.resolve(ROOT, 'projects');
  if (p !== base && !p.startsWith(base + path.sep)) return null;
  return p;
}

function tail(text, lines = 20) {
  const all = text.split(/\r?\n/).filter(Boolean);
  return all.slice(-lines).join('\n');
}

function readText(rel) {
  const p = path.join(ROOT, rel);
  return existsSync(p) ? readFileSync(p, 'utf8') : '';
}

function parseSkills() {
  const map = new Map();
  const rules = readText('.agents/rules/skills.rules');
  for (const line of rules.split(/\r?\n/)) {
    if (!line || line.trim().startsWith('#')) continue;
    const [slug, kind] = line.split('\t');
    if (slug && kind) map.set(slug.trim(), kind.trim());
  }
  const dir = path.join(ROOT, 'skills');
  const out = [];
  if (existsSync(dir)) {
    for (const d of readdirSync(dir, { withFileTypes: true })) {
      if (!d.isDirectory()) continue;
      const f = path.join(dir, d.name, 'SKILL.md');
      if (!existsSync(f)) continue;
      const txt = readFileSync(f, 'utf8');
      const m = txt.match(/^description:\s*(.+)$/m);
      out.push({
        name: d.name,
        kind: map.get(d.name) || 'undefined',
        description: m ? m[1].replace(/^"|"$/g, '').slice(0, 160) : '',
      });
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

function parseTeams() {
  const dir = path.join(ROOT, 'teams');
  const out = [];
  if (!existsSync(dir)) return out;
  for (const d of readdirSync(dir, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const f = path.join(dir, d.name, 'TEAM.md');
    if (!existsSync(f)) continue;
    const txt = readFileSync(f, 'utf8');
    const m = txt.match(/^description:\s*(.+)$/m);
    out.push({ name: d.name, description: m ? m[1].replace(/^"|"$/g, '').slice(0, 160) : '' });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

function platformHints() {
  const env = process.env;
  const markers = [];
  if (env.ZWORK_SKILL_SESSION_ID) markers.push('AutoClaw (ZWORK_SKILL_*)');
  if (env.CLAUDECODE) markers.push('Claude Code (CLAUDECODE)');
  if (env.CODEX_HOME) markers.push('Codex (CODEX_HOME)');
  if (env.COPILOT_HOME) markers.push('Copilot (COPILOT_HOME)');
  const home = process.env.USERPROFILE || '';
  const dirs = ['.codex', '.gemini', '.kiro', '.codebuddy', '.qoder', '.trae', '.antigravity', '.devin', '.grok', '.zcode', '.comate'];
  const present = dirs.filter((d) => home && existsSync(path.join(home, d)));
  const structure = ['AGENTS.md', 'CONTEXT.md', 'CHANGELOG.md', '.agents/VERSION', '.agents/rules/audit.rules', 'templates', 'scripts/kit.mjs', 'skills', 'teams', 'agent.config.json']
    .map((p) => ({ path: p, present: existsSync(path.join(ROOT, p)) }));
  return { markers, editorDirs: present, structure, agentsSkillsLink: existsSync(path.join(ROOT, '.agents/skills')) };
}

const TOOLS = [
  {
    name: 'kit_workflow_status',
    description: 'Kit kökündeki iş akışlarını listeler veya run kimliğiyle bir çalıştırmayı inceler. Salt okunur.',
    inputSchema: {
      type: 'object',
      properties: { run: { type: 'string', description: 'Çalıştırma kimliği (opsiyonel)' } },
      additionalProperties: false,
    },
    run: ({ run } = {}) => {
      if (run !== undefined && typeof run !== 'string') throw new Error('Geçersiz çalıştırma kimliği.');
      const args = run === undefined ? ['list'] : ['inspect', '--run=' + run];
      const result = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'workflow.mjs'), ...args], {
        cwd: ROOT, encoding: 'utf8', timeout: 5000, windowsHide: true,
      });
      if (result.status !== 0) throw new Error(result.stderr?.trim() || 'Çalıştırma durumu okunamadı.');
      return result.stdout.trim();
    },
  },
  {
    name: 'kit_status',
    description: 'Kitin sayıları (şablon, şema, skill, ekip, komut, kopya) ve sürümü. Salt okunur.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: () => runKit(['index', '--json']).out.trim(),
  },
  {
    name: 'kit_verify',
    description: 'Denetimi çalıştırır (verify -Strict) ve çıkış kodunu döndürür. 0 = yeşil.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: () => {
      const r = runKit(['verify', '--strict'], 300000);
      return `exit=${r.code}\n${tail(r.out, 12)}`;
    },
  },
  {
    name: 'kit_index_check',
    description: 'INDEX.md güncel mi (0 güncel, 1 bayat).',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: () => {
      const r = runKit(['index', '--check'], 120000);
      return `exit=${r.code}\n${tail(r.out, 4)}`;
    },
  },
  {
    name: 'kit_skills',
    description: 'Skill listesi: ad, tür (component|capability), açıklama.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: () => JSON.stringify(parseSkills(), null, 2),
  },
  {
    name: 'kit_teams',
    description: 'Ekip listesi ve açıklamaları.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: () => JSON.stringify(parseTeams(), null, 2),
  },
  {
    name: 'kit_bootstrap',
    description: 'Platform izleri + yapı öğelerinin var/yok durumu (açılış hizası).',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: () => JSON.stringify(platformHints(), null, 2),
  },
  {
    name: 'kit_init_project',
    description: 'Yeni proje açar (init-project, YAZMA). confirm:true zorunlu; bitince projede verify -Strict çalışır.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Proje adı' },
        path: { type: 'string', description: 'projects/ altında yol (opsiyonel)' },
        answers: { type: 'string', description: 'Repo içindeki cevap dosyası (opsiyonel, ör. .answers/project-x.json)' },
        confirm: { type: 'boolean', description: 'true olmadan yazmaz' },
      },
      required: ['name', 'confirm'],
      additionalProperties: false,
    },
    run: (args) => {
      if (args.confirm !== true) return 'RED: confirm:true gerekli (yazma aracı).';
      const name = String(args.name || '').trim();
      if (!name) return 'RED: name boş olamaz.';
      let rel = null;
      if (args.path) {
        const p = safeProjectPath(String(args.path));
        if (!p) return 'RED: yol projects/ dışında.';
        rel = path.relative(ROOT, p).replace(/\\/g, '/');
      }
      // MCP init cevap dosyasıyla tam (full) proje açar; kit.mjs init'in varsayılanı lite.
      // Yol verilmezse projects/<slug> (eski init-project.ps1 varsayılanı).
      if (!rel) rel = `projects/${slugify(name)}`;
      const created = path.join(ROOT, rel);
      const kitArgs = ['init', name, '--profile', 'full', '--non-interactive', '--path', created];
      if (args.answers) {
        const abs = path.resolve(ROOT, String(args.answers));
        if (!abs.startsWith(ROOT + path.sep) || !existsSync(abs)) return 'RED: cevap dosyası repo içinde ve var olmalı.';
        kitArgs.push('--answers', abs);
      }
      const r = runKit(kitArgs, 300000);
      logWrite('kit_init_project', { name, path: rel }, r);
      if (r.code !== 0) return `exit=${r.code}\n${tail(r.out, 15)}`;
      let verifyText = 'verify atlandı (yol okunamadı)';
      if (existsSync(created)) {
        const v = runKit(['verify', '--root', created, '--strict'], 300000);
        verifyText = `verify exit=${v.code}\n${tail(v.out, 8)}`;
      }
      return `exit=0\nyol=${rel}\n${verifyText}`;
    },
  },
  {
    name: 'kit_sync',
    description: 'Kit kökünü kopyalara taşır (sync-kit, YAZMA). confirm:true zorunlu.',
    inputSchema: {
      type: 'object',
      properties: {
        only: { type: 'string', description: 'Tek kopya (klasör adı)' },
        confirm: { type: 'boolean', description: 'true olmadan yazmaz' },
      },
      required: ['confirm'],
      additionalProperties: false,
    },
    run: (args) => {
      if (args.confirm !== true) return 'RED: confirm:true gerekli (yazma aracı).';
      const kitArgs = ['sync'];
      if (args.only) kitArgs.push('--only', String(args.only));
      const r = runKit(kitArgs, 300000);
      logWrite('kit_sync', { only: args.only || null }, r);
      return `exit=${r.code}\n${tail(r.out, 14)}`;
    },
  },
  {
    name: 'kit_index',
    description: 'INDEX.md üretir (YAZMA). confirm:true zorunlu; ardından güncellik kontrolü.',
    inputSchema: {
      type: 'object',
      properties: { confirm: { type: 'boolean', description: 'true olmadan yazmaz' } },
      required: ['confirm'],
      additionalProperties: false,
    },
    run: (args) => {
      if (args.confirm !== true) return 'RED: confirm:true gerekli (yazma aracı).';
      const w = runKit(['index'], 120000);
      logWrite('kit_index', {}, w);
      const c = runKit(['index', '--check'], 120000);
      return `write exit=${w.code}\ncheck exit=${c.code}\n${tail(w.out + c.out, 6)}`;
    },
  },
];

const RESOURCES = [
  { uri: 'kit://AGENTS.md', name: 'Sözleşme', mimeType: 'text/markdown', file: 'AGENTS.md' },
  { uri: 'kit://CONTEXT.md', name: 'Canlı durum', mimeType: 'text/markdown', file: 'CONTEXT.md' },
  { uri: 'kit://INDEX.md', name: 'Dizin', mimeType: 'text/markdown', file: 'INDEX.md' },
  { uri: 'kit://skills.rules', name: 'Skill türleri', mimeType: 'text/plain', file: '.agents/rules/skills.rules' },
];

// Yeni istemci her sonuçta resultType, listelerde ttlMs ve cacheScope bekler; eski istemciye eski biçim gider.
function send(id, modern, result, ttl) {
  const out = modern ? { resultType: 'complete', ...result, _meta: { [M + 'serverInfo']: serverInfo() }, ...(ttl === undefined ? {} : { ttlMs: ttl, cacheScope: 'private' }) } : result;
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result: out }) + '\n');
}

function replyError(id, code, message, data) {
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, error: { code, message, ...(data ? { data } : {}) } }) + '\n');
}

function handle(msg) {
  const { id, method, params } = msg;
  const meta = params?._meta ?? {};
  const wanted = meta[M + 'protocolVersion'];
  if (id === undefined || id === null) return; // bildirime yanıt verilmez
  const modern = wanted !== undefined || method === 'server/discover';
  if (modern) {
    const caps = meta[M + 'clientCapabilities'];
    if (typeof wanted !== 'string' || !caps || typeof caps !== 'object') return replyError(id, -32602, `_meta eksik: ${M}protocolVersion ve ${M}clientCapabilities zorunlu`);
    if (!MODERN.includes(wanted)) return replyError(id, -32022, 'Unsupported protocol version', { supported: MODERN, requested: wanted });
    if (method === 'server/discover') return send(id, true, { supportedVersions: MODERN, capabilities: { tools: {}, resources: {} } }, HOUR);
    if (method === 'initialize' || method === 'ping') return replyError(id, -32601, `bilinmeyen metod: ${method}`);
  }
  const reply = (rid, result, ttl) => send(rid, modern, result, ttl);
  if (method === 'initialize') {
    return reply(id, {
      protocolVersion: PROTOCOL,
      capabilities: { tools: {}, resources: {} },
      serverInfo: serverInfo(),
    });
  }
  if (method === 'ping') return reply(id, {});

  if (method === 'tools/list') {
    return reply(id, {
      tools: TOOLS.map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema })),
    }, HOUR);
  }
  if (method === 'tools/call') {
    const tool = TOOLS.find((t) => t.name === params?.name);
    if (!tool) return replyError(id, -32602, `bilinmeyen araç: ${params?.name}`);
    try {
      const text = tool.run(params?.arguments || {});
      return reply(id, { content: [{ type: 'text', text }], isError: false });
    } catch (e) {
      return reply(id, { content: [{ type: 'text', text: String(e?.message || e) }], isError: true });
    }
  }
  if (method === 'resources/list') {
    return reply(id, {
      resources: RESOURCES.filter((r) => existsSync(path.join(ROOT, r.file))).map(({ uri, name, mimeType }) => ({ uri, name, mimeType })),
    }, HOUR);
  }
  if (method === 'resources/read') {
    const r = RESOURCES.find((x) => x.uri === params?.uri);
    if (!r) return replyError(id, -32602, `bilinmeyen kaynak: ${params?.uri}`);
    return reply(id, { contents: [{ uri: r.uri, mimeType: r.mimeType, text: readText(r.file) }] }, 0);
  }

  replyError(id, -32601, `bilinmeyen metod: ${method}`);
}

let buf = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  buf += chunk;
  let idx;
  while ((idx = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, idx).trim();
    buf = buf.slice(idx + 1);
    if (!line) continue;
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      replyError(null, -32700, 'geçersiz JSON');
      continue;
    }
    handle(msg);
  }
});
