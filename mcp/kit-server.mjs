// kit-server.mjs — Bu kiti MCP üzerinden yönetim için salt-okunur adaptör.
// Kural: scriptler tek kaynak; bu sunucu yalnız çağırır (ADR 0013).
// Çalıştır: node mcp/kit-server.mjs   (stdio, newline-delimited JSON-RPC)
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const PROTOCOL = '2024-11-05';

// PowerShell ikilisini bulur: Windows'ta önce `powershell` (5.1), diğer sistemlerde önce `pwsh`.
// Hiçbiri yoksa null döner; çağıran taraf açık mesaj verir (sessiz boş çıktı yok).
let psBin;
function psBinary() {
  if (psBin !== undefined) return psBin;
  psBin = null;
  const candidates = process.platform === 'win32' ? ['powershell', 'pwsh'] : ['pwsh', 'powershell'];
  for (const c of candidates) {
    const r = spawnSync(c, ['-NoProfile', '-Command', 'exit 0'], { encoding: 'utf8', timeout: 20000, windowsHide: true });
    if (!r.error && r.status === 0) { psBin = c; break; }
  }
  return psBin;
}

const NO_PS = 'PowerShell (pwsh/powershell) bulunamadı; bu araç .ps1 betiğine dayanır. '
  + 'Kur: https://learn.microsoft.com/powershell/scripting/install/installing-powershell — '
  + 'ya da asgari ölçüm için: node scripts/handoff-check.mjs';

function runPS(script, args = [], timeout = 180000) {
  const file = path.join(ROOT, 'scripts', script);
  if (!existsSync(file)) return { code: 1, out: `script yok: ${script}` };
  const bin = psBinary();
  if (!bin) return { code: 127, out: NO_PS };
  // Çıktıyı UTF-8'e sabitle: aksi halde Türkçe karakterler bozulur.
  const q = `'${file.replace(/'/g, "''")}'`;
  const quoted = args.map((a) => (/\s/.test(String(a)) ? `'${String(a).replace(/'/g, "''")}'` : String(a)));
  const command = `[Console]::OutputEncoding=[System.Text.Encoding]::UTF8; & ${q} ${quoted.join(' ')}`.trim();
  const r = spawnSync(bin, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', command], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout,
    windowsHide: true,
  });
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
  const structure = ['AGENTS.md', 'CONTEXT.md', 'CHANGELOG.md', '.agents/VERSION', '.agents/rules/audit.rules', 'templates', 'scripts/verify.ps1', 'skills', 'teams', 'agent.config.json']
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
    run: () => runPS('index.ps1', ['-Json']).out.trim(),
  },
  {
    name: 'kit_verify',
    description: 'Denetimi çalıştırır (verify -Strict) ve çıkış kodunu döndürür. 0 = yeşil.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: () => {
      const r = runPS('verify.ps1', ['-Strict'], 300000);
      if (r.code === 127) {
        // PowerShell yok: asgari ölçüme düş (placeholder, boş zorunlu blok, devir tutarlılığı).
        const m = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'handoff-check.mjs')], {
          cwd: ROOT, encoding: 'utf8', timeout: 60000,
        });
        const out = (m.stdout || '') + (m.stderr || '');
        return `exit=${m.status === null ? 1 : m.status}\n${NO_PS}\n`
          + `ASGARİ ÖLÇÜM (handoff-check.mjs) — tam denetim DEĞİL:\n${tail(out, 12)}`;
      }
      return `exit=${r.code}\n${tail(r.out, 12)}`;
    },
  },
  {
    name: 'kit_index_check',
    description: 'INDEX.md güncel mi (0 güncel, 1 bayat).',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: () => {
      const r = runPS('index.ps1', ['-Check'], 120000);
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
      // MCP init cevap dosyasıyla tam (full) proje açar; init-project'in varsayılanı lite.
      const psArgs = ['-Name', name, '-Profile', 'full', '-NonInteractive'];
      if (rel) psArgs.push('-Path', rel);
      if (args.answers) {
        const abs = path.resolve(ROOT, String(args.answers));
        if (!abs.startsWith(ROOT + path.sep) || !existsSync(abs)) return 'RED: cevap dosyası repo içinde ve var olmalı.';
        psArgs.push('-Answers', path.relative(ROOT, abs).replace(/\\/g, '/'));
      }
      const r = runPS('init-project.ps1', psArgs, 300000);
      logWrite('kit_init_project', { name, path: rel }, r);
      if (r.code !== 0) return `exit=${r.code}\n${tail(r.out, 15)}`;
      const m = r.out.match(/\[proje\]\s*(.+)/i);
      const created = m ? m[1].trim() : rel;
      let verifyText = 'verify atlandı (yol okunamadı)';
      if (created && existsSync(created)) {
        const v = runPS('verify.ps1', ['-Root', created, '-Strict'], 300000);
        verifyText = `verify exit=${v.code}\n${tail(v.out, 8)}`;
      }
      return `exit=0\nyol=${created || '(bilinmiyor)'}\n${verifyText}`;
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
      const psArgs = [];
      if (args.only) psArgs.push('-Only', String(args.only));
      const r = runPS('sync-kit.ps1', psArgs, 300000);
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
      const w = runPS('index.ps1', [], 120000);
      logWrite('kit_index', {}, w);
      const c = runPS('index.ps1', ['-Check'], 120000);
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

function reply(id, result) {
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\n');
}

function replyError(id, code, message) {
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } }) + '\n');
}

function handle(msg) {
  const { id, method, params } = msg;
  if (method === 'initialize') {
    return reply(id, {
      protocolVersion: PROTOCOL,
      capabilities: { tools: {}, resources: {} },
      serverInfo: { name: 'kit-server', version: readText('.agents/VERSION').trim() || '0.0.0' },
    });
  }
  if (method === 'notifications/initialized') return;
  if (method === 'ping') return reply(id, {});

  if (method === 'tools/list') {
    return reply(id, {
      tools: TOOLS.map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema })),
    });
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
    });
  }
  if (method === 'resources/read') {
    const r = RESOURCES.find((x) => x.uri === params?.uri);
    if (!r) return replyError(id, -32602, `bilinmeyen kaynak: ${params?.uri}`);
    return reply(id, { contents: [{ uri: r.uri, mimeType: r.mimeType, text: readText(r.file) }] });
  }

  if (id !== undefined && id !== null) replyError(id, -32601, `bilinmeyen metod: ${method}`);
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
