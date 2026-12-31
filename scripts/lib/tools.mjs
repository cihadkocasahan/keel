// tools.mjs — ajan araçlarının kendi tanımları (ADR 0018). Tek kaynak `AGENTS.md` ve `skills/` kalır (ADR 0001);
// burada yalnız araçların onları bulması için gereken yerel yüzeyler kurulur:
//   - skill köprüsü: Claude Code `.claude/skills`, Kiro `.kiro/skills`, Codex/Antigravity/Devin `.agents/skills`
//     (sembolik bağ, Windows'ta junction; git dışı, makineye özel)
//   - oturum açılış hook'u: Claude Code `.claude/settings.json`, Codex `.codex/hooks.json` → SessionStart
//     `node <bin>/keel.mjs open --hook` (açılış raporu ve keel hizası bağlama girer; çıkış hep 0)
//   - sohbet kaydı hook'ları: Stop, PreCompact, SessionEnd → `keel.mjs sohbet hook` (yalnız kayıt yolunu veren araçlar)
//   - Kiro ve Antigravity AGENTS.md'yi kendisi okur; hook biçimleri araştırmada doğrulanmadı, dosya üretilmez.
// Proje `agent.config.json` → `agentTools` (ör. ["claude-code","codex"]) verirse yalnız onlar kurulur.
// Fonksiyonlar tekrar çalıştırılabilir; dryRun yazmaz. Dönen dizi { path, reason } (değişen / değişecek).
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmdirSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { cardFor, chatHooksEnabled } from './harness.mjs';
import { pythonwAvailable, wscriptAvailable } from './util.mjs';

// chat: sohbet kaydı düzeyi. otomatik = hook her yanıtta yazar; hatırlatmalı = araç kayıt yolunu vermez, checkpoint ve
// kapat hatırlatır; yok = kayıt tutulamaz. Adaptör dosyası aynı düzeyi yazar (tests/tools.test.mjs karşılaştırır).
export const TOOLS = {
  'claude-code': { skills: '.claude/skills', hook: '.claude/settings.json', chat: 'otomatik' },
  codex: { skills: '.agents/skills', hook: '.codex/hooks.json', chat: 'otomatik' },
  kiro: { skills: '.kiro/skills', chat: 'hatırlatmalı' },
  antigravity: { skills: '.agents/skills', chat: 'hatırlatmalı' },
  devin: { skills: '.agents/skills', hook: '.devin/hooks.v1.json', chat: 'otomatik' },
};
export const BRIDGES = [...new Set(Object.values(TOOLS).map((t) => t.skills))];
const HOOK_MARK = /keel\.mjs["']?\s+open\b|keel-hidden\.(?:py|js)["']?\s+open\b/;

// Hook komutunun gizli sarmalayıcısını döner; sarmalanamıyorsa null.
// Birincil wscript.exe + keel-hidden.js (WSH her Windows'ta var, Python gerekmez);
// yedek pythonw.exe + keel-hidden.py. İkisi de GUI alt sisteminde çalışır, konsol açmaz.
// Döner: { cmd: 'wscript'|'pythonw', file: '<bin>/keel-hidden.js|.py' }.
export function hiddenHook(root) {
  if (process.platform !== 'win32') return null;
  const bin = existsSync(path.join(root, '.agents/bin/keel.mjs')) ? '.agents/bin' : 'scripts';
  if (wscriptAvailable() && existsSync(path.join(root, bin, 'keel-hidden.js'))) return { cmd: 'wscript', file: `${bin}/keel-hidden.js` };
  if (pythonwAvailable() && existsSync(path.join(root, bin, 'keel-hidden.py'))) return { cmd: 'pythonw', file: `${bin}/keel-hidden.py` };
  return null;
}

export function hookBin(root) {
  return existsSync(path.join(root, '.agents/bin/keel.mjs')) ? '.agents/bin' : 'scripts';
}

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8').replace(/^﻿/, ''));
// `.devin/hooks.v1.json` olayları dosyanın kendisinde tutar; öbür ayar dosyaları "hooks" anahtarının altında.
const flatHooks = (rel) => rel.endsWith('hooks.v1.json');
const hookBox = (data, rel) => (flatHooks(rel) ? data : (data.hooks ??= {}));

export function selectedTools(root) {
  let list = null;
  try { list = cardFor(root)?.agentTools; } catch { /* künyesiz */ }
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
  const bin = hookBin(root);
  const hidden = hiddenHook(root);
  return hidden ? `${hidden.cmd} "${hidden.file}" open --hook` : `node ${bin}/keel.mjs open --hook`;
}

// SessionStart girdisini ekler ya da (keel'in yönettiği girdi değiştiyse) günceller; diğer ayarlara dokunmaz.
export function ensureSessionHook(root, rel, { dryRun = false } = {}) {
  const file = path.join(root, rel);
  const command = hookCommand(root);
  let data = {};
  if (existsSync(file)) {
    try { data = readJson(file); } catch { return { path: rel, reason: 'JSON okunamadı; hook elle eklenmeli', manual: true }; }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return { path: rel, reason: 'beklenmeyen biçim; hook elle eklenmeli', manual: true };
  }
  const hooks = hookBox(data, rel);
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
  return { path: rel, reason: 'oturum açılış hook\'u (SessionStart → keel.mjs open --hook)' };
}

// Sohbet kaydı hook'ları (ADR 0042). Çalışma klasörü oturumda değişebilir: Claude Code proje kökünü kendisi verir.
// Araç ayarı ile Keel kopyası aynı sürümde olmayabilir: `sohbet hook` adını 0.52.0 ve öncesi de bilir, `chat hook` adını bilmez.
const CHAT_MARK = /keel\.mjs["']?\s+(?:sohbet|chat)\s+hook\b|keel-hidden\.(?:py|js)["']?\s+(?:sohbet|chat)\s+hook\b/;
const CHAT_HOOKS = {
  '.claude/settings.json': { cmd: (bin, hidden) => hidden ? `${hidden.cmd} "\${CLAUDE_PROJECT_DIR}/${hidden.file}" sohbet hook` : `node "\${CLAUDE_PROJECT_DIR}/${bin}/keel.mjs" sohbet hook`, end: 10 },
  '.codex/hooks.json': { cmd: (bin, hidden) => hidden ? `${hidden.cmd} ${hidden.file} sohbet hook` : `node ${bin}/keel.mjs sohbet hook`, end: 3 }, // Codex SessionEnd üst sınırı 3 sn
  // Devin transcript_path vermez; history_*.md SessionEnd'de bulunur (sohbet.mjs). Stop her turda
  // ateşlenir ve host konsol penceresini gizlemediğinden görünür flash üretir; SessionEnd tek başına
  // döküm + özeti yazdığından Stop hook'u kurulmaz (oturum→dosya eşleşmesi yalnız session sonunu yakalar).
  '.devin/hooks.v1.json': { cmd: (bin, hidden) => hidden ? `${hidden.cmd} ${hidden.file} sohbet hook` : `node ${bin}/keel.mjs sohbet hook`, events: ['SessionEnd'], end: 10, sync: true },
};
export function ensureChatHooks(root, rel, { dryRun = false } = {}) {
  const spec = CHAT_HOOKS[rel];
  const file = path.join(root, rel);
  if (!spec) return null;
  let data = {};
  if (existsSync(file)) { try { data = readJson(file); } catch { return null; } } // bozuk JSON'u ensureSessionHook bildirir
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const hooks = hookBox(data, rel);
  // Makine ayarı chatHooks=false: kendi sohbet hook'larımızı tüm olaylardan sökeriz.
  if (!chatHooksEnabled()) {
    let stripped = false;
    for (const event of Object.keys(hooks)) {
      if (!Array.isArray(hooks[event])) continue;
      const kept = hooks[event].map((g) => (Array.isArray(g?.hooks) ? { ...g, hooks: g.hooks.filter((h) => !CHAT_MARK.test(String(h?.command ?? ''))) } : g)).filter((g) => !Array.isArray(g?.hooks) || g.hooks.length);
      if (JSON.stringify(kept) !== JSON.stringify(hooks[event])) {
        if (kept.length) hooks[event] = kept; else delete hooks[event];
        stripped = true;
      }
    }
    if (!stripped) return null;
    if (!dryRun) { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(data, null, 2) + '\n'); }
    return { path: rel, reason: 'sohbet hook\'ları kapalı (chatHooks=false) — kendi kayıtlar söküldü' };
  }
  const command = spec.cmd(hookBin(root), hiddenHook(root));
  const events = spec.events ?? ['Stop', 'PreCompact', 'SessionEnd'];
  let changed = false;
  for (const event of events) {
    const groups = Array.isArray(hooks[event]) ? hooks[event] : (hooks[event] = []);
    const isMine = (h) => CHAT_MARK.test(String(h?.command ?? ''));
    const mine = groups.flatMap((g) => (Array.isArray(g?.hooks) ? g.hooks : [])).find(isMine);
    // Aynı olayda ikinci sohbet hook'u dökümü iki kez yazar: ilki kalır, kullanıcının öteki hook'larına dokunulmaz.
    const extra = (h) => isMine(h) && h !== mine;
    if (groups.some((g) => Array.isArray(g?.hooks) && g.hooks.some(extra))) {
      hooks[event] = groups.map((g) => (Array.isArray(g?.hooks) && g.hooks.some(extra) ? { ...g, hooks: g.hooks.filter((h) => !extra(h)) } : g)).filter((g) => !Array.isArray(g?.hooks) || g.hooks.length);
      changed = true;
    }
    if (mine) { if (mine.command !== command) { mine.command = command; changed = true; } continue; }
    const entry = spec.sync || event === 'SessionEnd' ? { type: 'command', command, timeout: spec.end } : { type: 'command', command, async: true, timeout: 60 };
    groups.push({ hooks: [entry] });
    changed = true;
  }
  // Kapsam daraldıysa (ör. devin Stop kaldırıldı) eski olaylarda kalan kendi hook'larımızı da temizle.
  for (const event of Object.keys(hooks)) {
    if (events.includes(event) || !Array.isArray(hooks[event])) continue;
    const groups = hooks[event];
    const kept = groups.map((g) => (Array.isArray(g?.hooks) ? { ...g, hooks: g.hooks.filter((h) => !CHAT_MARK.test(String(h?.command ?? ''))) } : g)).filter((g) => !Array.isArray(g?.hooks) || g.hooks.length);
    if (JSON.stringify(kept) !== JSON.stringify(groups)) {
      if (kept.length) hooks[event] = kept; else delete hooks[event];
      changed = true;
    }
  }
  if (!changed) return null;
  if (!dryRun) { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(data, null, 2) + '\n'); }
  return { path: rel, reason: `sohbet kaydı hook'ları (${events.join(', ')} → keel.mjs sohbet hook)` };
}

// Açılış raporu: bu araçta sohbet nasıl kaydediliyor?
export function chatLevel(root, tool) {
  const t = TOOLS[tool];
  if (!t) return '';
  if (t.chat !== 'otomatik') return t.chat;
  let text = '';
  try { text = readFileSync(path.join(root, t.hook), 'utf8'); } catch { /* yok */ }
  return CHAT_MARK.test(text.replace(/\\"/g, '"')) ? t.chat : 'hook kurulu değil';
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
    const found = [ensureSessionHook(root, TOOLS[t].hook, { dryRun }), ensureChatHooks(root, TOOLS[t].hook, { dryRun })].filter(Boolean);
    if (found.length) out.push({ ...found[0], reason: found.map((c) => c.reason).join('; ') });
  }
  return out;
}
