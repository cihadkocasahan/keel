// link-skills.mjs — keel/proje `skills/` klasörünü platformların okuduğu dizinlere köprüler.
// PowerShell GEREKMEZ; Windows (junction), Linux ve macOS (symlink) üzerinde çalışır.
// Kopya yok: tek kaynak `skills/` kalır (ADR 0001). Var olan GERÇEK dizine dokunmaz. Kurulum ve `upgrade`
// köprüleri kendisi kurar (scripts/lib/tools.mjs, ADR 0018); bu betik elle kurmak içindir.
//
//   node scripts/link-skills.mjs                       # bu klasör
//   node scripts/link-skills.mjs --project <klasör>    # başka proje/keel
//   node scripts/link-skills.mjs --targets agents,claude,kiro   (varsayılan: üçü)
//   node scripts/link-skills.mjs --dry-run
//
// Hedefler (platformların yetenek dizini; research/2026-11-16-*.md):
//   agents -> .agents/skills   Codex, Devin, Antigravity, Cursor, Zed, Gemini CLI (alias)
//   claude -> .claude/skills   Claude Code (.agents/skills'i OKUMAZ)
//   kiro   -> .kiro/skills     Kiro
import { existsSync } from 'node:fs';
import path from 'node:path';
import { linkSkill } from './lib/tools.mjs';

const TARGETS = { agents: '.agents/skills', claude: '.claude/skills', kiro: '.kiro/skills' };
const argv = process.argv.slice(2);
const opt = (name, def) => { const i = argv.indexOf(name); return i >= 0 && argv[i + 1] ? argv[i + 1] : def; };
const dry = argv.includes('--dry-run');
const root = path.resolve(opt('--project', process.cwd()));
const wanted = opt('--targets', 'agents,claude,kiro').split(',').map((s) => s.trim()).filter(Boolean);

if (!existsSync(path.join(root, 'skills'))) {
  console.log(`[ATLA] ${root}: skills/ yok, köprülenecek bir şey yok.`);
  process.exit(0);
}
const LABEL = { made: '[KUR]  ', kept: '[VAR]  ', planned: '[PLAN] ', blocked: '[ENGEL]' };
const count = { made: 0, kept: 0, blocked: 0 };
for (const key of wanted) {
  const rel = TARGETS[key];
  if (!rel) { console.log(`[HATA] bilinmeyen hedef: ${key} (agents|claude|kiro)`); process.exit(2); }
  const r = linkSkill(root, rel, { dryRun: dry });
  if (count[r] !== undefined) count[r]++;
  console.log(`${LABEL[r]} ${rel}${r === 'blocked' ? ': gerçek dizin ya da başka yere giden bağ; ezilmedi, elle incele' : ' -> skills'}`);
}
console.log(`link-skills: ${count.made} kuruldu, ${count.kept} zaten vardı, ${count.blocked} engellendi${dry ? ' (dry-run)' : ''}`);
