// tools.mjs — ajan araçlarının kendi tanımları (ADR 0018). Tek kaynak `AGENTS.md` ve `skills/` kalır (ADR 0001);
// burada yalnız araçların onları bulması için gereken yerel yüzeyler kurulur:
//   - skill köprüsü: Claude Code `.claude/skills`, Kiro `.kiro/skills`, Codex/Antigravity/Devin `.agents/skills`
//     (sembolik bağ, Windows'ta junction; git dışı, makineye özel)
//   - oturum açılış hook'u: Claude Code `.claude/settings.json`, Codex `.codex/hooks.json` → SessionStart
//     `node <bin>/kit.mjs open --hook` (açılış raporu ve kit hizası bağlama girer; çıkış hep 0)
//   - Kiro ve Antigravity AGENTS.md'yi kendisi okur; hook biçimleri araştırmada doğrulanmadı, dosya üretilmez.
// Proje `agent.config.json` → `agentTools` (ör. ["claude-code","codex"]) verirse yalnız onlar kurulur.
// Fonksiyonlar tekrar çalıştırılabilir; dryRun yazmaz. Dönen dizi { path, reason } (değişen / değişecek).
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmdirSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const TOOLS = {
  'claude-code': { skills: '.claude/skills', hook: '.claude/settings.json' },
  codex: { skills: '.agents/skills', hook: '.codex/hooks.json' },
  kiro: { skills: '.kiro/skills' },
  antigravity: { skills: '.agents/skills' },
  devin: { skills: '.agents/skills' },
};
export const BRIDGES = [...new Set(Object.values(TOOLS).map((t) => t.skills))];
const HOOK_MARK = /kit\.mjs["']?\s+open\b/;

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8').replace(/^﻿/, ''));

export function selectedTools(root) {
  let list = null;
  try { list = readJson(path.join(root, 'agent.config.json')).agentTools; } catch { /* künyesiz */ }
  const ids = Array.isArray(list) && list.length ? list.map(String).filter((t) => TOOLS[t]) : Object.keys(TOOLS);
  return ids;
}

// Tek köprü: yoksa kurar, boş gerçek dizini köprüyle değiştirir, başka yere giden bağı ya da dolu dizini ezmez.
// Döner: made | kept | blocked | planned | none (skills/ yok).
export function linkSkill(root, rel, { dryRun = false } = {}) {
  const skills = path.join(root, 'skills');
  if (!existsSync(skills)) return 'none';
  const link = path.join(root, rel);
  let st = null;
  try { st = lstatSync(link); } catch { /* yok */ }
  if (st) {
    if (st.isSymbolicLink()) {
      try { if (realpathSync(link) === realpathSync(skills)) return 'kept'; } catch { /* kırık bağ */ }
      return 'blocked';
    }
    if (!(st.isDirectory() && readdirSync(link).length === 0)) return 'blocked';
    if (dryRun) return 'planned';
    rmdirSync(link);
  }
  if (dryRun) return 'planned';
  mkdirSync(path.dirname(link), { recursive: true });
  if (process.platform === 'win32') symlinkSync(skills, link, 'junction'); // yönetici hakkı gerekmez
  else symlinkSync(path.relative(path.dirname(link), skills), link, 'dir');
  return 'made';
}

export function hookCommand(root) {
  const bin = existsSync(path.join(root, '.agents/bin/kit.mjs')) ? '.agents/bin' : 'scripts';
  return `node ${bin}/kit.mjs open --hook`;
}

// SessionStart girdisini ekler ya da (kit'in yönettiği girdi değiştiyse) günceller; diğer ayarlara dokunmaz.
export function ensureSessionHook(root, rel, { dryRun = false } = {}) {
  const file = path.join(root, rel);
  const command = hookCommand(root);
  let data = {};
  if (existsSync(file)) {
    try { data = readJson(file); } catch { return { path: rel, reason: 'JSON okunamadı; hook elle eklenmeli', manual: true }; }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return { path: rel, reason: 'beklenmeyen biçim; hook elle eklenmeli', manual: true };
  }
  const hooks = (data.hooks ??= {});
  const groups = Array.isArray(hooks.SessionStart) ? hooks.SessionStart : (hooks.SessionStart = []);
  const entry = { type: 'command', command, timeout: 60 };
  for (const g of groups) {
    for (const h of Array.isArray(g?.hooks) ? g.hooks : []) {
      if (!HOOK_MARK.test(String(h?.command ?? ''))) continue;
      if (h.command === command) return null;
      if (!dryRun) { h.command = command; writeFileSync(file, JSON.stringify(data, null, 2) + '\n'); }
      return { path: rel, reason: 'oturum açılış hook komutu güncellendi' };
    }
  }
  groups.push({ matcher: 'startup|resume|clear|compact', hooks: [entry] });
  if (!dryRun) { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(data, null, 2) + '\n'); }
  return { path: rel, reason: 'oturum açılış hook\'u (SessionStart → kit.mjs open --hook)' };
}

export function toolSurfaces(root, { dryRun = false } = {}) {
  const ids = selectedTools(root);
  const out = [];
  for (const rel of [...new Set(ids.map((t) => TOOLS[t].skills))]) {
    const r = linkSkill(root, rel, { dryRun });
    if (r === 'made' || r === 'planned') out.push({ path: rel, reason: 'skill köprüsü → skills/' });
  }
  for (const t of ids) {
    if (!TOOLS[t].hook) continue;
    const c = ensureSessionHook(root, TOOLS[t].hook, { dryRun });
    if (c) out.push(c);
  }
  return out;
}
