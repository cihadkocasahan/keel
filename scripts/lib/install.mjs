// install.mjs — makine kurulumu (ADR 0021): keel klasörünü kullanıcı düzeyinde kaydeder, seçilen ajan araçlarına
// global skill'leri kurar; uninstall hepsini geri alır. Proje dosyasına dokunmaz, sır yazmaz, ağa çıkmaz.
//
//   node scripts/keel.mjs install [--claude --codex --kiro --antigravity --agents] [--all] [--keel-dir <klasör>]
//                                [--no-env] [--no-shim] [--dry-run] [--json]
//   node scripts/keel.mjs install --list [--json]
//   node scripts/keel.mjs uninstall [--dry-run]
//
// Kaydedilenler:
//   yapılandırma  Windows %APPDATA%\keel\config.json · diğerleri $XDG_CONFIG_HOME (~/.config)/keel/config.json
//                 (KEEL_CONFIG ile değişir): keelDir, araçlar, kurulan dosyalar. Eski ad (agent-env-setup/config.json)
//                 aynı içerikle yazılır: eski keel kopyasını taşıyan projeler onu okur (ADR 0032)
//   ortam         KEEL_HOME ve eski AGENT_KIT_DIR — Windows kullanıcı ortamı (HKCU\Environment, setx); diğerleri
//                 ~/.profile, varsa ~/.bashrc ve ~/.zshrc içinde işaretli blok
//   komut         ~/.local/bin/keel ve keel → <keel>/scripts/keel.mjs (bulunulan projeyi hedefler). Windows'ta PowerShell ve cmd için .cmd, Git Bash
//                 için uzantısız dosya; ~/.local/bin PATH'te değil ama npm klasörü PATH'teyse oraya yazılır
//   skill         araç başına global skill klasörü: project-bootstrap, keel-kurulum (keel yolu içine yazılır)
// Araç bayrağı yoksa makinede bulunan araçlar seçilir (kullanıcı dizini ya da PATH'te komutu); ~/.agents/skills her zaman.
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { KEEL_ENV_WRITE, KEEL_ENV_CLEAR, KEEL_NAME, LEGACY_KEEL_NAME, configPath, isKeelRoot, keelVersionAt, legacyConfigPath, readConfig, versionNewer } from './util.mjs';

export { configPath, readConfig };

export const GLOBAL_SKILLS = ['project-bootstrap', 'keel-kurulum'];
const BEGIN = `# >>> ${KEEL_NAME} >>>`;
const END = `# <<< ${KEEL_NAME} <<<`;
// Eski adla yazılmış blok da tanınır ve yenisiyle değişir.
const MARKERS = [[BEGIN, END], [`# >>> ${LEGACY_KEEL_NAME} >>>`, `# <<< ${LEGACY_KEEL_NAME} <<<`]];
const SHIMS = [KEEL_NAME, 'kit'];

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

// Global skill metni: keel içi göreli komutlar kurulu Keel’in mutlak yoluna çevrilir; skill her klasörden çalışır.
export function globalSkillText(srcKeel, name, keelDir = srcKeel) {
  const keel = keelDir.split(path.sep).join('/');
  const src = readFileSync(path.join(srcKeel, 'skills', name, 'SKILL.md'), 'utf8');
  return src
    .replace(/node scripts\/keel\.mjs/g, `node "${keel}/scripts/keel.mjs"`)
    .replace(/<keel>\//g, `${keel}/`)
    .replace(/`BOOTSTRAP\.md`/g, `\`${keel}/BOOTSTRAP.md\``);
}

// npx önbelleğinden çalışan keel geçicidir: kalıcı klasöre kopyalanır (git klonu varsa ona dokunulmaz).
function stableKeel(keelRoot, { home, keelDir }) {
  const target = path.resolve(keelDir || path.join(home, `.${KEEL_NAME}`));
  if (path.resolve(keelRoot) === target) return { dir: target, copied: false };
  if (!keelDir && !/[\\/]_npx[\\/]/.test(keelRoot)) return { dir: path.resolve(keelRoot), copied: false };
  // Git klonuna dokunulmaz; önceki npx kopyası daha eskiyse yenisiyle değişir (npx keel-kit@latest install).
  if (isKeelRoot(target) && (existsSync(path.join(target, '.git')) || !versionNewer(keelVersionAt(keelRoot), keelVersionAt(target)))) return { dir: target, copied: false };
  return { dir: target, copied: true, from: keelRoot, replace: isKeelRoot(target) };
}

function profileFiles(home) {
  const files = [path.join(home, '.profile')];
  for (const f of ['.bashrc', '.zshrc']) if (existsSync(path.join(home, f))) files.push(path.join(home, f));
  return files;
}

const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function stripBlock(text) {
  let out = text;
  for (const [b, e] of MARKERS) out = out.replace(new RegExp(`\\n?${esc(b)}[\\s\\S]*?${esc(e)}\\n?`, 'g'), '\n');
  return out.replace(/\n{3,}$/, '\n\n');
}
const hasBlock = (text) => MARKERS.some(([b]) => text.includes(b));

function shellBlock(keelDir, shimDir) {
  const lines = [BEGIN, ...KEEL_ENV_WRITE.map((k) => `export ${k}="${keelDir}"`)];
  if (shimDir) lines.push(`case ":$PATH:" in *":${shimDir}:"*) ;; *) export PATH="${shimDir}:$PATH" ;; esac`);
  lines.push(END);
  return lines.join('\n') + '\n';
}

// Windows'ta komutun klasörü: PATH'te olan ilk aday; hiçbiri yoksa ~/.local/bin (PATH kullanıcıya bırakılır).
function winShimDir(home, env) {
  const norm = (d) => path.resolve(d).toLowerCase();
  const dirs = String(env.PATH || env.Path || '').split(path.delimiter).filter(Boolean).map(norm);
  const local = path.join(home, '.local/bin');
  const found = [local, env.APPDATA && path.join(env.APPDATA, 'npm')].filter(Boolean).find((d) => dirs.includes(norm(d)));
  return { dir: found ?? local, onPath: !!found };
}

// Komut dosyaları: [yol, içerik]. cmd dosyayı OEM kod sayfasıyla okur; ASCII dışı keel yolu bu yüzden .cmd içine
// değil, yanındaki başlatıcıya yüzde kodlu adres olarak yazılır.
// keel.ps1 bilerek yazılmaz: betik izni kapalı PowerShell (Windows varsayılanı) onu seçip reddeder, komut hiç çalışmaz.
function shimFiles(dir, keelDir, platform) {
  const abs = path.join(keelDir, 'scripts', 'keel.mjs');
  const sh = (platform === 'win32' ? abs.replace(/\\/g, '/') : abs).replace(/'/g, "'\\''");
  const shBody = `#!/bin/sh\n# ${KEEL_NAME}: keel komutu. Kaldırmak: ${KEEL_NAME} uninstall\nexec node '${sh}' "$@"\n`;
  const out = [];
  let target = abs.replace(/%/g, '%%');
  if (platform === 'win32' && /[^\x20-\x7e]/.test(abs)) {
    out.push([path.join(dir, `${KEEL_NAME}-baslat.mjs`), `// ${KEEL_NAME}: keel komutu. Kaldırmak: ${KEEL_NAME} uninstall\nimport '${pathToFileURL(abs).href.replace(/'/g, '%27')}';\n`]);
    target = `%~dp0${KEEL_NAME}-baslat.mjs`;
  }
  for (const name of SHIMS) {
    if (platform === 'win32') out.push([path.join(dir, `${name}.cmd`), `@echo off\r\nrem ${KEEL_NAME}: keel komutu. Kaldirmak: ${KEEL_NAME} uninstall\r\nnode "${target}" %*\r\n`]);
    out.push([path.join(dir, name), shBody]);
  }
  return out;
}
// Yalnız bizim yazdığımız dosya ezilir ve silinir; npm ya da başka bir program aynı adı kullanabilir.
const OURS = /^(?:#|rem|\/\/) (?:keel|agent-env-setup): (?:keel|kit) komutu/m;
const isOurs = (p) => { try { return OURS.test(readFileSync(p, 'utf8')); } catch { return false; } };

function winEnv(name, value) {
  const r = value === null
    ? spawnSync('reg', ['delete', 'HKCU\\Environment', '/v', name, '/f'], { encoding: 'utf8' })
    : spawnSync('setx', [name, value], { encoding: 'utf8' });
  return r.status === 0;
}

const validJson = (f) => { try { JSON.parse(readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); return true; } catch { return false; } };

export function install(keelRoot, {
  tools = [], all = false, keelDir = '', env = process.env, home = os.homedir(), platform = process.platform,
  noEnv = false, noShim = false, dryRun = false, setWinEnv = winEnv,
} = {}) {
  const actions = [];
  const keel = stableKeel(keelRoot, { home, keelDir });
  if (keel.copied) {
    actions.push({ kind: 'keel', path: keel.dir, note: `keel kalıcı klasöre ${keel.replace ? 'yeni sürümüyle yeniden ' : ''}kopyalandı (${keel.from})` });
    if (!dryRun) {
      if (keel.replace) rmSync(keel.dir, { recursive: true, force: true });
      cpSync(keel.from, keel.dir, { recursive: true, filter: (src) => !/[\\/](node_modules|\.git)$/.test(src) });
    }
  }
  const chosen = all ? Object.keys(TOOLS) : tools.length ? ['agents', ...tools.filter((t) => t !== 'agents')] : detectTools({ home, env });
  const unknown = chosen.filter((t) => !TOOLS[t]);
  if (unknown.length) throw Object.assign(new Error(`bilinmeyen araç: ${unknown.join(', ')} (seçenekler: ${Object.keys(TOOLS).join(', ')})`), { exitCode: 2 });

  const previous = readConfig({ env, home, platform });
  const broken = configPath({ env, home, platform });
  if (existsSync(broken) && !validJson(broken)) {
    actions.push({ kind: 'uyarı', path: `${broken}.bozuk`, note: 'makine kaydı okunamadı; kopyası saklandı, commit kimliğini committer ile yeniden kaydet' });
    if (!dryRun) writeFileSync(`${broken}.bozuk`, readFileSync(broken));
  }
  const files = [];
  for (const t of chosen) {
    for (const s of GLOBAL_SKILLS) {
      const rel = path.join(TOOLS[t].skills, s, 'SKILL.md');
      const abs = path.join(home, rel);
      const text = globalSkillText(keel.copied ? keelRoot : keel.dir, s, keel.dir);
      const same = existsSync(abs) && nl(readFileSync(abs, 'utf8')) === nl(text);
      actions.push({ kind: 'skill', tool: t, path: abs, note: same ? 'güncel' : existsSync(abs) ? 'güncellendi' : 'kuruldu' });
      if (!dryRun && !same) { mkdirSync(path.dirname(abs), { recursive: true }); writeFileSync(abs, text); }
      files.push(abs);
    }
  }

  const shims = [];
  if (!noShim) {
    const { dir, onPath: visible } = platform === 'win32' ? winShimDir(home, env) : { dir: path.join(home, '.local/bin'), onPath: true };
    for (const [p, body] of shimFiles(dir, keel.dir, platform)) {
      const old = existsSync(p) ? readFileSync(p, 'utf8') : null;
      if (old !== null && !OURS.test(old)) { actions.push({ kind: 'komut', path: p, note: 'başka bir programın dosyası, dokunulmadı' }); continue; }
      actions.push({ kind: 'komut', path: p, note: old === body ? 'güncel' : old === null ? 'kuruldu' : 'güncellendi' });
      if (!dryRun && old !== body) { mkdirSync(dir, { recursive: true }); writeFileSync(p, body); if (platform !== 'win32') chmodSync(p, 0o755); }
      shims.push(p);
    }
    if (!visible) actions.push({ kind: 'uyarı', path: dir, note: `PATH üzerinde değil; ekleyene kadar ${KEEL_NAME} yerine node scripts/keel.mjs kullan` });
  }
  const shim = shims[0] ?? '';

  if (!noEnv) {
    if (platform === 'win32') {
      for (const k of KEEL_ENV_WRITE) {
        actions.push({ kind: 'ortam', path: `HKCU\\Environment ${k}`, note: keel.dir });
        if (!dryRun && !setWinEnv(k, keel.dir)) actions.push({ kind: 'uyarı', path: 'setx', note: `${k} yazılamadı; yapılandırma dosyası yine de Keel’i gösterir` });
      }
    } else {
      const block = shellBlock(keel.dir, shim ? path.dirname(shim) : '');
      for (const f of profileFiles(home)) {
        const old = existsSync(f) ? readFileSync(f, 'utf8') : '';
        const next = stripBlock(old).replace(/\n*$/, old.trim() ? '\n\n' : '') + block;
        const same = old.includes(block);
        actions.push({ kind: 'ortam', path: f, note: same ? 'güncel' : 'KEEL_HOME bloğu yazıldı' });
        if (!dryRun && !same) writeFileSync(f, next);
      }
    }
  }

  const cfgFile = configPath({ env, home, platform });
  // Makine kaydının öbür alanları (committer, gizli) kalır; --no-shim önceki komutun kaydını silmez.
  const allShims = [...new Set([...(previous?.shims ?? []).filter(isOurs), ...shims])];
  const config = {
    ...previous, schema: 1, keelDir: keel.dir, tools: chosen, skills: GLOBAL_SKILLS, files: [...new Set([...(previous?.files ?? []), ...files])],
    shim: allShims[0], shims: allShims.length ? allShims : undefined, env: !noEnv, installedAt: previous?.installedAt ?? new Date().toISOString(), updatedAt: new Date().toISOString(),
  };
  actions.push({ kind: 'yapılandırma', path: cfgFile, note: previous ? 'güncellendi' : 'yazıldı' });
  const legacy = legacyConfigPath({ env, home, platform });
  if (legacy) actions.push({ kind: 'yapılandırma', path: legacy, note: 'eski ad, eski keel kopyalı projeler için' });
  if (!dryRun) for (const f of [cfgFile, legacy].filter(Boolean)) { mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, JSON.stringify(config, null, 2) + '\n'); }
  return { keelDir: keel.dir, tools: chosen, config: cfgFile, actions };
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
  for (const p of new Set([...(config?.shims ?? []), config?.shim].filter(Boolean))) {
    if (!isOurs(p)) continue;
    actions.push({ kind: 'komut', path: p, note: 'silindi' });
    if (!dryRun) rmSync(p, { force: true });
  }
  if (platform === 'win32') {
    if (config?.env !== false) {
      for (const k of KEEL_ENV_CLEAR) {
        actions.push({ kind: 'ortam', path: `HKCU\\Environment ${k}`, note: 'silindi' });
        if (!dryRun) setWinEnv(k, null);
      }
    }
  } else {
    for (const f of [path.join(home, '.profile'), path.join(home, '.bashrc'), path.join(home, '.zshrc')]) {
      if (!existsSync(f)) continue;
      const old = readFileSync(f, 'utf8');
      if (!hasBlock(old)) continue;
      actions.push({ kind: 'ortam', path: f, note: 'KEEL_HOME bloğu silindi' });
      const rest = stripBlock(old).replace(/\n+$/, '\n');
      if (!dryRun) { if (rest.trim()) writeFileSync(f, rest); else rmSync(f, { force: true }); }
    }
  }
  for (const f of [cfgFile, legacyConfigPath({ env, home, platform })].filter(Boolean)) {
    if (!existsSync(f)) continue;
    actions.push({ kind: 'yapılandırma', path: f, note: 'silindi' });
    if (!dryRun) rmSync(f, { force: true });
  }
  return { keelDir: config?.keelDir ?? config?.kitDir ?? '', actions };
}

// Kurulu araçlar: makinede var mı, global skill'ler kurulu ve bu Keel’le aynı mı. Hiçbir şey yazmaz.
export function installed(keelRoot, { env = process.env, home = os.homedir(), platform = process.platform } = {}) {
  const config = readConfig({ env, home, platform });
  const found = detectTools({ home, env });
  const keelDir = config?.keelDir || config?.kitDir || keelRoot;
  const tools = Object.entries(TOOLS).map(([id, t]) => {
    const state = GLOBAL_SKILLS.map((s) => {
      const f = path.join(home, t.skills, s, 'SKILL.md');
      return !existsSync(f) ? 'yok' : nl(readFileSync(f, 'utf8')) === nl(globalSkillText(keelRoot, s, keelDir)) ? 'güncel' : 'eski';
    });
    const skills = state.every((x) => x === 'güncel') ? 'güncel' : state.every((x) => x === 'yok') ? 'yok' : state.includes('yok') ? 'eksik' : 'eski';
    return { id, name: t.name, found: found.includes(id), skills, dir: path.join(home, t.skills) };
  });
  return { keelDir: config?.keelDir ?? config?.kitDir ?? '', node: process.versions.node, tools };
}

export function runInstallListCli({ keelRoot, asJson = false, log = console.log }) {
  const r = installed(keelRoot);
  if (asJson) { process.stdout.write(JSON.stringify(r, null, 2) + '\n'); return 0; }
  log(`keel: ${r.keelDir || 'kayıtlı kurulum yok'} · Node ${r.node}`);
  for (const t of r.tools) log(`  ${t.id.padEnd(12)} ${t.found ? 'makinede var' : 'bulunamadı  '} · skill ${t.skills} · ${t.dir}`);
  if (r.tools.some((t) => t.found && t.skills !== 'güncel')) log('Tazelemek için: node scripts/keel.mjs install');
  return 0;
}

function print(r, log) {
  for (const a of r.actions) log(`  [${a.kind}] ${a.path}${a.note ? ' — ' + a.note : ''}`);
}

export function runInstallCli({ keelRoot, tools = [], all = false, keelDir = '', noEnv = false, noShim = false, dryRun = false, asJson = false, log = console.log }) {
  let r;
  try { r = install(keelRoot, { tools, all, keelDir, noEnv, noShim, dryRun }); }
  catch (e) { console.error(`install: ${e.message}`); return e.exitCode ?? 1; }
  if (asJson) { process.stdout.write(JSON.stringify(r, null, 2) + '\n'); return 0; }
  log(`install${dryRun ? ' (kuru)' : ''}: keel ${r.keelDir} · araçlar: ${r.tools.join(', ')}`);
  print(r, log);
  const where = noEnv ? 'Projeler Keel’i yapılandırma dosyasından bulur' : 'Yeni açılan terminal KEEL_HOME değerini görür';
  log(dryRun ? 'Kuru çalıştırma: hiçbir şey yazılmadı.' : `Kurulum tamam. ${where}; geri almak için: node "${r.keelDir}/scripts/keel.mjs" uninstall`);
  return 0;
}

export function runUninstallCli({ dryRun = false, asJson = false, log = console.log }) {
  const r = uninstall({ dryRun });
  if (asJson) { process.stdout.write(JSON.stringify(r, null, 2) + '\n'); return 0; }
  if (!r.actions.length) { log('uninstall: kayıtlı kurulum yok'); return 0; }
  log(`uninstall${dryRun ? ' (kuru)' : ''}: ${r.keelDir || '?'}`);
  print(r, log);
  log('Keel klasörüne dokunulmadı; istersen elle sil.');
  return 0;
}
