// link-skills.mjs — kit/proje `skills/` klasörünü platformların okuduğu dizinlere köprüler.
// PowerShell GEREKMEZ; Windows (junction), Linux ve macOS (symlink) üzerinde çalışır.
// Kopya yok: tek kaynak `skills/` kalır (ADR 0001). Var olan GERÇEK dizine dokunmaz.
//
//   node scripts/link-skills.mjs                       # bu klasör
//   node scripts/link-skills.mjs --project <klasör>    # başka proje/kit
//   node scripts/link-skills.mjs --targets agents,claude,kiro   (varsayılan: üçü)
//   node scripts/link-skills.mjs --dry-run
//
// Hedefler (platformların yetenek dizini; research/2026-11-16-*.md):
//   agents -> .agents/skills   Codex, Devin, Antigravity, Cursor, Zed, Gemini CLI (alias)
//   claude -> .claude/skills   Claude Code (.agents/skills'i OKUMAZ)
//   kiro   -> .kiro/skills     Kiro
import { existsSync, lstatSync, mkdirSync, readdirSync, readlinkSync, realpathSync, rmdirSync, symlinkSync } from 'node:fs';
import path from 'node:path';

const TARGETS = { agents: '.agents/skills', claude: '.claude/skills', kiro: '.kiro/skills' };
const argv = process.argv.slice(2);
const opt = (name, def) => { const i = argv.indexOf(name); return i >= 0 && argv[i + 1] ? argv[i + 1] : def; };
const dry = argv.includes('--dry-run');
const root = path.resolve(opt('--project', process.cwd()));
const wanted = opt('--targets', 'agents,claude,kiro').split(',').map((s) => s.trim()).filter(Boolean);

const skills = path.join(root, 'skills');
if (!existsSync(skills)) {
  console.log(`[ATLA] ${root}: skills/ yok, köprülenecek bir şey yok.`);
  process.exit(0);
}

let made = 0, kept = 0, blocked = 0;
for (const key of wanted) {
  const rel = TARGETS[key];
  if (!rel) { console.log(`[HATA] bilinmeyen hedef: ${key} (agents|claude|kiro)`); process.exit(2); }
  const link = path.join(root, rel);
  let st = null;
  try { st = lstatSync(link); } catch { /* yok */ }
  if (st) {
    if (st.isSymbolicLink()) {
      let same = false;
      try { same = realpathSync(link) === realpathSync(skills); } catch { /* kırık link */ }
      if (same) { kept++; console.log(`[VAR]   ${rel} -> skills (zaten köprü)`); continue; }
      console.log(`[ENGEL] ${rel} başka bir yere işaret ediyor (${readlinkSync(link)}); elle incele.`);
      blocked++; continue;
    }
    if (st.isDirectory() && readdirSync(link).length === 0) {
      // Boş gerçek dizin (eski init'in bıraktığı) bilgi taşımaz: köprüyle değiştirilir.
      if (dry) { console.log(`[PLAN]  ${rel} (boş dizin) -> skills`); continue; }
      rmdirSync(link);
    } else {
      console.log(`[ENGEL] ${rel} gerçek bir dizin/dosya; ezilmedi. İçeriği skills/ ile birleştirmek sana kalmış.`);
      blocked++; continue;
    }
  }
  if (dry) { console.log(`[PLAN]  ${rel} -> skills`); continue; }
  mkdirSync(path.dirname(link), { recursive: true });
  if (process.platform === 'win32') symlinkSync(skills, link, 'junction'); // junction: yönetici hakkı gerekmez
  else symlinkSync(path.relative(path.dirname(link), skills), link, 'dir');
  made++; console.log(`[KUR]   ${rel} -> skills`);
}
console.log(`link-skills: ${made} kuruldu, ${kept} zaten vardı, ${blocked} engellendi${dry ? ' (dry-run)' : ''}`);
process.exit(blocked ? 1 : 0);
