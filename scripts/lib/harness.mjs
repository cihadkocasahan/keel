// harness.mjs — Keel Installed CLI / Harness katmanı (thin & attached kipleri).
//
// Üç kök ayrımı:
//   engineRoot  = kurulu keel paketinin kendi dizini (read-only, release ile güncellenir)
//   stateRoot   = ~/.keel/workspaces/<id>/ (süreç kayıtları: sessions, queue, instructions, lessons, chats, graph, locks)
//   projectRoot = hedef ürün klasörü (thin: keel.json + kısa AGENTS.md + CONTEXT.md + docs/; attached: SIFIR dosya)
//
// Eski lite/full projeler (agent.config.json var, keel.json yok ve registry'de attached/thin değil) %100 korunur:
// onlar için stateRoot === projectRoot ve docsRoot === projectRoot döner.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isKeelRoot, isoLocal, keelVersionAt, normalizeCard, pythonwAvailable, readText, slugify, today, versionNewer, wscriptAvailable, writeAtomic } from './util.mjs';
import { readLock } from './lock.mjs';
import { sameContent } from './manifest.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ENGINE_ROOT = path.resolve(__dirname, '../..');
export const KEEL_MANIFEST = 'keel.json';
export const HOOK_MARKER = '# keel-managed-hook';
const HOOK_NAMES = ['pre-commit', 'commit-msg', 'pre-push'];

// Süreç/state dosyaları: migrate sırasında projectRoot/.agents → stateRoot/.agents taşınır.
const STATE_AGENT_ENTRIES = [
  'queue.md', 'instructions.md', 'talimatlar.md', 'lessons.md', 'dersler.md',
  'sessions.json', 'sessions', 'claims.md', 'logs', 'sprints.json',
  'capabilities.json', 'toolbox.json', 'graph.json', 'archive', 'arsiv',
  'tasks', 'encoding-baseline.json', 'project-workflow.json',
  'user-profile.md', 'verify.ignore', 'ecosystem.json', 'skill-triggers.json',
];

const normPath = (p) => {
  let abs = path.resolve(p);
  try {
    abs = (realpathSync.native || realpathSync)(abs);
  } catch { /* yol henüz yoksa path.resolve ile devam */ }
  return process.platform === 'win32' ? abs.toLowerCase() : abs;
};

export function stateHome(env = process.env) {
  if (env.KEEL_STATE_DIR) return path.resolve(env.KEEL_STATE_DIR);
  const home = env.USERPROFILE || env.HOME || os.homedir();
  return path.join(home, '.keel');
}

export const registryPath = (env = process.env) => path.join(stateHome(env), 'registry.json');
export const workspacesDir = (env = process.env) => path.join(stateHome(env), 'workspaces');

// Makine ayarı `chatHooks`: setup sorar, settings.json'a yazar. Opt-in'dir: dosya yoksa,
// alan yoksa ya da false ise sohbet hook'ları kurulmaz (sökülür bile).
export function chatHooksEnabled(env = process.env) {
  const f = path.join(stateHome(env), 'settings.json');
  if (!existsSync(f)) return false;
  try { return JSON.parse(readText(f))?.chatHooks === true; } catch { return false; }
}

// Döngüsel import olmadan pack kökü çözümleme: doğrudan yol -> ~/.keel/packs/<id> -> ENGINE_ROOT/packs/<id>
export function resolvePackDir(ref, env = process.env) {
  if (!ref) return null;
  const raw = String(ref).trim();
  if (!raw) return null;
  for (const dir of [path.resolve(raw), path.join(stateHome(env), 'packs', raw), path.join(ENGINE_ROOT, 'packs', raw)]) {
    if (existsSync(path.join(dir, 'pack.json'))) return dir;
  }
  return null;
}

export function readRegistry(env = process.env) {
  const f = registryPath(env);
  if (!existsSync(f)) return { schema: 1, workspaces: {} };
  try {
    const parsed = JSON.parse(readText(f));
    if (parsed && typeof parsed === 'object' && parsed.workspaces && typeof parsed.workspaces === 'object') {
      return { schema: 1, workspaces: parsed.workspaces };
    }
  } catch { /* bozuksa boş başla */ }
  return { schema: 1, workspaces: {} };
}

export function writeRegistry(reg, env = process.env) {
  const f = registryPath(env);
  mkdirSync(path.dirname(f), { recursive: true });
  writeAtomic(f, JSON.stringify({ schema: 1, workspaces: reg.workspaces ?? {} }, null, 2) + '\n');
}

function readJsonSafe(file) {
  if (!existsSync(file)) return null;
  try { return JSON.parse(readText(file)); } catch { return null; }
}

// profile=full projeler de scripts/keel.mjs + payload/payload.json taşır; yalnız kind !== 'project' olanlar gerçek Keel köküdür.
function isTrueKeelRepo(dir) {
  if (!isKeelRoot(dir)) return false;
  const card = normalizeCard(readJsonSafe(path.join(dir, 'agent.config.json')));
  return card?.kind !== 'project';
}

function gitTop(dir) {
  const r = spawnSync('git', ['-C', dir, 'rev-parse', '--show-toplevel'], { encoding: 'utf8', windowsHide: true });
  return r.status === 0 && r.stdout.trim() ? path.resolve(r.stdout.trim()) : null;
}

function gitDirty(dir) {
  const r = spawnSync('git', ['-C', dir, 'status', '--porcelain'], { encoding: 'utf8', windowsHide: true });
  if (r.status !== 0) return false;
  return r.stdout.trim().length > 0;
}

function detectStackBasic(dir) {
  if (existsSync(path.join(dir, 'Cargo.toml'))) return 'rust';
  if (existsSync(path.join(dir, 'pubspec.yaml'))) return 'flutter';
  if (existsSync(path.join(dir, 'go.mod'))) return 'go';
  if (existsSync(path.join(dir, 'pyproject.toml')) || existsSync(path.join(dir, 'requirements.txt'))) return 'py';
  if (existsSync(path.join(dir, 'package.json'))) return 'ts';
  return 'generic';
}

export function workspaceIdFor(projectRoot, preferredName = '') {
  const base = slugify(preferredName || path.basename(path.resolve(projectRoot))) || 'project';
  const hash = createHash('sha256').update(normPath(projectRoot)).digest('hex').slice(0, 6);
  return `${base}-${hash}`;
}

// Verilen klasör veya üst dizinleri için workspace çözümlemesi.
export function resolveWorkspace(cwdArg = process.cwd(), env = process.env) {
  const start = path.resolve(cwdArg || process.cwd());
  const reg = readRegistry(env);
  const byNorm = new Map();
  for (const [id, entry] of Object.entries(reg.workspaces)) {
    if (entry?.projectRoot) byNorm.set(normPath(entry.projectRoot), { ...entry, id });
  }

  for (let d = start; ; d = path.dirname(d)) {
    // 1) Keel kendi kökü (profile=full projeler değil)
    if (isTrueKeelRepo(d)) {
      return {
        mode: 'keel', id: 'keel', name: 'keel',
        projectRoot: d, stateRoot: d, docsRoot: d, engineRoot: ENGINE_ROOT,
        contextFile: path.join(d, 'CONTEXT.md'), cardFile: path.join(d, 'agent.config.json'),
        manifest: normalizeCard(readJsonSafe(path.join(d, 'agent.config.json'))),
        registryEntry: null,
      };
    }

    // 2) Thin manifest (keel.json)
    const keelJsonPath = path.join(d, KEEL_MANIFEST);
    if (existsSync(keelJsonPath)) {
      const manifest = readJsonSafe(keelJsonPath) || {};
      const entry = byNorm.get(normPath(d)) || null;
      const id = manifest.id || entry?.id || workspaceIdFor(d, manifest.name);
      const stateRoot = path.join(workspacesDir(env), id);
      const mode = manifest.profile === 'attached' ? 'attached' : 'thin';
      const pack = manifest.pack || entry?.pack || '';
      const packRef = manifest.packPath || entry?.packPath || pack;
      const packRoot = packRef ? resolvePackDir(packRef, env) : null;
      const vcs = manifest.vcs || entry?.vcs || (packRoot ? (readJsonSafe(path.join(packRoot, 'pack.json'))?.vcs || 'git') : 'git');
      return {
        mode, id, name: manifest.name || entry?.name || path.basename(d),
        projectRoot: d, stateRoot,
        docsRoot: mode === 'attached' ? stateRoot : d,
        engineRoot: ENGINE_ROOT,
        pack, packRoot, vcs,
        contextFile: path.join(mode === 'attached' ? stateRoot : d, 'CONTEXT.md'),
        cardFile: keelJsonPath,
        manifest, registryEntry: entry,
      };
    }

    // 3) Registry eşleşmesi (attached veya keel.json silinmiş thin)
    const entry = byNorm.get(normPath(d));
    if (entry) {
      const mode = entry.mode === 'thin' ? 'thin' : 'attached';
      const stateRoot = path.join(workspacesDir(env), entry.id);
      const cardFile = mode === 'attached' ? path.join(stateRoot, 'agent.config.json') : path.join(d, KEEL_MANIFEST);
      const manifest = normalizeCard(readJsonSafe(cardFile)) || entry;
      const pack = manifest.pack || entry.pack || '';
      const packRef = manifest.packPath || entry.packPath || pack;
      const packRoot = packRef ? resolvePackDir(packRef, env) : null;
      const vcs = manifest.vcs || entry.vcs || (packRoot ? (readJsonSafe(path.join(packRoot, 'pack.json'))?.vcs || 'git') : 'git');
      return {
        mode, id: entry.id, name: entry.name || path.basename(d),
        projectRoot: d, stateRoot,
        docsRoot: mode === 'attached' ? stateRoot : d,
        engineRoot: ENGINE_ROOT,
        pack, packRoot, vcs,
        contextFile: path.join(mode === 'attached' ? stateRoot : d, 'CONTEXT.md'),
        cardFile, manifest, registryEntry: entry,
      };
    }

    // 4) Eski vendored proje (agent.config.json)
    const legacyCard = path.join(d, 'agent.config.json');
    if (existsSync(legacyCard)) {
      const card = normalizeCard(readJsonSafe(legacyCard)) || {};
      const profile = card.profile === 'full' ? 'full' : 'lite';
      return {
        mode: profile, id: card.slug || slugify(card.name || path.basename(d)),
        name: card.name || path.basename(d),
        projectRoot: d, stateRoot: d, docsRoot: d, engineRoot: ENGINE_ROOT,
        contextFile: path.join(d, 'CONTEXT.md'), cardFile: legacyCard,
        manifest: card, registryEntry: null,
      };
    }

    if (path.dirname(d) === d) break;
  }

  return {
    mode: 'none', id: '', name: '',
    projectRoot: start, stateRoot: start, docsRoot: start, engineRoot: ENGINE_ROOT,
    contextFile: path.join(start, 'CONTEXT.md'), cardFile: '',
    manifest: null, registryEntry: null,
  };
}

export const isManagedMode = (mode) => mode === 'thin' || mode === 'attached';

// Mevcut modüllerin tek satırla kullanacağı kök çözücüler (geriye dönük %100 uyumlu).
export function stateRootFor(root, env = process.env) {
  const ws = resolveWorkspace(root, env);
  return isManagedMode(ws.mode) ? ws.stateRoot : path.resolve(root);
}

export function docsRootFor(root, env = process.env) {
  const ws = resolveWorkspace(root, env);
  return ws.mode === 'attached' ? ws.stateRoot : path.resolve(root);
}

export function cardFor(root, env = process.env) {
  const ws = resolveWorkspace(root, env);
  if (ws.manifest) return ws.manifest;
  return normalizeCard(readJsonSafe(path.join(root, 'agent.config.json')));
}

// Künyenin fiziksel dosyası: thin → <proje>/keel.json, attached → stateRoot/agent.config.json,
// lite/full → <proje>/agent.config.json. Kayıtlı kip yoksa eski yol varsayılır.
export function cardFileFor(root, env = process.env) {
  return resolveWorkspace(root, env).cardFile || path.join(root, 'agent.config.json');
}

// Proje-içi süreç dosyasının yolu (.agents/*, teams/*, docs/ iş kayıtları): thin/attached'ta stateRoot altına düşer.
export function stateFileFor(root, rel, env = process.env) {
  return path.join(stateRootFor(root, env), rel);
}

// ── İnce AGENTS.md bloğu (thin kipi) ──
export function thinAgentsBlock({ name, id, keelVersion, pack = '', vcs = 'git' }) {
  const deliveryLine = vcs === 'none'
    ? '- Doğrulama & teslim: `keel verify` (0 FAIL) → `keel deliver --summary "<özet>" --approved-by "<ad>"`'
    : '- Test kanıtı & commit: `keel step run -- <test>` → `keel checkpoint --message "<özet>" --files ...`\n- Doğrulama & kapanış: `keel verify` (0 FAIL) → `keel close`';
  return [
    `<!-- keel:begin profile=thin version=${keelVersion} id=${id}${pack ? ` pack=${pack}` : ''} vcs=${vcs} -->`,
    `# AGENTS.md — ${name}`,
    '',
    `> Bu çalışma alanı makinede kurulu **Keel CLI** ile yönetilir (\`thin\` kipi${pack ? `, pack=\`${pack}\`` : ''}, vcs=\`${vcs}\`; motor dosyaları burada tutulmaz).`,
    `> Süreç kayıtları (oturum, kuyruk, talimat, ders, sohbet): \`~/.keel/workspaces/${id}/\``,
    '',
    '## Çalışma düzeni',
    '- Açılış: `keel open --task "<istek>"`',
    '- Plan & iş sırası: `keel instruction add ...` · `keel queue add/start/done`',
    deliveryLine,
    '- Değişmez kurallar: `CONTEXT.md` güncel kalır; sır/kişisel veri yazılmaz; onay gerektiren adımlar sorulur.',
    '<!-- keel:end -->',
  ].join('\n');
}

function initialContext(name) {
  return [
    `# CONTEXT — ${name}`,
    '',
    `> Canlı durum dosyası. Son güncelleme: ${today()}`,
    '',
    '## Şu an neredeyiz',
    '<!-- @id:NOW @required:true -->',
    '- Proje Keel harness yapısına bağlandı.',
    '<!-- @end -->',
    '',
    '## Son kararlar (ADR)',
    '<!-- @id:DECISIONS @required:false -->',
    '<!-- @end -->',
    '',
    '## Açık sorular',
    '<!-- @id:OPEN_QUESTIONS @required:false -->',
    '<!-- @end -->',
    '',
    '## Sıradaki adım',
    '<!-- @id:NEXT @required:true -->',
    '- İlk işi `keel queue add` ile sıraya ekle.',
    '<!-- @end -->',
    '',
  ].join('\n');
}

// ── İnce Git Hooks (.git/hooks/, git'e girmez) ──
// Eski PATH ile açık kalmış editör ya da Git arayüzünde `keel` görünmeyebilir. Hook o durumda bilinen
// kurulum klasörlerine de bakar; yoksa commit denetimsiz geçerdi (Q-129). İçerik değişince HOOK_REV artar:
// `keel upgrade` aynı sürümde de eski hook'u bundan tanır.
const HOOK_REV = '# keel-hook-rev: 2';
export function hookFallbackDirs({ nodeDir = path.dirname(process.execPath), engine = ENGINE_ROOT, win = process.platform === 'win32' } = {}) {
  const sh = (p) => (win ? p.replace(/^([A-Za-z]):/, (_, d) => `/${d.toLowerCase()}`).replace(/\\/g, '/') : p).replace(/(["$`\\])/g, '\\$1');
  const up = path.resolve(engine, '../..'); // npm global: <önek>/node_modules/keel-kit (Unix'te <önek>/lib/node_modules)
  const npmBin = path.basename(path.dirname(engine)) !== 'node_modules' ? [] : [win ? up : path.resolve(up, '../bin')];
  return [...[nodeDir, ...npmBin].map(sh), '$HOME/AppData/Roaming/npm', '$HOME/.local/bin', '$HOME/.npm-global/bin', '/usr/local/bin', '/opt/homebrew/bin'];
}

function hookScript(name, { strict = false } = {}) {
  const onMissing = strict
    ? `echo "keel: CLI not found in PATH or known install folders — blocking ${name} (strictHooks=true)" >&2\nexit 1`
    : `echo "keel: CLI not found in PATH or known install folders — ${name} checks SKIPPED (install: npm i -g keel-kit)" >&2\nexit 0`;
  return [
    '#!/bin/sh',
    HOOK_MARKER,
    HOOK_REV,
    'have_keel() { command -v keel >/dev/null 2>&1 && command -v node >/dev/null 2>&1; }',
    `have_keel || { PATH="$PATH:${hookFallbackDirs().join(':')}"; export PATH; }`,
    'if have_keel; then',
    `  exec keel hook ${name} "$@"`,
    'fi',
    onMissing,
    '',
  ].join('\n');
}

function gitHooksDir(projectRoot) {
  const r = spawnSync('git', ['-C', projectRoot, 'rev-parse', '--git-path', 'hooks'], { encoding: 'utf8', windowsHide: true });
  if (r.status !== 0 || !r.stdout.trim()) return null;
  const raw = r.stdout.trim();
  return path.isAbsolute(raw) ? raw : path.resolve(projectRoot, raw);
}

// Aynı deponun iki çalışma ağacı mı (ana klasör ve worktree)? Git klasörünü paylaşırlar; hook klasörü ortak ayarla başka depolarla da aynı olabilir.
function sameRepo(a, b) {
  if (!a || !b || !existsSync(a) || !existsSync(b)) return false;
  const common = (d) => { const r = spawnSync('git', ['-C', d, 'rev-parse', '--git-common-dir'], { encoding: 'utf8', windowsHide: true }); return r.status === 0 && r.stdout.trim() ? path.resolve(d, r.stdout.trim()) : ''; };
  const [x, y] = [common(a), common(b)];
  return !!x && !!y && normPath(x) === normPath(y);
}

export function installThinHooks(projectRoot, { strict = false, dryRun = false } = {}) {
  // Eski core.hooksPath = .githooks varsa önce sıfırla ki git rev-parse --git-path hooks gerçek .git/hooks'u dönsün.
  if (!dryRun) {
    const hp = spawnSync('git', ['-C', projectRoot, 'config', '--local', '--get', 'core.hooksPath'], { encoding: 'utf8', windowsHide: true });
    if (hp.status === 0 && /\.githooks/i.test(hp.stdout.trim())) {
      spawnSync('git', ['-C', projectRoot, 'config', '--local', '--unset', 'core.hooksPath'], { windowsHide: true });
    }
  }
  const dir = gitHooksDir(projectRoot);
  if (!dir) return { installed: [], skipped: ['not a git repo'] };
  const installed = [];
  const skipped = [];
  for (const name of HOOK_NAMES) {
    const file = path.join(dir, name);
    if (existsSync(file)) {
      const cur = readText(file);
      if (!cur.includes(HOOK_MARKER)) {
        skipped.push(`${name} (custom hook preserved)`);
        continue;
      }
    }
    if (!dryRun) {
      mkdirSync(dir, { recursive: true });
      writeFileSync(file, hookScript(name, { strict }), 'utf8');
      if (process.platform !== 'win32') {
        try { chmodSync(file, 0o755); } catch { /* ignore */ }
      }
    }
    installed.push(name);
  }
  return { installed, skipped };
}

export function removeThinHooks(projectRoot, { dryRun = false } = {}) {
  const dir = gitHooksDir(projectRoot);
  if (!dir || !existsSync(dir)) return [];
  const removed = [];
  for (const name of HOOK_NAMES) {
    const file = path.join(dir, name);
    if (!existsSync(file)) continue;
    if (readText(file).includes(HOOK_MARKER)) {
      if (!dryRun) rmSync(file, { force: true });
      removed.push(name);
    }
  }
  return removed;
}

// ── Ajan hook dosyalarını (.claude/settings.json, .devin/hooks.v1.json) thin biçimine normalize et ──
// Hedef biçim: Windows'ta wscript varsa `wscript ".agents/keel-hidden.js" <iç komut>` (birincil;
// Python'suz, konsol penceresiz), pythonw varsa `pythonw ".agents/keel-hidden.py" <iç komut>`,
// hiçbiri yoksa `keel <iç komut>`. Eski node .agents/bin|scripts keel.mjs biçimleri ve çıplak
// `keel` hook'ları da aynı hedefe çekilir (idempotent).
const THIN_HIDDEN_JS_REL = '.agents/keel-hidden.js';
const THIN_HIDDEN_PY_REL = '.agents/keel-hidden.py';
const isKeelHookCmd = (c) => /\bkeel\b|keel-hidden\.(?:py|js)|keel\.mjs|kit\.mjs/.test(c);
const AGENT_HOOK_FILES = [['.claude/settings.json', true], ['.codex/hooks.json', true], ['.devin/hooks.v1.json', false]];
function normalizeAgentHookFiles(projectRoot, { dryRun = false } = {}) {
  const hookFiles = AGENT_HOOK_FILES
    .filter(([rel]) => existsSync(path.join(projectRoot, rel)));
  if (!hookFiles.length) return; // hook dosyası yoksa projeye hiçbir şey yazma (thin/attached sıfır iz)
  const hiddenKind = wscriptAvailable() ? 'wscript' : pythonwAvailable() ? 'pythonw' : null;
  if (hiddenKind && !dryRun) {
    const srcName = hiddenKind === 'wscript' ? 'keel-hidden.js' : 'keel-hidden.py';
    const dstRel = hiddenKind === 'wscript' ? THIN_HIDDEN_JS_REL : THIN_HIDDEN_PY_REL;
    const src = path.join(ENGINE_ROOT, 'scripts', srcName);
    const dst = path.join(projectRoot, dstRel);
    if (existsSync(src) && (!existsSync(dst) || readFileSync(dst).compare(readFileSync(src)) !== 0)) {
      mkdirSync(path.dirname(dst), { recursive: true });
      writeFileSync(dst, readFileSync(src));
    }
  }
  const hiddenTarget = hiddenKind === 'wscript' ? `wscript "${THIN_HIDDEN_JS_REL}"` : hiddenKind === 'pythonw' ? `pythonw "${THIN_HIDDEN_PY_REL}"` : null;
  const target = (inner) => (hiddenTarget ? `${hiddenTarget} ${inner}` : `keel ${inner}`);
  const isChatHook = (c) => /(keel-hidden\.(?:py|js)|keel\.mjs|kit\.mjs)["']?\s+(?:sohbet|chat)\s+hook|\bkeel\s+(?:sohbet|chat)\s+hook/.test(c);
  const chatOff = !chatHooksEnabled();
  const rewriteHookCmd = (cmd) => {
    const c = String(cmd ?? '');
    const inner = /\bopen\s+--hook\b/.test(c) ? 'open --hook'
      : /\b(?:sohbet|chat)\s+hook\b/.test(c) ? 'chat hook --bg'
      : null;
    if (inner) return isKeelHookCmd(c) ? target(inner) : c;
    if (!/\.agents[\\/]bin[\\/](keel|kit)\.mjs|scripts[\\/](keel|kit)\.mjs/.test(c)) return c;
    return c.replace(/node\s+"?(?:\$\{CLAUDE_PROJECT_DIR\}[\\/])?(?:\.agents[\\/]bin|scripts)[\\/](?:keel|kit)\.mjs"?/g, hiddenTarget ?? 'keel');
  };
  for (const [rel, nested] of hookFiles) {
    const hf = path.join(projectRoot, rel);
    if (!existsSync(hf)) continue;
    const data = readJsonSafe(hf);
    const tbl = nested ? data?.hooks : data;
    if (!tbl || typeof tbl !== 'object') continue;
    let changed = false;
    for (const [ev, groups] of Object.entries(tbl)) {
      if (!Array.isArray(groups)) continue;
      const before = JSON.stringify(groups);
      const seen = new Set();
      const nextGroups = [];
      for (const grp of groups) {
        if (!grp || typeof grp !== 'object' || !Array.isArray(grp.hooks)) { nextGroups.push(grp); continue; }
        const nh = [];
        for (const h of grp.hooks) {
          if (h && typeof h === 'object' && typeof h.command === 'string') {
            if (chatOff && isChatHook(h.command)) continue; // chatHooks=false: sohbet hook'u sökülür
            const nc = rewriteHookCmd(h.command);
            if (seen.has(nc) && /^(?:keel\s|(?:pythonw|wscript)\s+"[^"]*keel-hidden\.(?:py|js)")/.test(nc)) continue;
            seen.add(nc);
            nh.push({ ...h, command: nc });
          } else nh.push(h);
        }
        if (nh.length) nextGroups.push({ ...grp, hooks: nh });
      }
      if (JSON.stringify(nextGroups) !== before) { tbl[ev] = nextGroups; changed = true; }
    }
    if (changed && !dryRun) writeAtomic(hf, JSON.stringify(data, null, 2) + '\n');
  }
}

// ── Ajan hook dosyalarından keel hook kayıtlarını sök (attached sıfır-iz geçişi) ──
// normalizeAgentHookFiles'ın tersi: command'ı keel'e ait hook entry'leri çıkarılır,
// kullanıcının kendi hook'larına dokunulmaz. .agents/keel-hidden.py ve .js de silinir.
function removeAgentKeelHooks(projectRoot, { dryRun = false } = {}) {
  const removed = [];
  for (const [rel, nested] of AGENT_HOOK_FILES) {
    const hf = path.join(projectRoot, rel);
    if (!existsSync(hf)) continue;
    const data = readJsonSafe(hf);
    const tbl = nested ? data?.hooks : data;
    if (!tbl || typeof tbl !== 'object') continue;
    let changed = false;
    for (const [ev, groups] of Object.entries(tbl)) {
      if (!Array.isArray(groups)) continue;
      const nextGroups = [];
      for (const grp of groups) {
        if (!grp || typeof grp !== 'object' || !Array.isArray(grp.hooks)) { nextGroups.push(grp); continue; }
        const nh = grp.hooks.filter((h) => !(h && typeof h === 'object' && typeof h.command === 'string' && isKeelHookCmd(h.command)));
        if (nh.length !== grp.hooks.length) changed = true;
        if (nh.length) nextGroups.push({ ...grp, hooks: nh });
      }
      if (JSON.stringify(nextGroups) !== JSON.stringify(groups)) { tbl[ev] = nextGroups; changed = true; }
    }
    if (changed) {
      if (!dryRun) writeAtomic(hf, JSON.stringify(data, null, 2) + '\n');
      removed.push(rel);
    }
  }
  for (const rel of [THIN_HIDDEN_JS_REL, THIN_HIDDEN_PY_REL]) {
    const hidden = path.join(projectRoot, rel);
    if (existsSync(hidden)) {
      if (!dryRun) rmSync(hidden, { force: true });
      removed.push(rel);
    }
  }
  const agentsDir = path.join(projectRoot, '.agents');
  if (existsSync(agentsDir)) {
    try {
      if (readdirSync(agentsDir).length === 0) {
        if (!dryRun) rmSync(agentsDir, { recursive: true, force: true });
        removed.push('.agents/');
      }
    } catch { /* ignore */ }
  }
  return removed;
}

// ── Eski lite/full projeyi thin/attached'a kayıpsız geçirme ──
function migrateLegacyProject(projectRoot, stateRoot, { mode, dryRun }) {
  const report = { movedState: [], removedVendor: [], backedUpModified: [], preserved: [] };
  const backupDir = path.join(stateRoot, 'migrated-backup');

  // 1) .agents/ içindeki süreç kayıtlarını stateRoot/.agents/ altına taşı
  const srcAgents = path.join(projectRoot, '.agents');
  const dstAgents = path.join(stateRoot, '.agents');
  if (existsSync(srcAgents)) {
    for (const entry of STATE_AGENT_ENTRIES) {
      const s = path.join(srcAgents, entry);
      if (!existsSync(s)) continue;
      const d = path.join(dstAgents, entry);
      if (!dryRun) {
        mkdirSync(path.dirname(d), { recursive: true });
        cpSync(s, d, { recursive: true, force: true });
        rmSync(s, { recursive: true, force: true });
      }
      report.movedState.push(`.agents/${entry}`);
    }
  }

  // 2) .agentwork/ klasörünü stateRoot/.agentwork/ altına taşı.
  //    worktrees/ HARİÇ: paralel oturum worktree'leri repo-içi .agentwork/worktrees altında
  //    yaşar (worktree.mjs stateRoot'a yönelmez) ve nested git worktree kopyası EPERM verebilir.
  const srcAw = path.join(projectRoot, '.agentwork');
  const dstAw = path.join(stateRoot, '.agentwork');
  if (existsSync(srcAw)) {
    const wtDir = path.join(srcAw, 'worktrees');
    const hasWorktrees = existsSync(wtDir) && readdirSync(wtDir).length > 0;
    if (!dryRun) {
      mkdirSync(path.dirname(dstAw), { recursive: true });
      cpSync(srcAw, dstAw, {
        recursive: true, force: true,
        filter: (s) => {
          const rel = path.relative(srcAw, s);
          return rel !== 'worktrees' && !rel.startsWith(`worktrees${path.sep}`);
        },
      });
      // Kopyalanan her şeyi kaynaktan sil; worktrees/ (varsa) repo-içi kalır.
      for (const e of readdirSync(srcAw)) {
        if (e === 'worktrees') continue;
        rmSync(path.join(srcAw, e), { recursive: true, force: true });
      }
      if (!hasWorktrees) rmSync(srcAw, { recursive: true, force: true });
    }
    report.movedState.push(hasWorktrees ? '.agentwork/ (worktrees/ hariç — repo-içi kalır)' : '.agentwork/');
  }

  // 3) Kilit dosyasındaki Keel malı (owner === 'keel') dosyaları temizle; elle değişenleri yedekle
  const lock = readLock(projectRoot);
  if (lock?.files) {
    for (const [rel, meta] of Object.entries(lock.files)) {
      if (meta.owner !== 'keel') {
        report.preserved.push(rel);
        continue;
      }
      const abs = path.join(projectRoot, rel);
      if (!existsSync(abs)) continue;
      const untouched = sameContent(readFileSync(abs), meta);
      if (!untouched) {
        if (!dryRun) {
          const b = path.join(backupDir, rel);
          mkdirSync(path.dirname(b), { recursive: true });
          cpSync(abs, b, { force: true });
        }
        report.backedUpModified.push(rel);
      }
      if (!dryRun) rmSync(abs, { force: true });
      report.removedVendor.push(rel);
    }
  }

  // Bilinen artık motor klasörleri (boşsa veya sadece keel kilit dosyası kaldıysa)
  for (const rel of ['.agents/keel.lock.json', '.agents/kit.lock.json', '.agents/keel-alignment.json', '.agents/kit-alignment.json', '.agents/VERSION', '.agents/bin', '.agents/schemas', '.agents/templates', '.agents/modes', '.agents/rules', '.agents/adapters', '.agents/workflows', '.githooks', 'agent.config.json']) {
    const abs = path.join(projectRoot, rel);
    if (!existsSync(abs)) continue;
    if (!dryRun) rmSync(abs, { recursive: true, force: true });
    if (!report.removedVendor.includes(rel)) report.removedVendor.push(rel);
  }

  // Standart Keel personaları dışında özel dosya yoksa .agents/personas temizlenir
  const personasDir = path.join(projectRoot, '.agents', 'personas');
  if (existsSync(personasDir)) {
    const std = new Set(['analyst.md', 'architect.md', 'builder.md', 'reviewer.md']);
    try {
      const names = readdirSync(personasDir);
      if (names.every((n) => std.has(n))) {
        if (!dryRun) rmSync(personasDir, { recursive: true, force: true });
        if (!report.removedVendor.includes('.agents/personas')) report.removedVendor.push('.agents/personas');
      }
    } catch { /* ignore */ }
  }

  if (mode === 'thin') normalizeAgentHookFiles(projectRoot, { dryRun });

  // AGENTS.md / CONTEXT.md / README*.md içindeki eski CLI çağrılarını global `keel` komutuna çevir
  for (const rel of ['AGENTS.md', 'CONTEXT.md', 'README.md', 'README.tr.md']) {
    const df = path.join(projectRoot, rel);
    if (!existsSync(df)) continue;
    const raw = readText(df);
    const next = raw
      .replace(/node\s+(?:\.agents[\\/]bin|scripts)[\\/](?:keel|kit)\.mjs/g, 'keel')
      .replace(/`(?:\.agents[\\/]bin|scripts)[\\/](?:keel|kit)\.mjs`/g, '`keel`');
    if (next !== raw && !dryRun) writeAtomic(df, next);
  }

  // Boş kalan .agents/ ve skills/ klasörlerini temizle (proje skill'leri varsa skills/ korunur)
  for (const dirRel of ['.agents', 'skills']) {
    const abs = path.join(projectRoot, dirRel);
    if (existsSync(abs)) {
      try {
        const items = readdirSync(abs);
        if (items.length === 0) {
          if (!dryRun) rmSync(abs, { recursive: true, force: true });
        } else {
          report.preserved.push(`${dirRel}/ (${items.length} item)`);
        }
      } catch { /* ignore */ }
    }
  }

  // attached kipinde CONTEXT.md ve docs/ da stateRoot'a kopyalanabilir (mevcut dosyalar yedeklenir)
  if (mode === 'attached') {
    for (const rel of ['CONTEXT.md', 'docs']) {
      const s = path.join(projectRoot, rel);
      if (!existsSync(s)) continue;
      if (!dryRun) {
        const d = path.join(stateRoot, rel);
        mkdirSync(path.dirname(d), { recursive: true });
        cpSync(s, d, { recursive: true, force: true });
      }
      report.movedState.push(`${rel} (copied to stateRoot)`);
    }
  }

  return report;
}

// ── attached projede CONTEXT.md repoda yaşamaz: ona giden bağlantı düz metne çevrilir (Q-128) ──
// `[CONTEXT.md](CONTEXT.md)` → `CONTEXT.md`; `[PRD](../../CONTEXT.md)` → PRD (`CONTEXT.md`).
// Yalnız kökteki dosyaya çözülen bağlantı değişir; alt projenin kendi CONTEXT.md'sine dokunulmaz.
function projectMarkdown(root) {
  const r = spawnSync('git', ['-C', root, 'ls-files', '-z', '-co', '--exclude-standard', '--', '*.md'], { encoding: 'utf8', windowsHide: true });
  if (r.status === 0) return [...new Set(r.stdout.split('\0').filter(Boolean))].map((f) => path.join(root, f));
  return readdirSync(root, { recursive: true }).map(String)
    .filter((f) => /\.md$/i.test(f) && !/(^|[\\/])(node_modules|\.git)[\\/]/.test(f)).map((f) => path.join(root, f));
}

export function unlinkContext(root, { dryRun = false } = {}) {
  const target = normPath(path.join(root, 'CONTEXT.md')), files = [];
  let links = 0;
  for (const f of projectMarkdown(root)) {
    if (!existsSync(f) || lstatSync(f).isSymbolicLink()) continue;
    const raw = readFileSync(f, 'utf8');
    if (raw.includes('\uFFFD')) continue; // UTF-8 değil: yeniden yazmak metni bozar
    let n = 0;
    const next = raw.replace(/(?<!!)\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (all, text, href) => {
      const file = href.split('#')[0];
      if (!/CONTEXT\.md$/i.test(file) || /^[a-z][a-z+.-]+:/i.test(file) || normPath(path.resolve(path.dirname(f), file)) !== target) return all;
      n++;
      const label = text.trim();
      return !label || label.replace(/`/g, '') === 'CONTEXT.md' ? '`CONTEXT.md`' : `${label} (\`CONTEXT.md\`)`;
    });
    if (!n) continue;
    links += n;
    files.push(path.relative(root, f).replace(/\\/g, '/'));
    if (!dryRun) writeAtomic(f, next);
  }
  return { links, files };
}

// Kurulu Keel'den eski sürümle bağlı projeler (`keel update` ve `keel workspaces` hatırlatır).
export const behindWorkspaces = (version, env = process.env) =>
  listWorkspaces({ env }).filter((w) => w.exists && w.keelVersion && versionNewer(version, w.keelVersion));
export const UPGRADE_HINT = 'keel upgrade --all --dry-run, sonra --dry-run olmadan';

// ── attach ──
export function attachProject({
  target = process.cwd(),
  mode = 'thin',
  name = '',
  stack = 'auto',
  branchStrategy = 'develop-master',
  pack = '',
  vcs = '',
  migrate = false,
  noHooks = false,
  strictHooks = false,
  dryRun = false,
  allowDirty = false,
  env = process.env,
} = {}) {
  const projectRoot = path.resolve(target);
  if (!existsSync(projectRoot)) throw new Error(`Hedef klasör yok: ${projectRoot}`);
  if (isTrueKeelRepo(projectRoot)) throw new Error('Keel kökünün kendisi harici workspace olarak bağlanamaz.');
  if (!['thin', 'attached'].includes(mode)) throw new Error(`Geçersiz kip: ${mode} (thin | attached)`);

  let packRoot = null;
  let packMeta = null;
  if (pack) {
    packRoot = resolvePackDir(pack, env);
    if (!packRoot) throw new Error(`Domain Pack bulunamadı: ${pack} (keel pack list)`);
    packMeta = readJsonSafe(path.join(packRoot, 'pack.json'));
    if (!packMeta || packMeta.schema !== 1 || !packMeta.id) throw new Error(`Geçersiz pack.json: ${packRoot}`);
  }

  const resolvedVcs = vcs || packMeta?.vcs || (gitTop(projectRoot) ? 'git' : 'none');
  if (!['git', 'none'].includes(resolvedVcs)) throw new Error(`Geçersiz --vcs değeri: ${resolvedVcs} (git | none)`);

  const top = resolvedVcs === 'git' ? gitTop(projectRoot) : null;
  const root = top || projectRoot;

  // Mevcut yönetilen kip: aynı repoda thin/attached kaydı varsa mod geçişi birinci sınıftır
  // (id + stateRoot korunur, repo ayak izi hedef kipe çevrilir). RegEntry ayrıca attached
  // projelerde ad/id'yi korur — aksi halde varsayılan adla yeni id üretilip state yetim kalır.
  const wsNow = resolveWorkspace(root, env);
  const currentMode = isManagedMode(wsNow.mode) && normPath(wsNow.projectRoot) === normPath(root) ? wsNow.mode : null;
  const transitioning = Boolean(currentMode && currentMode !== mode);

  // Repo'ya yazan/silen her attach temiz ağaç ister: thin yazımında, thin→attached
  // ayak-izi temizliğinde, attached→thin dönüşünde ve --migrate geçişinde.
  const touchesRepo = mode === 'thin' || currentMode === 'thin' || migrate;
  if (touchesRepo && top && gitDirty(root) && !allowDirty && !dryRun) {
    throw new Error('Git çalışma ağacı kirli. Önce commit atın veya --allow-dirty / --dry-run kullanın.');
  }

  const legacyCardPath = path.join(root, 'agent.config.json');
  const legacyCard = normalizeCard(readJsonSafe(legacyCardPath));
  const existingThin = readJsonSafe(path.join(root, KEEL_MANIFEST));
  const regNow = readRegistry(env);
  const regEntry = Object.values(regNow.workspaces)
    .find((w) => w?.projectRoot && normPath(w.projectRoot) === normPath(root)) || null;
  const priorId = existingThin?.id || regEntry?.id || '';
  const stateRoot = path.join(workspacesDir(env), priorId || workspaceIdFor(root, name || existingThin?.name || regEntry?.name || legacyCard?.name || path.basename(root)));
  // attached→thin geçişinde kart stateRoot/agent.config.json'da yaşar; alan kaybolmasın.
  const priorStateCard = !existingThin && currentMode === 'attached'
    ? readJsonSafe(path.join(stateRoot, 'agent.config.json')) : null;
  const priorManifest = existingThin || priorStateCard || null;

  const resolvedName = name || priorManifest?.name || regEntry?.name || legacyCard?.name || path.basename(root);
  const resolvedStack = resolvedVcs === 'none'
    ? (packMeta?.domain || 'operations')
    : (stack === 'auto' ? (priorManifest?.stack || regEntry?.stack || legacyCard?.stack || detectStackBasic(root)) : stack);
  const resolvedBranch = priorManifest?.branchStrategy || legacyCard?.branchStrategy || branchStrategy;
  const id = priorId || workspaceIdFor(root, resolvedName);
  const keelVer = keelVersionAt(ENGINE_ROOT) || '0.0.0';
  const now = isoLocal();

  let migration = null;
  if (migrate && (legacyCard || existsSync(path.join(root, '.agents/bin')))) {
    migration = migrateLegacyProject(root, stateRoot, { mode, dryRun });
  }
  // Ajan hook dosyaları (.claude/settings.json, .devin/hooks.v1.json) thin'de hedef
  // biçime normalize edilir; pythonw varsa .agents/keel-hidden.py yazılır. attached
  // sıfır-izdir: kullanıcının hook dosyalarına bile dokunulmaz.
  if (mode === 'thin') normalizeAgentHookFiles(root, { dryRun });

  // Yeniden attach mevcut ince manifestin alanlarını korur (secimler, mode, skillPacks,
  // sdlc, strictHooks, pack): yalnız açıkça verilenler ya da hesaplananlar üzerine yazılır.
  const manifest = {
    ...(priorManifest ?? {}),
    schema: 1,
    kind: 'project',
    profile: mode,
    id,
    name: resolvedName,
    slug: slugify(resolvedName) || id,
    keelVersion: `^${keelVer}`,
    vcs: resolvedVcs,
    ...(pack ? { pack: packMeta.id } : {}),
    stack: resolvedStack,
    ...(resolvedVcs === 'git' ? { branchStrategy: resolvedBranch } : {}),
    ...(legacyCard?.mode ? { mode: legacyCard.mode } : {}),
    ...(Array.isArray(legacyCard?.skillPacks) ? { skillPacks: legacyCard.skillPacks } : {}),
    // Kart alanları kaybolmasın: brief step 'tarif' kapısını, secimler onayları,
    // conformSkip conform istisnalarını besler; agent.config.json migrate'te silinir.
    ...(legacyCard?.brief && typeof legacyCard.brief === 'object' ? { brief: legacyCard.brief } : {}),
    ...(legacyCard?.secimler && typeof legacyCard.secimler === 'object' ? { secimler: legacyCard.secimler } : {}),
    ...(Array.isArray(legacyCard?.conformSkip) ? { conformSkip: legacyCard.conformSkip } : {}),
    ...(strictHooks ? { strictHooks: true } : {}),
    sdlc: legacyCard?.sdlc ?? priorManifest?.sdlc ?? { enforce: resolvedVcs === 'git', since: now },
    attachedAt: priorManifest?.attachedAt || now,
    updatedAt: now,
  };
  if (pack) {
    if (packRoot !== path.join(ENGINE_ROOT, 'packs', packMeta.id) && packRoot !== path.join(stateHome(env), 'packs', packMeta.id)) manifest.packPath = packRoot;
    else delete manifest.packPath;
  }

  const written = [];
  const removed = [];
  let unlinked = { links: 0, files: [] };
  if (!dryRun) {
    mkdirSync(path.join(stateRoot, '.agents'), { recursive: true });
    mkdirSync(path.join(stateRoot, '.agentwork'), { recursive: true });
  }

  if (mode === 'thin') {
    // 1) keel.json
    const mfPath = path.join(root, KEEL_MANIFEST);
    if (!dryRun) writeAtomic(mfPath, JSON.stringify(manifest, null, 2) + '\n');
    written.push(KEEL_MANIFEST);

    // 2) AGENTS.md (var olan kullanıcı içeriğini koru, sadece keel bloğunu güncelle)
    const agentsPath = path.join(root, 'AGENTS.md');
    const block = thinAgentsBlock({ name: resolvedName, id, keelVersion: keelVer, pack: packMeta?.id || '', vcs: resolvedVcs });
    if (!dryRun) {
      if (existsSync(agentsPath)) {
        const cur = readText(agentsPath);
        const re = /<!-- keel:begin[^>]*-->[\s\S]*?<!-- keel:end -->/;
        const next = re.test(cur) ? cur.replace(re, block) : `${block}\n\n${cur}`;
        writeAtomic(agentsPath, next);
      } else {
        writeAtomic(agentsPath, block + '\n');
      }
    }
    written.push('AGENTS.md');

    // 3) CONTEXT.md — attached'tan dönüşte state'teki canlı dosya repoya taşınır
    const ctxPath = path.join(root, 'CONTEXT.md');
    const stateCtxPath = path.join(stateRoot, 'CONTEXT.md');
    if (transitioning && currentMode === 'attached' && existsSync(stateCtxPath)) {
      if (!dryRun) writeAtomic(ctxPath, readText(stateCtxPath));
      written.push('CONTEXT.md (state\'ten)');
    } else if (!existsSync(ctxPath)) {
      if (!dryRun) writeAtomic(ctxPath, initialContext(resolvedName));
      written.push('CONTEXT.md');
    }

    // attached→thin: state docs'u repoda yoksa docsRoot=projectRoot için geri taşınır
    const stateDocs = path.join(stateRoot, 'docs');
    const repoDocs = path.join(root, 'docs');
    if (transitioning && currentMode === 'attached' && existsSync(stateDocs) && !existsSync(repoDocs)) {
      if (!dryRun) cpSync(stateDocs, repoDocs, { recursive: true, force: true });
      written.push('docs/ (state\'ten)');
    }
  } else {
    // attached: hedef projeye TEK DOSYA BİLE yazılmaz! Manifest + CONTEXT stateRoot'a yazılır.
    const stateCard = path.join(stateRoot, 'agent.config.json');
    const stateCtx = path.join(stateRoot, 'CONTEXT.md');
    if (!dryRun) {
      writeAtomic(stateCard, JSON.stringify(manifest, null, 2) + '\n');
      if (!existsSync(stateCtx)) writeAtomic(stateCtx, initialContext(resolvedName));
    }

    // thin→attached geçişi: repo ayak izi sıfırlanır (keel.json, AGENTS.md keel bloğu,
    // CONTEXT.md, .agents/keel-hidden.py, ajan hook'larındaki keel kayıtları).
    // Canlı CONTEXT.md ve docs/ önce stateRoot'a kopyalanır (attached docsRoot=stateRoot);
    // docs/ repo'da proje dokümanı olarak kalır, CONTEXT.md git geçmişinde korunur.
    if (transitioning && currentMode === 'thin') {
      if (!dryRun) {
        const ctxSrc = path.join(root, 'CONTEXT.md');
        if (existsSync(ctxSrc)) {
          cpSync(ctxSrc, stateCtx, { force: true });
          rmSync(ctxSrc, { force: true });
          removed.push('CONTEXT.md');
        }
        const docsSrc = path.join(root, 'docs');
        if (existsSync(docsSrc)) cpSync(docsSrc, path.join(stateRoot, 'docs'), { recursive: true, force: true });

        rmSync(path.join(root, KEEL_MANIFEST), { force: true });
        removed.push(KEEL_MANIFEST);

        const agentsPath = path.join(root, 'AGENTS.md');
        if (existsSync(agentsPath)) {
          const cur = readText(agentsPath);
          const next = cur.replace(/<!-- keel:begin[^>]*-->[\s\S]*?<!-- keel:end -->\s*/, '').trim();
          if (next) writeAtomic(agentsPath, next + '\n');
          else rmSync(agentsPath, { force: true });
          removed.push('AGENTS.md (keel bloğu)');
        }
        removed.push(...removeAgentKeelHooks(root));
        // En son: docs/ özgün bağlantılarıyla state'e kopyalandı, orada CONTEXT.md yanındadır.
        if (removed.includes('CONTEXT.md')) unlinked = unlinkContext(root);
      } else {
        removed.push(KEEL_MANIFEST, 'AGENTS.md (keel bloğu)', 'ajan hook kayıtları');
        if (existsSync(path.join(root, 'CONTEXT.md'))) unlinked = unlinkContext(root, { dryRun: true });
      }
    }
  }

  // Registry güncelle
  const reg = readRegistry(env);
  reg.workspaces[id] = {
    id,
    name: resolvedName,
    // Worktree'den yükseltme kaydı geçici klasöre çevirmez; ana klasör duruyorsa o kalır.
    projectRoot: sameRepo(reg.workspaces[id]?.projectRoot, root) ? reg.workspaces[id].projectRoot : root,
    mode,
    vcs: resolvedVcs,
    ...(packMeta ? { pack: packMeta.id, ...(packRoot ? { packPath: packRoot } : {}) } : {}),
    stack: resolvedStack,
    keelVersion: keelVer,
    attachedAt: reg.workspaces[id]?.attachedAt || now,
    updatedAt: now,
  };
  if (!dryRun) writeRegistry(reg, env);

  // Git hooks (yalnız vcs === 'git' iken)
  const hooks = (noHooks || resolvedVcs === 'none')
    ? { installed: [], skipped: [resolvedVcs === 'none' ? 'vcs=none' : '--no-hooks'] }
    : installThinHooks(root, { strict: strictHooks, dryRun });

  return { id, name: resolvedName, mode, vcs: resolvedVcs, pack: packMeta?.id || '', packRoot, projectRoot: root, stateRoot, keelVersion: keelVer, written, removed, unlinked, hooks, migration, transitionedFrom: transitioning ? currentMode : '', dryRun };
}

// ── detach ──
export function detachProject({ target = process.cwd(), purgeState = false, keepHooks = false, dryRun = false, env = process.env } = {}) {
  const ws = resolveWorkspace(target, env);
  if (!isManagedMode(ws.mode)) {
    throw new Error(`Bağlı bir harness projesi bulunamadı (${path.resolve(target)}, mevcut kip: ${ws.mode}).`);
  }
  const reg = readRegistry(env);
  const removedHooks = keepHooks ? [] : removeThinHooks(ws.projectRoot, { dryRun });
  if (!dryRun) {
    delete reg.workspaces[ws.id];
    writeRegistry(reg, env);
    if (purgeState && existsSync(ws.stateRoot)) {
      rmSync(ws.stateRoot, { recursive: true, force: true });
    }
  }
  return { id: ws.id, name: ws.name, mode: ws.mode, projectRoot: ws.projectRoot, stateRoot: ws.stateRoot, removedHooks, purgedState: purgeState, dryRun };
}

// ── workspaces list ──
export function listWorkspaces({ env = process.env } = {}) {
  const reg = readRegistry(env);
  return Object.values(reg.workspaces).map((entry) => {
    const stateRoot = path.join(workspacesDir(env), entry.id);
    return {
      ...entry,
      stateRoot,
      exists: existsSync(entry.projectRoot),
      hasState: existsSync(stateRoot),
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

// ── CLI girişleri ──
// Mod geçişi (thin↔attached) ve detach öncesi state yedeği: ~/.keel/backups/<zaman>-<id>/ altına
// `keel export` eşdeğeri alınır; --no-backup ile atlanır, --dry-run'da yedek alınmaz.
async function autoStateBackup(target, { env = process.env } = {}) {
  const ws = resolveWorkspace(target, env);
  if (!isManagedMode(ws.mode) || !existsSync(ws.stateRoot)) return '';
  try {
    const { exportBackup } = await import('./backup.mjs');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const out = path.join(stateHome(env), 'backups', `${stamp}-${ws.id}`);
    const bk = exportBackup({ target: ws.id, out, env });
    return bk.outDir;
  } catch (e) {
    console.error(`  [keel] yedek alınamadı, devam ediliyor: ${e.message}`);
    return '';
  }
}

export async function runAttachCli(o) {
  try {
    const target = o._?.[0] ? String(o._[0]) : (o.path && o.path !== true ? String(o.path) : process.cwd());
    const userSettings = readJsonSafe(path.join(stateHome(), 'settings.json')) || {};
    // Yeniden bağlamada kip ve paket korunur; kip yalnız açık --mode ile değişir.
    // Üst klasör bağlıysa onun kipi ve paketi bu projeye geçmez.
    const wsUp = resolveWorkspace(target);
    const wsPre = wsUp.projectRoot && [target, gitTop(target) ?? target].some((d) => normPath(d) === normPath(wsUp.projectRoot)) ? wsUp : { mode: '' };
    const mode = o.mode && o.mode !== true ? String(o.mode).toLowerCase() : isManagedMode(wsPre.mode) ? wsPre.mode : (userSettings.defaultMode || 'thin');
    const strictHooks = o['strict-hooks'] !== undefined ? !!o['strict-hooks'] : Boolean(userSettings.strictHooks);
    const dryRun = !!o['dry-run'];
    // Zaten yönetilen projede attach = mod geçişi ya da yeniden bağlanma: state yedeği al.
    const backupDir = (!dryRun && !o['no-backup'] && isManagedMode(wsPre.mode))
      ? await autoStateBackup(target) : '';
    const res = attachProject({
      target,
      mode,
      name: o.name && o.name !== true ? String(o.name) : '',
      stack: o.stack && o.stack !== true ? String(o.stack) : 'auto',
      branchStrategy: o['branch-strategy'] && o['branch-strategy'] !== true ? String(o['branch-strategy']) : 'develop-master',
      pack: o.pack && o.pack !== true ? String(o.pack) : (isManagedMode(wsPre.mode) && wsPre.packRoot) || '',
      vcs: o.vcs && o.vcs !== true ? String(o.vcs).toLowerCase() : '',
      migrate: !!o.migrate,
      noHooks: !!o['no-hooks'],
      strictHooks,
      dryRun,
      allowDirty: !!o['allow-dirty'],
    });
    if (o.json) { console.log(JSON.stringify({ ...res, backupDir }, null, 2)); return 0; }
    console.log(`${dryRun ? '[dry-run] ' : ''}Bağlandı: ${res.name} (${res.id}) · kip=${res.mode} · vcs=${res.vcs}${res.pack ? ` · pack=${res.pack}` : ''}${res.transitionedFrom ? ` · geçiş: ${res.transitionedFrom}→${res.mode}` : ''}`);
    console.log(`  Proje : ${res.projectRoot}`);
    console.log(`  State : ${res.stateRoot}`);
    console.log(`  Motor : ${ENGINE_ROOT} (v${res.keelVersion})`);
    if (backupDir) console.log(`  Yedek : ${backupDir}`);
    if (res.written.length) console.log(`  Yazılan (proje): ${res.written.join(', ')}`);
    else console.log('  Yazılan (proje): yok (sıfır-iz)');
    if (res.removed?.length) console.log(`  Temizlenen (proje): ${res.removed.join(', ')}`);
    if (res.unlinked.links) console.log(`  Bağlantı: CONTEXT.md'ye giden ${res.unlinked.links} bağlantı düz metne çevrildi: ${res.unlinked.files.join(', ')}`);
    if (res.hooks.installed.length) console.log(`  Hooks : ${res.hooks.installed.join(', ')}`);
    if (res.migration) {
      console.log(`  Göç   : ${res.migration.movedState.length} state taşındı, ${res.migration.removedVendor.length} motor dosyası temizlendi, ${res.migration.backedUpModified.length} değiştirilmiş dosya yedeklendi`);
    }
    return 0;
  } catch (e) {
    console.error(`attach: ${e.message}`);
    return 2;
  }
}

// ── upgrade: bağlı projede motor dosyası yoktur; yenilenen kayıt sürümü, AGENTS.md bloğu ve hook'lardır (Q-118) ──
// Kip, paket, dal ve hook tercihi korunur. Güncel projede dosya yazılmaz.
export async function upgradeManaged(target, { dryRun = false, allowDirty = false, env = process.env } = {}) {
  const ws = resolveWorkspace(target, env);
  if (!isManagedMode(ws.mode)) return null;
  const root = ws.projectRoot, to = keelVersionAt(ENGINE_ROOT) || '0.0.0';
  const entry = readRegistry(env).workspaces[ws.id];
  const card = readJsonSafe(ws.mode === 'thin' ? path.join(root, KEEL_MANIFEST) : path.join(ws.stateRoot, 'agent.config.json')) ?? {};
  const bare = (v) => String(v ?? '').replace(/^\^/, '');
  const from = bare(entry?.keelVersion ?? card.keelVersion);
  const out = { id: ws.id, name: ws.name, mode: ws.mode, projectRoot: root, from, to };
  // keel.json depoyla gelir: başkası projeyi daha yeni Keel'le yenilemişse bu makinenin kaydı eski kalır, ikisine de bakılır.
  const newer = [from, bare(card.keelVersion)].find((v) => v && versionNewer(v, to));
  if (newer) return { ...out, state: 'skipped', why: `proje daha yeni Keel ile bağlanmış (${newer}); önce bu Keel'i güncelle` };
  const vcs = card.vcs || entry?.vcs || 'git', pack = card.pack || entry?.pack || '';
  const block = thinAgentsBlock({ name: card.name || ws.name, id: ws.id, keelVersion: to, pack, vcs });
  const agents = path.join(root, 'AGENTS.md');
  const blockOk = ws.mode !== 'thin' || (existsSync(agents) && readText(agents).replace(/\r\n/g, '\n').includes(block));
  // --no-hooks ile bağlanmış projeye hook kurulmaz.
  const hookDir = vcs === 'git' ? gitHooksDir(root) : null;
  const ours = !hookDir ? [] : HOOK_NAMES.map((h) => path.join(hookDir, h)).filter((f) => existsSync(f)).map((f) => readText(f)).filter((t) => t.includes(HOOK_MARKER));
  // Bu klasör ilk kez bağlanıyorsa (taze klon) hook'suzluk bir tercih değildir; kurulur.
  // Aynı deponun worktree'si hook klasörünü paylaşır, taze sayılmaz.
  const fresh = !entry?.projectRoot || (normPath(entry.projectRoot) !== normPath(root) && !sameRepo(entry.projectRoot, root));
  const noHooks = !fresh && !ours.length;
  if (entry && from === to && blockOk) {
    if (!(fresh && hookDir && !ours.length) && ours.every((t) => t.includes(HOOK_REV))) return { ...out, state: 'current' };
    // Yalnız hook eski ya da taze klonda yok: .git/hooks git'e girmez, repo dosyasına ve çalışma ağacına dokunulmaz.
    const { installed } = installThinHooks(root, { strict: !!card.strictHooks, dryRun });
    return { ...out, state: dryRun ? 'planned' : 'upgraded', written: [], hooks: installed };
  }
  if (ws.mode === 'thin' && vcs === 'git' && gitDirty(root) && !allowDirty) return { ...out, state: 'skipped', why: 'çalışma ağacı kirli; önce commit at ya da --allow-dirty' };
  const backupDir = dryRun ? '' : await autoStateBackup(root, { env });
  const res = attachProject({ target: root, mode: ws.mode, vcs, pack: card.packPath || pack, noHooks, strictHooks: !!card.strictHooks, dryRun, allowDirty, env });
  return { ...out, state: dryRun ? 'planned' : 'upgraded', written: res.written, hooks: res.hooks.installed, backupDir };
}

// Önceki attached geçişlerinde kırılan bağlantılar. Repo dosyasına yazdığı için yalnız --fix-links ile yazar.
function contextLinks(row, { fix, dryRun, allowDirty }) {
  if (row.mode !== 'attached' || existsSync(path.join(row.projectRoot, 'CONTEXT.md'))) return row;
  const found = unlinkContext(row.projectRoot, { dryRun: true });
  if (!found.links) return row;
  const base = { ...row, brokenLinks: found.links, linkFiles: found.files };
  if (!fix || dryRun) return { ...base, links: 'found' };
  if (gitTop(row.projectRoot) && gitDirty(row.projectRoot) && !allowDirty) return { ...base, links: 'dirty' };
  unlinkContext(row.projectRoot);
  return { ...base, links: 'fixed' };
}

export async function runUpgradeManagedCli({ target = '', all = false, dryRun = false, allowDirty = false, fixLinks = false, asJson = false, log = console.log, env = process.env } = {}) {
  const list = all ? listWorkspaces({ env }) : [{ projectRoot: target, name: target, exists: true }];
  const rows = [];
  for (const w of list) {
    if (!w.exists) { rows.push({ name: w.name, projectRoot: w.projectRoot, state: 'skipped', why: 'klasör yok; kaydı kaldırmak için keel detach' }); continue; }
    try { rows.push(contextLinks(await upgradeManaged(w.projectRoot, { dryRun, allowDirty, env }) ?? { name: w.name, projectRoot: w.projectRoot, state: 'skipped', why: 'bağlı proje değil' }, { fix: fixLinks, dryRun, allowDirty })); }
    catch (e) { rows.push({ name: w.name, projectRoot: w.projectRoot, state: 'failed', why: e.message }); }
  }
  if (asJson) log(JSON.stringify(rows, null, 2));
  else {
    const label = { current: 'güncel', planned: 'yükseltilecek', upgraded: 'yükseltildi', skipped: 'atlandı', failed: 'HATA' };
    for (const r of rows) log(`  [${label[r.state]}] ${r.name}${r.mode ? ` (${r.mode})` : ''}${r.from ? ` ${r.from}${r.from === r.to ? '' : ` → ${r.to}`}` : ''}${r.written?.length ? ` · yazılan: ${r.written.join(', ')}` : ''}${!r.written?.length && r.hooks?.length ? ' · git hook yenilenir' : ''}${r.why ? ` — ${r.why}` : ''}`);
    const linkNote = { found: 'kırık', fixed: 'onarıldı', dirty: 'kırık; çalışma ağacı kirli, önce commit at' };
    for (const r of rows.filter((x) => x.links)) log(`  [bağlantı] ${r.name}: ${r.brokenLinks} CONTEXT.md bağlantısı ${linkNote[r.links]} — ${r.linkFiles.join(', ')}`);
    if (rows.some((r) => r.links === 'found')) log(`  onarmak için: keel upgrade ${all ? '--all' : '<proje>'} --fix-links`);
    if (rows.some((r) => r.links === 'fixed')) log('  onarılan dosyaları projede commit et');
    const n = (s) => rows.filter((r) => r.state === s).length;
    log(`upgrade: ${Object.entries(label).filter(([s]) => n(s)).map(([s, ad]) => `${n(s)} ${ad.toLowerCase()}`).join(', ') || 'bağlı proje yok'}`);
    if (rows.some((r) => r.mode === 'thin' && r.state === 'upgraded' && r.written?.length)) log('  thin projede değişen dosyaları commit et: AGENTS.md, keel.json, hook ayarları');
  }
  return rows.some((r) => r.state === 'failed') ? 2 : !all && rows[0]?.state === 'skipped' ? 1 : 0;
}

export async function runDetachCli(o) {
  try {
    const target = o._?.[0] ? String(o._[0]) : (o.path && o.path !== true ? String(o.path) : process.cwd());
    const dryRun = !!o['dry-run'];
    const backupDir = (!dryRun && !o['no-backup']) ? await autoStateBackup(target) : '';
    const res = detachProject({
      target,
      purgeState: !!o['purge-state'],
      keepHooks: !!o['keep-hooks'],
      dryRun,
    });
    if (o.json) { console.log(JSON.stringify({ ...res, backupDir }, null, 2)); return 0; }
    console.log(`${dryRun ? '[dry-run] ' : ''}Ayrıldı: ${res.name} (${res.id}) · kip=${res.mode}`);
    if (backupDir) console.log(`  Yedek : ${backupDir}`);
    if (res.removedHooks.length) console.log(`  Kaldırılan hooks: ${res.removedHooks.join(', ')}`);
    console.log(`  State : ${res.purgedState ? 'silindi' : `korundu (${res.stateRoot})`}`);
    return 0;
  } catch (e) {
    console.error(`detach: ${e.message}`);
    return 2;
  }
}

export function runWorkspacesCli(o) {
  const list = listWorkspaces();
  if (o.json) { console.log(JSON.stringify(list, null, 2)); return 0; }
  if (!list.length) {
    console.log('Bağlı workspace yok. Eklemek için: keel attach [<klasör>] [--mode thin|attached]');
    return 0;
  }
  console.log(`Bağlı workspace'ler (${list.length}) — state: ${workspacesDir()}`);
  const engine = keelVersionAt(ENGINE_ROOT) || '0.0.0';
  const behind = behindWorkspaces(engine).length;
  for (const w of list) {
    const flag = w.exists ? 'OK' : 'EKSİK';
    const old = w.exists && w.keelVersion && versionNewer(engine, w.keelVersion) ? ` · ${w.keelVersion} → ${engine}` : '';
    console.log(`  [${w.mode.padEnd(8)}] ${w.name} (${w.id}) · ${flag}${old} · ${w.projectRoot}`);
  }
  if (behind) console.log(`  ${behind} proje eski sürümle bağlı: ${UPGRADE_HINT}`);
  return 0;
}

export async function runHookCli(o) {
  const name = String(o._?.[0] ?? '').toLowerCase();
  if (!HOOK_NAMES.includes(name)) {
    console.error(`hook: geçersiz hook adı '${name}' (beklenen: ${HOOK_NAMES.join(' | ')})`);
    return 2;
  }
  const ws = resolveWorkspace(o.root && o.root !== true ? String(o.root) : process.cwd());
  if (ws.mode === 'none') return 0;
  const { runAdimCli } = await import('./step.mjs');
  return runAdimCli({ root: ws.projectRoot, _: [name, ...(o._?.slice(1) ?? [])], raw: o.__raw, json: !!o.json });
}
