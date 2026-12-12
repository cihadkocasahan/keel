// install.mjs — makine kurulumu (ADR 0021): kit klasörünü kullanıcı düzeyinde kaydeder, seçilen ajan araçlarına
// global skill'leri kurar; uninstall hepsini geri alır. Proje dosyasına dokunmaz, sır yazmaz, ağa çıkmaz.
//
//   node scripts/kit.mjs install [--claude --codex --kiro --antigravity --agents] [--all] [--kit-dir <klasör>]
//                                [--no-env] [--no-shim] [--dry-run] [--json]
//   node scripts/kit.mjs uninstall [--dry-run]
//
// Kaydedilenler:
//   yapılandırma  Windows %APPDATA%\agent-env-setup\config.json · diğerleri $XDG_CONFIG_HOME (~/.config)/agent-env-setup/config.json
//                 (AGENT_KIT_CONFIG ile değişir): kitDir, araçlar, kurulan dosyalar
//   ortam         AGENT_KIT_DIR — Windows kullanıcı ortamı (HKCU\Environment, setx); diğerleri ~/.profile, varsa
//                 ~/.bashrc ve ~/.zshrc içinde işaretli blok
//   komut         Linux/macOS ~/.local/bin/kit → node <kit>/scripts/kit.mjs (Windows'ta npm i -g ile gelir)
//   skill         araç başına global skill klasörü: project-bootstrap, kit-kurulum (kit yolu içine yazılır)
// Araç bayrağı yoksa makinede bulunan araçlar seçilir (kullanıcı dizini ya da PATH'te komutu); ~/.agents/skills her zaman.
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { configPath, isKitRoot, kitVersionAt, readConfig, versionNewer } from './util.mjs';

export { configPath, readConfig };

export const GLOBAL_SKILLS = ['project-bootstrap', 'kit-kurulum'];
const BEGIN = '# >>> agent-env-setup >>>';
const END = '# <<< agent-env-setup <<<';

// Araç → kullanıcı düzeyindeki skill klasörü ve algılama ipuçları (open.mjs skillDirs ile aynı yerler).
export const TOOLS = {
  agents: { name: 'Ortak (.agents)', skills: '.agents/skills', detect: [], always: true },
  claude: { name: 'Claude Code', skills: '.claude/skills', detect: ['.claude'], bin: 'claude' },
  codex: { name: 'Codex', skills: '.codex/skills', detect: ['.codex'], bin: 'codex' },
  kiro: { name: 'Kiro', skills: '.kiro/skills', detect: ['.kiro'], bin: 'kiro' },
  antigravity: { name: 'Antigravity', skills: '.gemini/config/skills', detect: ['.gemini'], bin: 'antigravity' },
};

const nl = (s) => s.replace(/\r\n/g, '\n');

function onPath(bin, env) {
  const dirs = String(env.PATH || env.Path || '').split(path.delimiter).filter(Boolean);
  const exts = process.platform === 'win32' ? ['.exe', '.cmd', '.bat', ''] : [''];
  return dirs.some((d) => exts.some((e) => existsSync(path.join(d, bin + e))));
}

export function detectTools({ home = os.homedir(), env = process.env } = {}) {
  return Object.entries(TOOLS).filter(([, t]) => t.always || t.detect.some((d) => existsSync(path.join(home, d))) || (t.bin && onPath(t.bin, env))).map(([k]) => k);
}

// Global skill metni: kit içi göreli komutlar kurulu kitin mutlak yoluna çevrilir; skill her klasörden çalışır.
export function globalSkillText(srcKit, name, kitDir = srcKit) {
  const kit = kitDir.split(path.sep).join('/');
  const src = readFileSync(path.join(srcKit, 'skills', name, 'SKILL.md'), 'utf8');
  return src
    .replace(/node scripts\/kit\.mjs/g, `node "${kit}/scripts/kit.mjs"`)
    .replace(/<kit>\//g, `${kit}/`)
    .replace(/`BOOTSTRAP\.md`/g, `\`${kit}/BOOTSTRAP.md\``);
}

// npx önbelleğinden çalışan kit geçicidir: kalıcı klasöre kopyalanır (git klonu varsa ona dokunulmaz).
function stableKit(kitRoot, { home, kitDir }) {
  const target = path.resolve(kitDir || path.join(home, '.agent-env-setup'));
  if (path.resolve(kitRoot) === target) return { dir: target, copied: false };
  if (!kitDir && !/[\\/]_npx[\\/]/.test(kitRoot)) return { dir: path.resolve(kitRoot), copied: false };
  // Git klonuna dokunulmaz; önceki npx kopyası daha eskiyse yenisiyle değişir (npx agent-env-setup@latest install).
  if (isKitRoot(target) && (existsSync(path.join(target, '.git')) || !versionNewer(kitVersionAt(kitRoot), kitVersionAt(target)))) return { dir: target, copied: false };
  return { dir: target, copied: true, from: kitRoot, replace: isKitRoot(target) };
}

function profileFiles(home) {
  const files = [path.join(home, '.profile')];
  for (const f of ['.bashrc', '.zshrc']) if (existsSync(path.join(home, f))) files.push(path.join(home, f));
  return files;
}

function stripBlock(text) {
  const re = new RegExp(`\\n?${BEGIN.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s\\S]*?${END.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\n?`, 'g');
  return text.replace(re, '\n').replace(/\n{3,}$/, '\n\n');
}

function shellBlock(kitDir, shimDir) {
  const lines = [BEGIN, `export AGENT_KIT_DIR="${kitDir}"`];
  if (shimDir) lines.push(`case ":$PATH:" in *":${shimDir}:"*) ;; *) export PATH="${shimDir}:$PATH" ;; esac`);
  lines.push(END);
  return lines.join('\n') + '\n';
}

function winEnv(name, value) {
  const r = value === null
    ? spawnSync('reg', ['delete', 'HKCU\\Environment', '/v', name, '/f'], { encoding: 'utf8' })
    : spawnSync('setx', [name, value], { encoding: 'utf8' });
  return r.status === 0;
}

export function install(kitRoot, {
  tools = [], all = false, kitDir = '', env = process.env, home = os.homedir(), platform = process.platform,
  noEnv = false, noShim = false, dryRun = false, setWinEnv = winEnv,
} = {}) {
  const actions = [];
  const kit = stableKit(kitRoot, { home, kitDir });
  if (kit.copied) {
    actions.push({ kind: 'kit', path: kit.dir, note: `kit kalıcı klasöre ${kit.replace ? 'yeni sürümüyle yeniden ' : ''}kopyalandı (${kit.from})` });
    if (!dryRun) {
      if (kit.replace) rmSync(kit.dir, { recursive: true, force: true });
      cpSync(kit.from, kit.dir, { recursive: true, filter: (src) => !/[\\/](node_modules|\.git)$/.test(src) });
    }
  }
  const chosen = all ? Object.keys(TOOLS) : tools.length ? ['agents', ...tools.filter((t) => t !== 'agents')] : detectTools({ home, env });
  const unknown = chosen.filter((t) => !TOOLS[t]);
  if (unknown.length) throw Object.assign(new Error(`bilinmeyen araç: ${unknown.join(', ')} (seçenekler: ${Object.keys(TOOLS).join(', ')})`), { exitCode: 2 });

  const previous = readConfig({ env, home, platform });
  const files = [];
  for (const t of chosen) {
    for (const s of GLOBAL_SKILLS) {
      const rel = path.join(TOOLS[t].skills, s, 'SKILL.md');
      const abs = path.join(home, rel);
      const text = globalSkillText(kit.copied ? kitRoot : kit.dir, s, kit.dir);
      const same = existsSync(abs) && nl(readFileSync(abs, 'utf8')) === nl(text);
      actions.push({ kind: 'skill', tool: t, path: abs, note: same ? 'güncel' : existsSync(abs) ? 'güncellendi' : 'kuruldu' });
      if (!dryRun && !same) { mkdirSync(path.dirname(abs), { recursive: true }); writeFileSync(abs, text); }
      files.push(abs);
    }
  }

  let shim = '';
  if (platform !== 'win32' && !noShim) {
    shim = path.join(home, '.local/bin/kit');
    const body = `#!/bin/sh\n# agent-env-setup: kit komutu (node scripts/kit.mjs). Kaldırmak: kit uninstall\nexec node "${kit.dir}/scripts/kit.mjs" "$@"\n`;
    const same = existsSync(shim) && readFileSync(shim, 'utf8') === body;
    actions.push({ kind: 'komut', path: shim, note: same ? 'güncel' : 'kuruldu' });
    if (!dryRun && !same) { mkdirSync(path.dirname(shim), { recursive: true }); writeFileSync(shim, body); chmodSync(shim, 0o755); }
  }

  if (!noEnv) {
    if (platform === 'win32') {
      actions.push({ kind: 'ortam', path: 'HKCU\\Environment AGENT_KIT_DIR', note: kit.dir });
      if (!dryRun && !setWinEnv('AGENT_KIT_DIR', kit.dir)) actions.push({ kind: 'uyarı', path: 'setx', note: 'AGENT_KIT_DIR yazılamadı; yapılandırma dosyası yine de kiti gösterir' });
    } else {
      const block = shellBlock(kit.dir, shim ? path.dirname(shim) : '');
      for (const f of profileFiles(home)) {
        const old = existsSync(f) ? readFileSync(f, 'utf8') : '';
        const next = stripBlock(old).replace(/\n*$/, old.trim() ? '\n\n' : '') + block;
        const same = old.includes(block);
        actions.push({ kind: 'ortam', path: f, note: same ? 'güncel' : 'AGENT_KIT_DIR bloğu yazıldı' });
        if (!dryRun && !same) writeFileSync(f, next);
      }
    }
  }

  const cfgFile = configPath({ env, home, platform });
  const config = {
    schema: 1, kitDir: kit.dir, tools: chosen, skills: GLOBAL_SKILLS, files: [...new Set([...(previous?.files ?? []), ...files])],
    shim: shim || undefined, env: !noEnv, installedAt: previous?.installedAt ?? new Date().toISOString(), updatedAt: new Date().toISOString(),
  };
  actions.push({ kind: 'yapılandırma', path: cfgFile, note: previous ? 'güncellendi' : 'yazıldı' });
  if (!dryRun) { mkdirSync(path.dirname(cfgFile), { recursive: true }); writeFileSync(cfgFile, JSON.stringify(config, null, 2) + '\n'); }
  return { kitDir: kit.dir, tools: chosen, config: cfgFile, actions };
}

export function uninstall({ env = process.env, home = os.homedir(), platform = process.platform, dryRun = false, setWinEnv = winEnv } = {}) {
  const cfgFile = configPath({ env, home, platform });
  const config = readConfig({ env, home, platform });
  const actions = [];
  for (const f of config?.files ?? []) {
    if (!existsSync(f)) continue;
    actions.push({ kind: 'skill', path: f, note: 'silindi' });
    if (!dryRun) {
      rmSync(f, { force: true });
      const dir = path.dirname(f);
      try { if (!readdirSync(dir).length) rmSync(dir, { recursive: true }); } catch { /* klasör yok */ }
    }
  }
  if (config?.shim && existsSync(config.shim) && readFileSync(config.shim, 'utf8').includes('agent-env-setup')) {
    actions.push({ kind: 'komut', path: config.shim, note: 'silindi' });
    if (!dryRun) rmSync(config.shim, { force: true });
  }
  if (platform === 'win32') {
    if (config?.env !== false) {
      actions.push({ kind: 'ortam', path: 'HKCU\\Environment AGENT_KIT_DIR', note: 'silindi' });
      if (!dryRun) setWinEnv('AGENT_KIT_DIR', null);
    }
  } else {
    for (const f of [path.join(home, '.profile'), path.join(home, '.bashrc'), path.join(home, '.zshrc')]) {
      if (!existsSync(f)) continue;
      const old = readFileSync(f, 'utf8');
      if (!old.includes(BEGIN)) continue;
      actions.push({ kind: 'ortam', path: f, note: 'AGENT_KIT_DIR bloğu silindi' });
      const rest = stripBlock(old).replace(/\n+$/, '\n');
      if (!dryRun) { if (rest.trim()) writeFileSync(f, rest); else rmSync(f, { force: true }); }
    }
  }
  if (existsSync(cfgFile)) {
    actions.push({ kind: 'yapılandırma', path: cfgFile, note: 'silindi' });
    if (!dryRun) rmSync(cfgFile, { force: true });
  }
  return { kitDir: config?.kitDir ?? '', actions };
}

function print(r, log) {
  for (const a of r.actions) log(`  [${a.kind}] ${a.path}${a.note ? ' — ' + a.note : ''}`);
}

export function runInstallCli({ kitRoot, tools = [], all = false, kitDir = '', noEnv = false, noShim = false, dryRun = false, asJson = false, log = console.log }) {
  let r;
  try { r = install(kitRoot, { tools, all, kitDir, noEnv, noShim, dryRun }); }
  catch (e) { console.error(`install: ${e.message}`); return e.exitCode ?? 1; }
  if (asJson) { process.stdout.write(JSON.stringify(r, null, 2) + '\n'); return 0; }
  log(`install${dryRun ? ' (kuru)' : ''}: kit ${r.kitDir} · araçlar: ${r.tools.join(', ')}`);
  print(r, log);
  const where = noEnv ? 'Projeler kiti yapılandırma dosyasından bulur' : 'Yeni açılan terminal AGENT_KIT_DIR değerini görür';
  log(dryRun ? 'Kuru çalıştırma: hiçbir şey yazılmadı.' : `Kurulum tamam. ${where}; geri almak için: node "${r.kitDir}/scripts/kit.mjs" uninstall`);
  return 0;
}

export function runUninstallCli({ dryRun = false, asJson = false, log = console.log }) {
  const r = uninstall({ dryRun });
  if (asJson) { process.stdout.write(JSON.stringify(r, null, 2) + '\n'); return 0; }
  if (!r.actions.length) { log('uninstall: kayıtlı kurulum yok'); return 0; }
  log(`uninstall${dryRun ? ' (kuru)' : ''}: ${r.kitDir || '?'}`);
  print(r, log);
  log('Kit klasörüne dokunulmadı; istersen elle sil.');
  return 0;
}
