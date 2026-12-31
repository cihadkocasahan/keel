// doc-check.mjs — doküman gerçeklik ve kod-doküman senkron (drift) denetimi.
// Ajanın kodu değiştirip dokümanı unutmasını (geriden gelme) ya da diskte olmayan dosya adı yazmasını
// (hayali doküman) yakalar. checkpoint aynı kuralları seçilen dosyalara kapı olarak uygular (docGate).
//
//   node scripts/keel.mjs doc-check [--root <proje>] [--strict]
//
// Denetimler: (1) kod değişti, doküman değişmedi (DRIFT) · (2) README/CONTEXT/AGENTS ve docs/** altındaki
// somut yollar diskte var mı (docs/handoffs/ arşivdir, atlanır) · (3) mkdocs.yml nav hedefleri ·
// (4) CHANGELOG.md "## [Unreleased]" bölümü · (5) docs/adr/README.md ADR listesi güncel mi (keel.mjs adr index).
//
// Çıkış: 0 TAMAM; --strict ile uyarı varsa 1. scripts/doc-check.ps1 bu modüle devreden ince sarmalayıcıdır.
import { sdlcSettings } from './sdlc.mjs';
import { ledgerProblems } from './instruction.mjs';
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { readText } from './util.mjs';
import { normalizeCard } from './card.mjs';
import { adrIndexState } from './adr.mjs';
import { ENGINE_ROOT, stateRootFor } from './harness.mjs';

const isFile = (p) => { try { return statSync(p).isFile(); } catch { return false; } };
const lines = (s) => String(s).split(/\r\n|\n|\r/);

// Kod sayılan yollar: Keel’in klasörleri, dil uzantıları ve manifestler. Test, doküman ve oturum durumu kod değildir.
const CODE_DIR = /^(src|scripts|templates|webui|frontend|src-tauri|lib|app|cmd|internal|pkg|crates|packages|\.agents\/(bin|schemas|templates|rules|workflows))\//;
export const CODE_EXT = /\.(rs|go|py|pyi|ts|tsx|js|jsx|mjs|cjs|vue|svelte|pas|pp|inc|dpr|dpk|dfm|fmx|lpr|lfm|cs|fs|vb|java|kt|kts|swift|c|h|cc|cpp|hpp|m|rb|php|sql|sh|bash|ps1|psm1|lua|dart|zig|ex|exs)$/i;
const CODE_FILE = /(^|\/)(Cargo\.toml|package\.json|pyproject\.toml|setup\.py|requirements\.txt|go\.mod|Gemfile|composer\.json|pubspec\.yaml|build\.gradle(\.kts)?|pom\.xml|CMakeLists\.txt|Makefile|Dockerfile)$|\.(dproj|groupproj|lpi|lpk|csproj|fsproj|vbproj|sln)$/i;
const NOT_CODE = /(^|\/)(tests?|__tests__|testdata|fixtures|docs|specs|research|node_modules|target|dist|build|\.agentwork|\.zwork)\/|(\.|_)(test|spec)\.[a-z]+$|_test\.(go|py)$|(^|\/)test_[^/]*\.py$|\.md$/i;
const DOCS = /^(README\.md|CONTEXT\.md|CHANGELOG\.md|AGENTS\.md|docs\/|specs\/)|(^|\/)README\.md$/;
const REF = /`((?:\.?agents|scripts|src|docs|teams|templates|skills)\/[A-Za-z0-9_.\-/]+\.[A-Za-z0-9]+)`/g;
const PLACEHOLDER = /<|>|\*|NNN|00N|\/_smoke\.|example|foo|bar|baz|\/x\.|\/X\.|sessions\.json|sessions\.jsonl/i;
const KEEL_ONLY = /^src\/|project-workflow\.json|teams\/project-delivery\/|docs\/index\.md|docs\/(nasil-guncellenir|how-to-update)\.md|docs\/spec\.md|\.agents\/keel\.lock\.json/i;

export const isCodePath = (p) => {
  const n = String(p).replace(/\\/g, '/').replace(/^\.\//, '');
  if (NOT_CODE.test(n)) return false;
  return CODE_DIR.test(n) || CODE_EXT.test(n) || CODE_FILE.test(n);
};
export const isDocPath = (p) => DOCS.test(String(p).replace(/\\/g, '/').replace(/^\.\//, ''));

// Denetlenen doküman dosyaları (köke göre yol): kök README/CONTEXT/AGENTS ve docs/** (.md), docs/handoffs/ hariç.
// Keel kökünde ajan talimatları da dokümandır: skills/, teams/ ve .agents altındaki persona, rol, iş akışı ve adaptörler.
export function docFiles(root) {
  const out = ['README.md', 'README.tr.md', 'README.en.md', 'CONTEXT.md', 'AGENTS.md'].filter((n) => isFile(path.join(root, n)));
  const walk = (dirRel) => {
    let entries;
    try { entries = readdirSync(path.join(root, dirRel), { withFileTypes: true }); } catch { return; }
    entries.sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
    for (const e of entries) {
      const rel = `${dirRel}/${e.name}`;
      // node_modules belgeleri taranmaz: alt projelerin (slidev vb.) bağımlılık
      // README'leri binlerce hayali ref üretir; .md olmayan dizinler zaten elenir.
      if (e.isDirectory()) { if (rel !== 'docs/handoffs' && e.name !== 'node_modules' && !e.name.startsWith('.')) walk(rel); }
      else if (e.name.toLowerCase().endsWith('.md')) out.push(rel);
    }
  };
  walk('docs');
  if (isKeelRoot(root)) for (const d of ['skills', 'teams', '.agents/personas', '.agents/roles', '.agents/workflows', '.agents/adapters']) walk(d);
  return out;
}

const isKeelRoot = (root) => {
  try { return normalizeCard(JSON.parse(readText(path.join(root, 'agent.config.json')))).kind === 'keel'; } catch { return false; }
};

// Verilen dokümanlardaki somut yol başvurularından diskte olmayanlar ("dosya -> yol").
// Çalışma anında oluşan yollar (verify R33'ün ikinci sütunu): metin onları anabilir, diskte olmaları beklenmez.
export function runtimePaths(root) {
  // Bağlı projede kural dosyası kurulu motordadır.
  const file = [root, ...(stateRootFor(root) !== path.resolve(root) ? [ENGINE_ROOT] : [])].map((d) => path.join(d, '.agents', 'rules', 'audit.rules')).find(isFile);
  if (!file) return [];
  for (const line of lines(readText(file))) {
    const cols = line.split('\t');
    if (cols[2] === 'path-refs') return (cols[4] ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  }
  return [];
}
const isRuntime = (ref, runtime) => runtime.some((p) => ref === p || ref === p.replace(/\/$/, '') || ref.startsWith(p.endsWith('/') ? p : p + '/'));

// Keel kökünde şablonların projede üreteceği dosyalar (şema çıktıları) diskte beklenmez.
function schemaOutputs(root) {
  const dir = path.join(root, '.agents', 'schemas');
  const out = new Set();
  let names = [];
  try { names = readdirSync(dir).filter((n) => n.endsWith('.json')); } catch { return out; }
  for (const n of names) for (const m of readText(path.join(dir, n)).matchAll(/"output"\s*:\s*"([^"]+)"/g)) out.add(m[1]);
  return out;
}

export function brokenRefs(root, files) {
  const keelRoot = isKeelRoot(root);
  const runtime = runtimePaths(root);
  // İnce/bağlı projede .agents durumu proje kökünde değil workspace stateRoot'tadır
  // (ör. AGENTS.md -> .agents/project-workflow.json); orada varsa kırık sayılmaz.
  const stateRoot = stateRootFor(root);
  // Keel'in kendi dosyaları (skills/keel-akis, .agents/rules…) bağlı projede kurulu motordadır; projede aranmaz.
  const managed = stateRoot !== path.resolve(root);
  // Yalnız Keel'in dağıttığı klasörler: projenin kendi docs/ ve scripts/ yolu, Keel'de aynı adlı dosya var diye geçerli sayılmaz.
  // Eski kurulumdan kalan ADR'ler Keel'in betiklerini de anar.
  const elsewhere = (ref, rel) => managed && (/^\.agents\/(kit|keel)\.lock\.json$/.test(ref) || existsSync(path.join(stateRoot, ...ref.split('/')))
    || ((/^(\.agents|skills|templates|teams)\//.test(ref) || (rel.startsWith('docs/adr/') && ref.startsWith('scripts/'))) && existsSync(path.join(ENGINE_ROOT, ...ref.split('/')))));
  const outputs = keelRoot ? schemaOutputs(root) : new Set();
  const checked = new Set();
  const broken = [];
  for (const rel of files) {
    const file = path.join(root, rel);
    if (!isFile(file)) continue;
    let inFence = false;
    for (const line of lines(readText(file))) {
      if (/^\s*(```|~~~)/.test(line)) { inFence = !inFence; continue; }
      if (inFence) continue;
      // "varsa"/"yoksa" diyen satır isteğe bağlı yolu anar (verify R33 ile aynı kural).
      if (/\b(varsa|yoksa)\b/i.test(line)) continue;
      for (const m of line.matchAll(REF)) {
        const ref = m[1];
        if (PLACEHOLDER.test(ref)) continue;
        if (keelRoot && KEEL_ONLY.test(ref)) continue;
        if (isRuntime(ref, runtime) || outputs.has(ref)) continue;
        // Skill kendi betiğini klasörüne göre anar (agentskills.io düzeni).
        if (rel.endsWith('/SKILL.md') && existsSync(path.join(root, path.dirname(rel), ...ref.split('/')))) continue;
        const key = `${rel.includes('/') ? rel : path.basename(rel)} -> ${ref}`;
        if (checked.has(key)) continue;
        checked.add(key);
        if (!existsSync(path.join(root, ...ref.split('/'))) && !elsewhere(ref, rel)) broken.push(key);
      }
    }
  }
  return { broken, checked: checked.size };
}

// mkdocs.yml nav hedefleri docs_dir altında var mı.
export function mkdocsNav(root) {
  const mkdocs = path.join(root, 'mkdocs.yml');
  if (!isFile(mkdocs)) return null;
  const mk = lines(readText(mkdocs));
  let docsDir = 'docs';
  for (const l of mk) {
    const m = /^\s*docs_dir:\s*(.+)$/i.exec(l);
    if (m) docsDir = m[1].trim().replace(/^["']+|["']+$/g, '');
  }
  const bad = [];
  let count = 0;
  for (const l of mk) {
    const m = /:\s*([A-Za-z0-9_.\-/]+\.md)\s*$/i.exec(l);
    if (!m) continue;
    count++;
    if (!isFile(path.join(root, docsDir, ...m[1].trim().split('/')))) bad.push(`${docsDir}/${m[1].trim()}`);
  }
  return { bad, count };
}

// CHANGELOG.md varsa "## [Unreleased]" başlığı olmalı (sürüm notu oraya birikir; sprint close sürüme taşır).
export function changelogProblem(root) {
  const file = path.join(root, 'CHANGELOG.md');
  if (!isFile(file)) return '';
  return /^##\s*\[Unreleased\]/im.test(readText(file)) ? '' : 'CHANGELOG.md icinde "## [Unreleased]" bolumu yok';
}

// CONTEXT.md başlığındaki sürüm Keel'in gerçek sürümünün gerisindeyse açılışta okunan durum bayattır.
export function contextStale(root) {
  const read = (f) => { try { return readText(path.join(root, f)); } catch { return ''; } };
  const version = read('.agents/VERSION').trim();
  const said = /^>.*Sürüm:\s*v?(\d+\.\d+\.\d+)/m.exec(read('CONTEXT.md'))?.[1];
  return isKeelRoot(root) && said && version && said !== version ? `CONTEXT.md sürümü ${said}, Keel ${version}: "Şu an neredeyiz" ve "Sıradaki adım" güncellenmeli` : '';
}

export function docCheck(root, { strict = false } = {}, log = console.log) {
  let warns = 0;
  const fails = 0;
  log(`doc-check: ${root}`);

  // 1) Kod değişti ama doküman güncellenmedi mi? (Git çalışma ağacı)
  if (existsSync(path.join(root, '.git'))) {
    const r = spawnSync('git', ['-C', root, '-c', 'core.quotePath=false', 'status', '--porcelain', '--untracked-files=all'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const dirty = r.status === 0 ? lines(r.stdout).filter((l) => l.length > 3).map((l) => l.slice(3).trim().replace(/^"|"$/g, '').replace(/^.* -> /, '')) : [];
    const code = dirty.filter(isCodePath);
    const docs = dirty.filter(isDocPath);
    if (code.length && !docs.length) {
      log(`  [DRIFT] Kod/script degisti (${code.length} dosya) ama hicbir dokuman (CONTEXT/CHANGELOG/README/docs) guncellenmedi.`);
      warns++;
    }
  }

  const stale = contextStale(root);
  if (stale) { log(`  [BAYAT DURUM] ${stale}`); warns++; }

  // 2) Dokümanlardaki somut dosya yolu referansları diskte var mı?
  const { broken, checked } = brokenRefs(root, docFiles(root));
  if (broken.length) {
    for (const b of broken.slice(0, 15)) log(`  [HAYALI/KIRIK REF] ${b} (diskte yok)`);
    if (broken.length > 15) log(`  ... +${broken.length - 15} kirik referans`);
    warns += broken.length;
  } else {
    log(`  [OK] Somut dokuman dosya referanslari dogrulandi (${checked} kontrol).`);
  }

  // 3) mkdocs.yml varsa nav hedefleri docs_dir altında var mı?
  const nav = mkdocsNav(root);
  if (nav) {
    if (nav.bad.length) {
      for (const b of nav.bad) log(`  [MKDOCS KIRIK NAV] mkdocs.yml -> ${b} (diskte yok)`);
      warns += nav.bad.length;
    } else {
      log(`  [OK] mkdocs.yml nav hedefleri dogrulandi (${nav.count} sayfa).`);
    }
  }

  // 4) CHANGELOG biçimi.
  const cl = changelogProblem(root);
  if (cl) { log(`  [CHANGELOG] ${cl}`); warns++; }

  // 5) Talimat defteri: kapanmış kayıtta sonuç/kanıt, CHANGELOG'da bilinmeyen kimlik, karşılıksız talimat.
  for (const p of ledgerProblems(root)) { log(`  [TALIMAT] ${p}`); warns++; }

  // 6) ADR listesi (docs/adr/README.md) diskteki ADR'lerle aynı mı?
  const adr = adrIndexState(root);
  if (adr.stale) { log(`  [ADR LISTESI] docs/adr/README.md bayat (${adr.reason}); node <bin>/keel.mjs adr index`); warns++; }

  if (strict && (warns > 0 || fails > 0)) {
    log(`doc-check: BASARISIZ (uyari=${warns}, hata=${fails})`);
    return 1;
  }
  log(`doc-check: TAMAM (uyari=${warns})`);
  return 0;
}

// checkpoint kapısı: yalnız bu commit'e seçilen dosyalara bakar (eski, ilgisiz sorunlar commit'i durdurmaz).
// Döner: sorun listesi (boşsa kapı yeşil).
//   - seçilen dokümanlarda kırık yol · mkdocs.yml seçildiyse kırık nav · ADR seçildiyse liste bayat
//   - kod seçildi ama hiçbir doküman seçilmedi (noDocs gerekçesiyle geçilir)
//   - feat/fix commit'i kod içeriyor, CHANGELOG.md var ama seçilmedi (oturum commit'inde aranmaz; noDocs ile geçilir)
// Kullanıcının okuduğu belge: README ve docs/ altındaki kılavuzlar. Süreç kayıtları (ADR, devir, karar, sprint) sayılmaz.
export const isUserDoc = (p) => /(^|\/)README(\.[a-z-]+)?\.md$/i.test(p) || (/^docs\/.+\.md$/i.test(p) && !/^docs\/(?:adr|handoffs|chats|sohbet|team|sprints?)\/|^docs\/(?:handoff|decisions|index|project-workflow|sprint-[^/]*)\.md$/i.test(p));
const PROCESS_CODE = /^(\.agents|\.githooks|\.github|tests?|__tests__)\/|(^|\/)(tests?|__tests__)\/|\.(test|spec)\.[a-z]+$/i;
// Yeni özellik ya da kırıcı değişiklik kullanıcı belgesine yazılmadan geçmez (ADR 0037). Boşsa sorun yok.
export function userDocGap(root, files, message) {
  const sel = files.map((p) => String(p).replace(/\\/g, '/'));
  const head = String(message).trim();
  if (!/^feat(\([^)]*\))?!?:|^[a-z]+(\([^)]*\))?!:|^BREAKING CHANGE:/m.test(head)) return '';
  if (!sel.some((f) => isCodePath(f) && !PROCESS_CODE.test(f))) return '';
  if (!sel.some(isUserDoc)) return 'yeni özellik kullanıcı belgesine yazılmamış — README ya da docs/ kılavuzunu aynı commit\'te güncelle';
  // Çevrilmiş README'ler birlikte güncellenir.
  const readmes = sel.filter((f) => /^README(\.[a-z-]+)?\.md$/i.test(f));
  const all = readmes.length ? readdirSync(root).filter((f) => /^README(\.[a-z-]+)?\.md$/i.test(f)) : [];
  const left = all.filter((f) => !readmes.includes(f));
  return left.length ? `README çevirisi geride kaldı: ${left.join(', ')}` : '';
}

export function docGate(root, selected, { message = '', session = false, noDocs = '' } = {}) {
  const problems = [];
  const sel = selected.map((p) => String(p).replace(/\\/g, '/'));
  const docsSel = sel.filter((p) => p.toLowerCase().endsWith('.md') && (p === 'README.md' || p === 'CONTEXT.md' || p === 'AGENTS.md' || (p.startsWith('docs/') && !p.startsWith('docs/handoffs/'))));
  const { broken } = brokenRefs(root, docsSel);
  for (const b of broken) problems.push(`kırık yol: ${b}`);
  if (sel.includes('mkdocs.yml')) for (const b of mkdocsNav(root)?.bad ?? []) problems.push(`mkdocs.yml nav hedefi yok: ${b}`);
  if (sel.some((p) => /^docs\/adr\/\d{4}-/.test(p)) || sel.includes('docs/adr/README.md')) {
    const adr = adrIndexState(root);
    if (adr.stale) problems.push(`docs/adr/README.md ADR listesi bayat (${adr.reason}) — keel.mjs adr index`);
  }
  if (sel.includes('CHANGELOG.md')) { const cl = changelogProblem(root); if (cl) problems.push(cl); }
  if (noDocs) return problems;
  const code = sel.filter(isCodePath);
  if (code.length && !sel.some(isDocPath)) {
    problems.push(`kod değişti (${code.slice(0, 3).join(', ')}${code.length > 3 ? ` +${code.length - 3}` : ''}) ama doküman seçilmedi — CHANGELOG/README/CONTEXT/docs güncelle ya da --no-docs "<neden>"`);
  } else if (code.length && !session && /^(feat|fix)(\([^)]*\))?!?:/i.test(message.trim()) && isFile(path.join(root, 'CHANGELOG.md')) && !sel.includes('CHANGELOG.md')) {
    problems.push('feat/fix commit\'i: CHANGELOG.md [Unreleased] satırı eklenmedi — ekle ya da --no-docs "<neden>"');
  }
  if (sdlcSettings(root).enforce) { const gap = userDocGap(root, sel, message); if (gap) problems.push(`${gap}, ya da --no-docs "<neden>"`); }
  return problems;
}

export function runDocCheckCli({ root, strict = false }) {
  if (!existsSync(root)) { console.error(`doc-check: Proje klasörü yok: ${root}`); return 1; }
  return docCheck(root, { strict });
}
