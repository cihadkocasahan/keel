// keel-server.mjs — Bu Keel’i MCP üzerinden yönetim için adaptör.
// Kural: keel.mjs tek kaynak; bu sunucu yalnız çağırır (ADR 0013, ADR 0015).
// Çalıştır: node mcp/keel-server.mjs   (stdio, newline-delimited JSON-RPC)
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { slugify } from '../scripts/lib/util.mjs';
import { listWorkspaces, resolveWorkspace } from '../scripts/lib/harness.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const PROTOCOL = '2024-11-05'; // initialize ile bağlanan eski istemciler
// 2026-07-28: el sıkışma ve oturum yok; her istek sürümünü ve yeteneğini _meta içinde taşır.
const MODERN = ['2026-07-28'];
const M = 'io.modelcontextprotocol/';
const serverInfo = () => ({ name: 'keel-server', version: readText('.agents/VERSION').trim() || '0.0.0' });
const HOUR = 3600000;

// Tüm araçlar Keel’in tek giriş noktasını çağırır: node scripts/keel.mjs (ADR 0015, PowerShell gerekmez).
function runKeel(args = [], timeout = 180000, cwd = ROOT) {
  const cli = path.join(ROOT, 'scripts', 'keel.mjs');
  if (!existsSync(cli)) return { code: 1, out: 'scripts/keel.mjs yok' };
  const r = spawnSync(process.execPath, [cli, ...args.map(String)], { cwd, encoding: 'utf8', timeout, windowsHide: true });
  if (r.status === null) {
    // Zaman aşımı ya da sinyal: çıkış kodu değil, açık hata zarfı döndür (sessiz code:1 yerine).
    return { code: 124, out: `keel.mjs ${args.join(' ')} ${Math.round(timeout / 1000)} sn içinde bitmedi${r.signal ? ` (sinyal: ${r.signal})` : ''} — zaman aşımı` };
  }
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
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
  const home = os.homedir() || '';
  const dirs = ['.codex', '.gemini', '.kiro', '.codebuddy', '.qoder', '.trae', '.antigravity', '.devin', '.grok', '.zcode', '.comate'];
  const present = dirs.filter((d) => home && existsSync(path.join(home, d)));
  const structure = ['AGENTS.md', 'CONTEXT.md', 'CHANGELOG.md', '.agents/VERSION', '.agents/rules/audit.rules', 'templates', 'scripts/keel.mjs', 'skills', 'teams', 'agent.config.json']
    .map((p) => ({ path: p, present: existsSync(path.join(ROOT, p)) }));
  return { markers, editorDirs: present, structure, agentsSkillsLink: existsSync(path.join(ROOT, '.agents/skills')) };
}

const TOOLS = [
  {
    name: 'keel_workflow_status',
    description: 'Keel kökündeki iş akışlarını listeler veya run kimliğiyle bir çalıştırmayı inceler. Salt okunur.',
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
    name: 'keel_status',
    description: 'Keel’in sayıları (şablon, şema, skill, ekip, komut, kopya) ve sürümü. Salt okunur.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: () => runKeel(['index', '--json']).out.trim(),
  },
  {
    name: 'keel_verify',
    description: 'Denetimi çalıştırır (verify -Strict) ve çıkış kodunu döndürür. 0 = yeşil. Opsiyonel cwd ile hedef harness projesini denetler.',
    inputSchema: {
      type: 'object',
      properties: { cwd: { type: 'string', description: 'Hedef proje klasörü (opsiyonel)' } },
      additionalProperties: false,
    },
    run: ({ cwd } = {}) => {
      const args = ['verify', '--strict'];
      if (cwd) args.push('--root', path.resolve(String(cwd)));
      const r = runKeel(args, 300000, cwd ? path.resolve(String(cwd)) : ROOT);
      return `exit=${r.code}\n${tail(r.out, 12)}`;
    },
  },
  {
    name: 'keel_index_check',
    description: 'INDEX.md güncel mi (0 güncel, 1 bayat).',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: () => {
      const r = runKeel(['index', '--check'], 120000);
      return `exit=${r.code}\n${tail(r.out, 4)}`;
    },
  },
  {
    name: 'keel_skills',
    description: 'Skill listesi: ad, tür (component|capability), açıklama.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: () => JSON.stringify(parseSkills(), null, 2),
  },
  {
    name: 'keel_teams',
    description: 'Ekip listesi ve açıklamaları.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: () => JSON.stringify(parseTeams(), null, 2),
  },
  {
    name: 'keel_open',
    description: 'Session opening report (identity, stack, matching skills, lock, verify, queue, next step). Read-only. Supports optional cwd for harness workspaces.',
    inputSchema: {
      type: 'object',
      properties: {
        task: { type: 'string', description: 'Optional task description for skill matching' },
        cwd: { type: 'string', description: 'Target project directory (optional)' },
      },
      additionalProperties: false,
    },
    run: ({ task, cwd } = {}) => {
      const args = ['open'];
      if (cwd) args.push('--root', path.resolve(String(cwd)));
      if (task) args.push('--task', String(task));
      const r = runKeel(args, 120000, cwd ? path.resolve(String(cwd)) : ROOT);
      return r.out.trim();
    },
  },
  {
    name: 'keel_queue',
    description: 'Lists the active work item and prioritized queue. Read-only. Supports optional cwd for harness workspaces.',
    inputSchema: {
      type: 'object',
      properties: {
        json: { type: 'boolean', description: 'Return JSON output' },
        cwd: { type: 'string', description: 'Target project directory (optional)' },
      },
      additionalProperties: false,
    },
    run: ({ json, cwd } = {}) => {
      const args = ['queue', 'list'];
      if (cwd) args.push('--root', path.resolve(String(cwd)));
      if (json === true) args.push('--json');
      return runKeel(args, 60000, cwd ? path.resolve(String(cwd)) : ROOT).out.trim();
    },
  },
  {
    name: 'keel_step_check',
    description: 'Checks step/selection/evidence compliance (step check). Read-only. Supports optional cwd for harness workspaces.',
    inputSchema: {
      type: 'object',
      properties: { cwd: { type: 'string', description: 'Target project directory (optional)' } },
      additionalProperties: false,
    },
    run: ({ cwd } = {}) => {
      const args = ['step', 'check'];
      if (cwd) args.push('--root', path.resolve(String(cwd)));
      const r = runKeel(args, 120000, cwd ? path.resolve(String(cwd)) : ROOT);
      return `exit=${r.code}\n${r.out.trim()}`;
    },
  },
  {
    name: 'keel_workspaces',
    description: 'Lists all Keel harness workspaces registered on this machine (thin & attached). Read-only.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: () => JSON.stringify(listWorkspaces(), null, 2),
  },
  {
    name: 'keel_workspace_info',
    description: 'Resolves harness workspace metadata (mode, projectRoot, stateRoot, docsRoot, contextFile) for a given directory. Read-only.',
    inputSchema: {
      type: 'object',
      properties: { cwd: { type: 'string', description: 'Directory to resolve' } },
      required: ['cwd'],
      additionalProperties: false,
    },
    run: ({ cwd }) => JSON.stringify(resolveWorkspace(path.resolve(String(cwd))), null, 2),
  },
  {
    name: 'keel_bootstrap',
    description: 'Platform izleri + yapı öğelerinin var/yok durumu (açılış hizası).',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: () => JSON.stringify(platformHints(), null, 2),
  },
  {
    name: 'keel_init_project',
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
      // MCP init cevap dosyasıyla tam (full) proje açar; keel.mjs init'in varsayılanı lite.
      // Yol verilmezse projects/<slug> (eski init-project.ps1 varsayılanı).
      if (!rel) rel = `projects/${slugify(name)}`;
      const created = path.join(ROOT, rel);
      const keelArgs = ['init', name, '--profile', 'full', '--non-interactive', '--path', created];
      if (args.answers) {
        const abs = path.resolve(ROOT, String(args.answers));
        if (!abs.startsWith(ROOT + path.sep) || !existsSync(abs)) return 'RED: cevap dosyası repo içinde ve var olmalı.';
        keelArgs.push('--answers', abs);
      }
      const r = runKeel(keelArgs, 300000);
      logWrite('keel_init_project', { name, path: rel }, r);
      if (r.code !== 0) return `exit=${r.code}\n${tail(r.out, 15)}`;
      let verifyText = 'verify atlandı (yol okunamadı)';
      if (existsSync(created)) {
        const v = runKeel(['verify', '--root', created, '--strict'], 300000);
        verifyText = `verify exit=${v.code}\n${tail(v.out, 8)}`;
      }
      return `exit=0\nyol=${rel}\n${verifyText}`;
    },
  },
  {
    name: 'keel_sync',
    description: 'Keel kökünü kopyalara taşır (sync-keel, YAZMA). confirm:true zorunlu.',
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
      const keelArgs = ['sync'];
      if (args.only) keelArgs.push('--only', String(args.only));
      const r = runKeel(keelArgs, 300000);
      logWrite('keel_sync', { only: args.only || null }, r);
      return `exit=${r.code}\n${tail(r.out, 14)}`;
    },
  },
  {
    name: 'keel_index',
    description: 'INDEX.md üretir (YAZMA). confirm:true zorunlu; ardından güncellik kontrolü.',
    inputSchema: {
      type: 'object',
      properties: { confirm: { type: 'boolean', description: 'true olmadan yazmaz' } },
      required: ['confirm'],
      additionalProperties: false,
    },
    run: (args) => {
      if (args.confirm !== true) return 'RED: confirm:true gerekli (yazma aracı).';
      const w = runKeel(['index'], 120000);
      logWrite('keel_index', {}, w);
      const c = runKeel(['index', '--check'], 120000);
      return `write exit=${w.code}\ncheck exit=${c.code}\n${tail(w.out + c.out, 6)}`;
    },
  },
];

const RESOURCES = [
  { uri: 'keel://AGENTS.md', name: 'Sözleşme', mimeType: 'text/markdown', file: 'AGENTS.md' },
  { uri: 'keel://CONTEXT.md', name: 'Canlı durum', mimeType: 'text/markdown', file: 'CONTEXT.md' },
  { uri: 'keel://INDEX.md', name: 'Dizin', mimeType: 'text/markdown', file: 'INDEX.md' },
  { uri: 'keel://skills.rules', name: 'Skill türleri', mimeType: 'text/plain', file: '.agents/rules/skills.rules' },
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
