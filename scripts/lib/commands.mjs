// commands.mjs — metindeki PowerShell komutlarını tek dil komutlarına çevirir (ADR 0020).
//
// Keel betikleri Node'a taşındı (ADR 0015/0016); `.ps1` dosyaları yalnız Windows için ince sarmalayıcıdır.
// Talimat metinleri (skill, şablon, AGENTS, proje dokümanı) yine de `powershell -File scripts/verify.ps1 -Strict`
// gibi satırlar taşıyabilir. Bu modül onları `node scripts/keel.mjs verify --strict` biçimine çevirir:
//   - Keel’de ve full projede yol `scripts/keel.mjs`, lite projede `.agents/bin/keel.mjs` (bin seçeneği)
//   - `-Strict` gibi anahtarlar `--strict`, değerli parametreler `--name deger`
//   - fiil parametresi (session -Action Start, sync-context -Mode Open) alt komuta, konum parametresi
//     (init-project -Name "X", team -Team ad) komutun ardına geçer
// Node karşılığı olmayan betikler (install.ps1, install-global-bootstrap.ps1, tests/*.ps1) dokunulmadan kalır.
// Tekrar çalıştırılabilir: çevrilmiş metinde .ps1 komutu kalmadığından ikinci geçiş bir şey değiştirmez.

import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

// Betik adı → keel.mjs alt komutu. verb: alt komuta eklenen fiil parametresi; pos: sırayla konum parametreleri;
// rename: parametre adı farklıysa; add: her zaman eklenen argüman.
export const PS_COMMANDS = {
  verify: { sub: 'verify' },
  'doc-check': { sub: 'doc-check', rename: { Path: 'root' } },
  index: { sub: 'index' },
  'docs-site': { sub: 'docs-site', verb: 'Action', rename: { Path: 'root' } },
  'sync-context': { sub: 'context', verb: 'Mode' },
  session: { sub: 'session', verb: 'Action' },
  'session-retro': { sub: 'session-retro', rename: { Path: 'root' } },
  checkpoint: { sub: 'checkpoint' },
  'project-workflow': { sub: 'project-workflow', verb: 'Mode' },
  'memory-sink': { sub: 'memory-sink' },
  ask: { sub: 'ask', pos: ['Schema'] },
  fill: { sub: 'fill', pos: ['Schema'] },
  'new-skill': { sub: 'new-skill', pos: ['Name'] },
  'new-skills': { sub: 'new-skills', pos: ['Pack'] },
  'new-team': { sub: 'new-team', pos: ['Name'] },
  'extend-skill': { sub: 'extend-skill', pos: ['From', 'Name'] },
  'new-template': { sub: 'new-template', pos: ['Brief'] },
  'new-keel': { sub: 'new-keel', pos: ['Name'] },
  'init-project': { sub: 'init', pos: ['Name'], rename: { InitGit: 'git', WithDocs: 'docs' } },
  'new-project': { sub: 'init', pos: ['Name'], rename: { InitGit: 'git' }, add: ['--profile full'] },
  'align-project': { sub: 'align', pos: ['Path'], rename: { InitGit: 'git' } },
  'sync-keel': { sub: 'sync' },
  team: { sub: 'team', pos: ['Team'] },
  'flow-test': { sub: 'flow-test' },
  'flow-converge': { sub: 'flow-converge' },
  'production-converge': { sub: 'production-converge' },
  'alignment-test': { sub: 'alignment-test' },
  'rebuild-project': { sub: 'rebuild' },
};

// Değer almayan anahtarlar: arkasındaki kelime değer sanılıp yutulmasın ("-Strict 0 olana kadar").
const SWITCHES = new Set(['Strict', 'Check', 'Compact', 'DryRun', 'Json', 'Apply', 'Force', 'NonInteractive', 'InitGit',
  'Keep', 'AuditOnly', 'NoVerify', 'SkipVerify', 'SkipRootCheck', 'WithDocs', 'NormalizeBranches', 'Milestone', 'All',
  'Run', 'RunChecks', 'WriteReport', 'Legacy', 'FromHandoff', 'SkipGates', 'NoHandoff', 'IncludeProjectCode',
  'AcknowledgeCritical', 'RecordAlignment']);

const kebab = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
const NAMES = Object.keys(PS_COMMANDS).sort((a, b) => b.length - a.length).map((n) => n.replace(/-/g, '\\-')).join('|');
// json: metin bir JSON dosyasıdır; ters bölü çiftlenir (.\\scripts\\verify.ps1), \n ve \" kaçıştır.
// Düz metinde ise \new-skill.ps1 bir Windows yoludur: iki kip ayrı desen kullanır.
function patterns(json) {
  const SEP = json ? String.raw`(?:\\\\|\/)` : String.raw`[\\/]`;
  const VALUE = json
    ? String.raw`\\"[^"\\\n]*\\"|'[^'\n]*'|<[^>\n]+>|(?:[^\s\x60"|;,)\-\\]|\\\\)(?:[^\s\x60"|;,)\\]|\\\\)*`
    : String.raw`"[^"\n]*"|'[^'\n]*'|<[^>\n]+>|[^\s\x60|;,)\-][^\s\x60|;,)]*`;
  const ARG = String.raw`[ \t]+-[A-Z][A-Za-z]*(?::\$?\w+)?(?:[ \t]+(?:${VALUE}))?`;
  const PREFIX = String.raw`(?:(?:powershell(?:\.exe)?|pwsh)(?:[ \t]+-(?:NoProfile|NoLogo|NonInteractive|ExecutionPolicy[ \t]+\w+))*[ \t]+-File[ \t]+|&[ \t]+)?`;
  // Komut yalnız satır başı, boşluk, tırnak, ayraç ya da (JSON'da) \n kaçışından sonra başlar.
  const START = json ? String.raw`(?<=^|[\s\x60"'(\[{=|>:,─*]|\\n|\\t)` : String.raw`(?<=^|[\s\x60"'(\[{=|>:,─*])`;
  // Yollu (scripts/, .agents/bin/, ./, .\) ya da çıplak (`verify.ps1`) betik adı; önünde başka klasör varsa
  // (<keel>/scripts, $env:X\scripts) keel deposunu gösterir: çevrilir ama keel yolu korunur.
  const RE = new RegExp(String.raw`${START}${PREFIX}((?:[\w.$:<>{}~-]+${SEP})*?)(?:\.${SEP})?(?:(scripts|\.agents${SEP}bin)${SEP})?(${NAMES})\.ps1(?![\w.-])((?:${ARG})*)`, 'g');
  const ARG_RE = new RegExp(String.raw`[ \t]+-([A-Z][A-Za-z]*)(?::(\$?\w+))?(?:[ \t]+(${VALUE}))?`, 'y');
  return { RE, ARG_RE, json };
}
const PATTERNS = { text: patterns(false), json: patterns(true) };

// Tek komutu çevirir. bin: keel.mjs'nin bulunduğu klasör (scripts | .agents/bin). keelPrefix: <keel>/ gibi önek.
function convert(name, argText, { bin, keelPrefix = '', pat }) {
  const spec = PS_COMMANDS[name];
  const args = [];
  let rest = '';
  const re = pat.ARG_RE;
  re.lastIndex = 0;
  let m;
  while ((m = re.exec(argText))) {
    const [whole, pname, colon, value] = m;
    if (SWITCHES.has(pname) && value !== undefined) {
      // Anahtarın ardındaki kelime değer değildir ("-Strict 0 olana kadar"): metne geri bırakılır.
      args.push({ name: pname, value: undefined });
      rest = argText.slice(m.index + whole.lastIndexOf(value) - 1);
      break;
    }
    // Yol değerinde ters bölü ileri bölü olur (Node her işletim sisteminde okur); JSON kaçışları (\\", \\n) korunur.
    const v = value && !value.startsWith('$') ? value.replace(pat.json ? /\\\\/g : /\\/g, '/') : value;
    args.push({ name: pname, value: v ?? (colon && colon !== '$true' ? colon : undefined) });
  }
  const words = [spec.sub];
  const positional = [];
  const flags = [];
  for (const a of args) {
    if (spec.verb === a.name && a.value) { words.push(a.value.replace(/^["']|["']$/g, '').toLowerCase()); continue; }
    const pi = (spec.pos ?? []).indexOf(a.name);
    if (pi >= 0 && a.value) { positional[pi] = a.value; continue; }
    const flag = '--' + (spec.rename?.[a.name] ?? kebab(a.name));
    flags.push(a.value === undefined ? flag : `${flag} ${a.value}`);
  }
  const cmd = ['node', `${keelPrefix}${bin}/keel.mjs`, ...words, ...positional.filter(Boolean), ...(spec.add ?? []), ...flags].join(' ');
  return cmd + rest;
}

// Metindeki .ps1 komutlarını çevirir. Kod çitleri dahil her yerde çalışır; Node karşılığı olmayan betiklere dokunmaz.
export function rewriteCommands(text, { bin = 'scripts', json = false } = {}) {
  const pat = json ? PATTERNS.json : PATTERNS.text;
  return retagFences(text.replace(pat.RE, (whole, before, dir, name, argText) => {
    // Önde başka klasör (<keel>/, $env:KEEL_HOME\) varsa komut keel deposunu gösterir: keel yolu kalır.
    const foreign = before && !/^(?:\.(?:\\\\|[\\/]))?$/.test(before);
    const keelPrefix = foreign ? before.replace(/\\\\|\\/g, '/') : '';
    const useBin = foreign ? 'scripts' : dir ? (dir.startsWith('.agents') ? '.agents/bin' : bin) : bin;
    return convert(name, argText, { bin: useBin, keelPrefix, pat });
  }));
}

// İçinde PowerShell'e özgü bir şey kalmayan ```powershell çiti ```bash olur (komutlar artık Node).
const PS_ONLY = /\$env:|\$[A-Za-z_]+\s*=|\b(?:Get|Set|Remove|Test|New|Copy|Join|Invoke|Write)-[A-Z]\w*|\.ps1\b|^\s*&\s|\[[A-Za-z.]+\]::/m;
export function retagFences(text) {
  return text.replace(/```(?:powershell|pwsh|ps1)((?:\\n|\r?\n)[\s\S]*?)```/g, (whole, body) => (PS_ONLY.test(body.replace(/\\n/g, '\n')) ? whole : '```bash' + body + '```'));
}

// Metinde hâlâ Node karşılığı olan bir .ps1 komutu var mı (denetim ve testler için).
export function findPsCommands(text) {
  const hits = [];
  const re = new RegExp(String.raw`(?<![\w-])(${NAMES})\.ps1(?![\w.-])`, 'g');
  let m;
  while ((m = re.exec(text))) hits.push(m[1]);
  return hits;
}

// Proje malı metinlerde (ajanın okuduğu yerler) .ps1 komutlarını çevirir. Keel malı dosyalar yükseltme tablosuyla
// zaten yenilenir (skip); lite AGENTS.md'nin yönetilen bloğu kitindir, yalnız dışı çevrilir. dryRun yazmaz.
// Çevrilen dosyaların göreli yollarını döner; ikinci çağrı boş döner.
export const COMMAND_TEXT_FILES = ['AGENTS.md', 'CONTEXT.md', 'README.md', 'PROJE.md', 'docs/handoff.md', '.agents/rules/audit.rules', '.agents/user-profile.md'];
export const COMMAND_TEXT_DIRS = ['teams', 'skills', '.agents/adapters', '.agents/workflows', '.agents/rules', '.agents/personas'];

export function rewriteProjectCommands(target, { bin = '.agents/bin', dryRun = false, skip = () => false } = {}) {
  const files = [];
  const isFile = (p) => { try { return statSync(p).isFile(); } catch { return false; } };
  for (const rel of COMMAND_TEXT_FILES) if (isFile(path.join(target, rel))) files.push(rel);
  const walk = (dir) => {
    let entries = [];
    try { entries = readdirSync(path.join(target, dir), { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const rel = `${dir}/${e.name}`;
      if (e.isDirectory()) walk(rel);
      else if (/\.(md|json)$/i.test(e.name) || e.name.endsWith('.rules')) files.push(rel);
    }
  };
  for (const dir of COMMAND_TEXT_DIRS) walk(dir);
  const changed = [];
  for (const rel of [...new Set(files)]) {
    if (skip(rel)) continue;
    const abs = path.join(target, rel);
    const text = readFileSync(abs, 'utf8');
    const json = rel.endsWith('.json');
    let next;
    const m = rel === 'AGENTS.md' ? /<!-- keel:begin[^>]*-->[\s\S]*?<!-- keel:end -->/.exec(text) : null;
    if (m) next = rewriteCommands(text.slice(0, m.index), { bin }) + m[0] + rewriteCommands(text.slice(m.index + m[0].length), { bin });
    else next = rewriteCommands(text, { bin, json });
    if (next !== text) {
      if (!dryRun) writeFileSync(abs, next);
      changed.push(rel);
    }
  }
  return changed;
}
