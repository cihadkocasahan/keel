// adopt.mjs — kilitsiz (eski düzen) projeyi içeri alır, sonra yükseltir (ADR 0016, dilim 4).
//
//   node scripts/kit.mjs adopt <proje> [--dry-run] [--json]
//
// 1. Geriye dönük kilit: projedeki her kit dosyası (yeni yerinde ya da payload.lite.retired'daki eski
//    yerinde) kitin Git geçmişindeki herhangi bir sürümüyle birebir aynıysa "dokunulmamış" sayılır ve
//    kilide o hash'le girer; değilse kilide girmez (yükseltme onu ezmez: .kit-new ya da manual).
//    Kilidin sürümü agent.config.json → kitVersion; göçler bu sürümden sonrası için çalışır.
// 2. AGENTS.md (lite): yönetilen blok yoksa, bloğun başlıklarıyla aynı eski bölümler (§1, §2, §3, §6)
//    bloğa çevrilir; §3'teki stack doğrulama komutları bloğun altına taşınır. Eski bölümlerde kit
//    metninde olmayan satır varsa eski metin AGENTS.md.kit-old'a yazılır ve manual satırı açılır.
//    Başlıklar bulunamazsa agent-conventions biçimi ("Evrensel Çekirdek", "## 1. Oturum Açılışı
//    (sıralı oku)") denenir: numaralı çekirdek bölümler dosya sonuna (proje sahipli bölge) taşınır,
//    kit-lite bölümleri varsa onlar bloğa çevrilir, blok başa yerleşir. O da olmazsa dosyaya
//    dokunulmaz (manual).
// 3. Kilit yazılır ve normal yükseltme (upgrade.mjs) çalışır. --dry-run hiçbir dosyaya yazmaz.
//
// Çıkış: 0 tamam, 2 ret (kilit zaten var, künye yok, hedef kit) veya hata.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { buildManifest, liteTransform, loadPayload, pathRewrites, rewritePaths, sha256 } from './manifest.mjs';
import { readLock, validateLock, writeLock } from './lock.mjs';
import { findBlock, kitBlock } from './block.mjs';
import { readText } from './util.mjs';
import { applyUpgrade, checkAfterUpgrade, planUpgrade, printCheck, printPlan, publicPlan } from './upgrade.mjs';

export const KIT_OLD = '.kit-old';

// Satır sonu normalize edilmiş içerik (CRLF → LF): projede yalnız EOL farkı olan eski kopya
// "dokunulmamış" sayılabilsin diye hash kümesine ek varyant olarak girer.
const eolNorm = (buf) => Buffer.from(buf.toString('utf8').replace(/\r\n/g, '\n'), 'utf8');

// Bir dosyanın geçmişteki bütün sürümleri tek git süreciyle okunur; sürüm başına süreç açmak adopt'u dakikalara çıkarıyordu.
export function gitVersions(root, src) {
  const log = spawnSync('git', ['-C', root, 'log', '--format=%H', '--', src], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const shas = log.status === 0 ? log.stdout.split('\n').filter(Boolean) : [];
  if (!shas.length) return [];
  const batch = spawnSync('git', ['-C', root, 'cat-file', '--batch'], { input: shas.map((s) => `${s}:${src}`).join('\n') + '\n', maxBuffer: 512 * 1024 * 1024 });
  if (batch.status !== 0) return [];
  const buf = batch.stdout;
  const out = [];
  for (let i = 0; i < buf.length;) {
    const end = buf.indexOf(10, i);
    const m = /^[0-9a-f]+ blob (\d+)$/.exec(buf.toString('utf8', i, end));
    i = end + 1;
    if (!m) continue; // "… missing": dosyanın silindiği commit
    out.push(buf.subarray(i, i + Number(m[1])));
    i += Number(m[1]) + 1;
  }
  return out;
}

// Kitin bir kaynak dosyasının Git geçmişindeki ve çalışma ağacındaki tüm sürümlerinden, projeye
// yazılmış olabilecek baytların hash kümesi (ham; lite .md için profil bölümü çıkarılmış, yol çevrilmiş;
// her varyant için EOL-normalize hali de eklenir).
function historyHashes(kitRoot, src, { lite, rewrites, cache }) {
  const key = `${lite ? 'l' : 'f'}:${src}`;
  if (cache.has(key)) return cache.get(key);
  const versions = [];
  const cur = path.join(kitRoot, src);
  if (existsSync(cur)) versions.push(readFileSync(cur));
  versions.push(...gitVersions(kitRoot, src));
  const hashes = new Set();
  const add = (buf) => { hashes.add(sha256(buf)); hashes.add(sha256(eolNorm(buf))); };
  for (const buf of versions) {
    add(buf);
    if (lite) {
      add(liteTransform(buf, src));
      add(liteTransform(buf, src, rewrites));
    }
  }
  cache.set(key, hashes);
  return hashes;
}

// Projede bir dosyanın içeriğini çağıran yerler (küçük tarama; manual satırına kanıt olarak yazılır).
const TEXT_EXT = /\.(md|ps1|psm1|mjs|cjs|js|jsx|ts|tsx|json|ya?ml|toml|txt|iss|sh|cfg|ini|bat|cmd)$/i;
function usagesOf(target, loc) {
  const base = path.basename(loc);
  const hits = [];
  const skipDir = /^(\.git|node_modules|target|dist|\.next|projects|kits)$/;
  const LIMIT = 200; // tarama sınırı; rapora en çok 5 yazılır
  const walk = (rel) => {
    if (hits.length >= LIMIT) return;
    let entries = [];
    try { entries = readdirSync(path.join(target, rel), { withFileTypes: true }); } catch { return; }
    // Dizin sırası dosya sistemine göre değişir (NTFS ≠ ext4): sonuç her makinede aynı olsun diye sırala.
    entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const e of entries) {
      if (hits.length >= LIMIT) return;
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (r === loc || r === loc + '.kit-old') continue;
      if (e.isSymbolicLink()) continue;
      if (e.isDirectory()) { if (!skipDir.test(e.name)) walk(r); continue; }
      if (!e.isFile() || !TEXT_EXT.test(e.name)) continue;
      try {
        const abs = path.join(target, r);
        if (statSync(abs).size > 512 * 1024) continue;
        const t = readFileSync(abs, 'utf8');
        if (t.includes(base) || t.includes(loc)) hits.push(r);
      } catch { /* okunamadı */ }
    }
  };
  walk('');
  // Önce projenin kendi dosyaları: kitin yönettiği yerleri (.agents/, AGENTS.md, INDEX.md) upgrade zaten günceller.
  const kitManaged = (r) => r.startsWith('.agents/') || r === 'AGENTS.md' || r === 'INDEX.md';
  hits.sort((a, b) => Number(kitManaged(a)) - Number(kitManaged(b)) || (a < b ? -1 : a > b ? 1 : 0));
  return hits.length > 5 ? [...hits.slice(0, 5), `(+${hits.length - 5} dosya)`] : hits;
}

// Tanınmayan kit dosyası için manual satırı: neyin korunacağı + projede kimlerin çağırdığı + karşılığı.
function manualFor(target, loc, retired, core) {
  const uses = usagesOf(target, loc);
  const useText = uses.length ? `; projede kullanan: ${uses.join(', ')}` : '';
  const repl = loc in retired ? ` — kitin güncel kopyası: ${retired[loc] ?? 'yok (kaldırıldı)'}` : '';
  return { path: loc, reason: `${core}; korundu${repl}${useText}` };
}

// Projede, verilen kit klasörlerinin altındaki dosyalar (proje kopyası projects/ ve kits/ hariç).
function obsoleteCandidates(kitRoot, target, dirs) {
  const out = [];
  const walk = (rel) => {
    let entries = [];
    try { entries = readdirSync(path.join(target, rel), { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const r = `${rel}/${e.name}`;
      if (e.isSymbolicLink()) continue;
      if (e.isDirectory()) { if (!/^(node_modules|projects|kits|\.git)$/.test(e.name)) walk(r); }
      else if (e.isFile()) out.push(r);
    }
  };
  for (const d of dirs) walk(d);
  return out.sort();
}

function kitHistoryHas(kitRoot, rel) {
  const r = spawnSync('git', ['-C', kitRoot, 'log', '-1', '--format=%H', '--', rel], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return r.status === 0 && r.stdout.trim().length > 0;
}

// Yönetilen blok şablonunun Git geçmişindeki tüm sürümleri.
function blockHistory(kitRoot) {
  const src = 'payload/lite/agents-block.md.tpl';
  return gitVersions(kitRoot, src).map((b) => b.toString('utf8'));
}

const HEADING = /^## /;
const FENCE = /^\s*(```|~~~)/;

// Metni "## " başlıklarına göre böler (kod bloğu içindekiler sayılmaz).
function sections(text) {
  const lines = text.split('\n');
  const out = [{ heading: null, lines: [] }];
  let inFence = false;
  for (const line of lines) {
    if (FENCE.test(line)) inFence = !inFence;
    if (!inFence && HEADING.test(line)) out.push({ heading: line.replace(/\r$/, ''), lines: [line] });
    else out[out.length - 1].lines.push(line);
  }
  return out;
}

// Kit bölümlerinin satırlarını ikiye ayırır: "# Stack doğrulaması" bloğu içindeki komutlar stack'e,
// geri kalanı removed'a (extra denetimi için).
function kitSectionScan(parts, idx) {
  const stack = [];
  const removed = [];
  for (const i of idx) {
    let inFence = false, inStack = false;
    for (const line of parts[i].lines) {
      if (FENCE.test(line)) {
        if (inFence && inStack) inStack = false;
        inFence = !inFence;
        removed.push(line);
        continue;
      }
      if (inFence && /^#\s*Stack doğrulaması/i.test(line)) { inStack = true; continue; }
      if (inStack) stack.push(line);
      else removed.push(line);
    }
  }
  return { stack, removed };
}

const stackBlock = (stack) => {
  const stackLines = stack.filter((l) => l.trim() && !/^#\s*Projenin build \/ test komutlar/i.test(l.trim()));
  return stackLines.length ? ['', 'Stack doğrulaması:', '', '```powershell', ...stackLines, '```'] : [];
};

// Kitin yazdığı satır: bugünkü blok ya da bloğun geçmişteki herhangi bir sürümü (metin değişince eski proje elle değişmiş sayılmaz).
function knownLines(block, history) {
  const norm = (l) => l.replace(/\s+/g, ' ').trim();
  return new Set([block, ...history].flatMap((b) => String(b).split(/\r?\n/)).map(norm));
}

function extraOf(removed, rewrites, known) {
  const norm = (l) => l.replace(/\s+/g, ' ').trim();
  return removed.map((l) => rewritePaths(l, rewrites))
    .map(norm).filter((l) => l && !known.has(l));
}

// agent-conventions biçimi ("Evrensel Çekirdek"): numaralı çekirdek bölümler (## 1. … ## 11.)
// proje bölümünden önce gelir ve kit kurallarının eski sürümüdür. Dönüşüm: blok başa yerleşir,
// çekirdek bölümler olduğu gibi dosya sonuna taşınır (proje sahipli içerik), "## Proje Bölümü"
// ve sonrası olduğu yerde kalır; kit-lite bölümleri (## 2./3./6.) varsa blok metnine çevrilir.
function isLegacyAgents(text) {
  return /Evrensel Çekirdek/.test(text) || /^## 1\. Oturum Açılışı \(sıralı oku\)/m.test(text);
}

function convertLegacyAgents(text, block, rewrites, history, parts) {
  const blockHeadings = block.split('\n').filter((l) => HEADING.test(l));
  const kitIdx = parts.map((p, i) => (p.heading && blockHeadings.includes(p.heading) ? i : -1)).filter((i) => i >= 0);
  const numbered = (p) => p.heading && /^## \d+\.\s/.test(p.heading);
  const markerIdx = parts.findIndex((p) => p.heading && /proje\s*bölüm/i.test(p.heading));
  const boundary = markerIdx >= 0 ? markerIdx : (kitIdx.length ? Math.min(...kitIdx) : parts.length);
  const kitSet = new Set(kitIdx);
  const coreIdx = parts.map((p, i) => (numbered(p) && !kitSet.has(i) && i < boundary ? i : -1)).filter((i) => i >= 0);
  const coreSet = new Set(coreIdx);

  const { stack, removed } = kitSectionScan(parts, kitIdx);
  const extra = extraOf(removed, rewrites, knownLines(block, history));

  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const out = [];
  out.push(...parts[0].lines);
  out.push(...block.split('\n'), ...stackBlock(stack), '');
  parts.forEach((p, i) => {
    if (i === 0 || kitSet.has(i) || coreSet.has(i)) return;
    out.push(...p.lines);
  });
  for (const i of coreIdx) out.push(...parts[i].lines);
  let result = out.join('\n').replace(/\n{3,}/g, '\n\n');
  if (!result.endsWith('\n')) result += '\n';
  return { text: result.replace(/\n/g, eol), extra };
}

// Eski AGENTS.md'yi yönetilen bloklu biçime çevirir. Döner: { text, extra } ya da null (başlıklar yok).
// extra: eski kit bölümlerinde olup yeni blokta karşılığı olmayan satırlar (projeye özgü olabilir).
export function convertAgents(text, block, rewrites = [], history = []) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const src = text.replace(/\r\n/g, '\n');
  const blockHeadings = block.split('\n').filter((l) => HEADING.test(l));
  const parts = sections(src);
  const idx = blockHeadings.map((h) => parts.findIndex((p) => p.heading === h));
  if (!blockHeadings.length || idx.some((i) => i < 0)) {
    if (isLegacyAgents(src)) return convertLegacyAgents(src, block, rewrites, history, parts);
    return null;
  }

  const { stack, removed } = kitSectionScan(parts, idx);
  const known = knownLines(block, history);
  const extra = extraOf(removed, rewrites, known);

  const first = Math.min(...idx);
  const out = [];
  parts.forEach((p, i) => {
    if (i === first) {
      out.push(...block.split('\n'), ...stackBlock(stack), '');
      return;
    }
    if (idx.includes(i)) return;
    out.push(...p.lines);
  });
  let result = out.join('\n').replace(/\n{3,}/g, '\n\n');
  if (!result.endsWith('\n')) result += '\n';
  return { text: result.replace(/\n/g, eol), extra };
}

function readCard(target) {
  const file = path.join(target, 'agent.config.json');
  if (!existsSync(file)) return null;
  try { return JSON.parse(readText(file)); } catch { return null; }
}

// Geriye dönük kilit ve AGENTS.md dönüşümünün planı (diske yazmaz).
export async function planAdopt(kitRoot, target, { git = true } = {}) {
  if (!existsSync(target)) throw Object.assign(new Error(`klasör yok: ${target}`), { exitCode: 2 });
  const card = readCard(target);
  if (!card) throw Object.assign(new Error(`agent.config.json yok ya da okunamıyor — kitle kurulmamış proje; hizalama: node <kit>/scripts/kit.mjs init "<Ad>" --path "${target}" --align`), { exitCode: 2 });
  if (card.kind === 'kit') throw Object.assign(new Error(`hedef bir kit (kind=kit); adopt projeler içindir: ${target}`), { exitCode: 2 });
  if (readLock(target)) throw Object.assign(new Error(`proje zaten kilitli; yükseltme: node <kit>/scripts/kit.mjs upgrade "${target}"`), { exitCode: 2 });

  const profile = card.profile === 'full' || (!card.profile && Array.isArray(card.templates) && card.templates.includes('project-agents')) ? 'full' : 'lite';
  const payload = loadPayload(kitRoot);
  const lite = profile === 'lite';
  const rewrites = lite ? pathRewrites(payload) : [];
  const manifest = buildManifest(kitRoot, { profile, git });
  const retired = lite ? (payload.lite.retired ?? {}) : {};
  const cache = new Map();
  const files = {};
  const unknown = [];
  const manual = [];
  const consider = (loc, src, owner) => {
    const abs = path.join(target, loc);
    if (!existsSync(abs)) return;
    const buf = readFileSync(abs);
    const hash = sha256(buf);
    if (owner === 'seed') { files[loc] = { sha256: hash, owner: 'seed' }; return; }
    const known = historyHashes(kitRoot, src, { lite, rewrites, cache });
    // Yalnız satır sonu farkı olan eski kopya da "dokunulmamış" sayılır (EOL-normalize hash eşleşmesi).
    if (known.has(hash) || known.has(sha256(eolNorm(buf)))) files[loc] = { sha256: hash, owner: 'kit' };
    else {
      unknown.push(loc);
      if (loc in retired) manual.push(manualFor(target, loc, retired, 'eski düzendeki kit kopyası kitin hiçbir sürümüyle aynı değil'));
    }
  };
  for (const [rel, entry] of Object.entries(manifest.files)) consider(rel, entry.source ?? rel, entry.owner);
  for (const old of Object.keys(retired)) consider(old, old, 'kit');
  // Kitin artık taşımadığı eski kit dosyaları (ör. scripts/_lib.ps1, kaldırılmış sarmalayıcılar): yolu kitin
  // Git geçmişinde varsa ve baytı oradaki bir sürümle aynıysa kilide kit malı girer, yükseltme siler (ADR 0020).
  // Geçmişte olup elle değiştirilmişse korunur ve manual yazılır; geçmişte olmayan dosya projenindir.
  for (const loc of obsoleteCandidates(kitRoot, target, profile === 'full' ? payload.full.dirs : ['scripts'])) {
    if (files[loc] || manifest.files[loc] || loc in retired) continue;
    if (!kitHistoryHas(kitRoot, loc)) continue;
    const before = unknown.length;
    consider(loc, loc, 'kit');
    if (unknown.length > before) manual.push(manualFor(target, loc, retired, 'kitin eski sürümündeki dosya, kit artık taşımıyor ama elle değiştirilmiş — gerekmiyorsa sil'));
  }

  const version = /^\d+\.\d+\.\d+/.test(String(card.kitVersion ?? '')) ? String(card.kitVersion).trim() : '0.0.0';
  const answers = {};
  for (const k of ['name', 'slug', 'stack']) if (card[k]) answers[k] = card[k];
  const lock = {
    schema: 1,
    kit: { name: manifest.kit.name, version, commit: null },
    profile,
    answers,
    files: Object.fromEntries(Object.keys(files).sort().map((k) => [k, files[k]])),
  };
  const errors = validateLock(lock);
  if (errors.length) throw new Error('geriye dönük kilit geçersiz: ' + errors.join('; '));

  let agents = null;
  const agentsFile = path.join(target, 'AGENTS.md');
  if (lite && existsSync(agentsFile)) {
    const text = readFileSync(agentsFile, 'utf8');
    let found;
    try { found = findBlock(text); } catch (e) { manual.push({ path: 'AGENTS.md', reason: e.message }); found = undefined; }
    if (found === null) {
      const conv = convertAgents(text, kitBlock(kitRoot), rewrites, blockHistory(kitRoot));
      if (!conv) manual.push({ path: 'AGENTS.md', reason: 'kit bölümlerinin başlıkları bulunamadı; yönetilen bloğu elle ekle (metin: <kit>/payload/lite/agents-block.md.tpl)' });
      else {
        agents = { text: conv.text, backup: conv.extra.length ? text : null, extra: conv.extra };
        if (conv.extra.length) {
          manual.push({ path: 'AGENTS.md', reason: `eski kit bölümlerinde kit metninde olmayan ${conv.extra.length} satır vardı; eski metin AGENTS.md${KIT_OLD} — projeye özgü olanı bloğun dışına taşı, sonra AGENTS.md${KIT_OLD} dosyasını sil` });
        }
      }
    }
  }
  return { target, profile, lock, unknown, manual, agents };
}

export async function adoptProject(kitRoot, target, { dryRun = false, git = true, check = true, allowDirty = false } = {}) {
  const adopt = await planAdopt(kitRoot, target, { git });
  if (!dryRun) {
    if (adopt.agents) {
      if (adopt.agents.backup !== null) writeFileSync(path.join(target, 'AGENTS.md' + KIT_OLD), adopt.agents.backup);
      writeFileSync(path.join(target, 'AGENTS.md'), adopt.agents.text);
    }
    writeLock(target, adopt.lock);
  }
  const plan = await planUpgrade(kitRoot, target, { git, lock: adopt.lock, agentsText: dryRun && adopt.agents ? adopt.agents.text : null });
  if (!dryRun) {
    await applyUpgrade(kitRoot, plan, { allowDirty });
    if (check) plan.check = checkAfterUpgrade(kitRoot, target, { profile: plan.profile, skip: (rel) => plan._internal.manifest.files[rel]?.owner === 'kit' });
  }
  return { adopt, plan };
}

export async function runAdoptCli({ kitRoot, target, dryRun, asJson, allowDirty = false }) {
  if (!target) { console.error('adopt: proje klasörü gerekli — node scripts/kit.mjs adopt <proje> [--dry-run]'); return 2; }
  let r;
  try { r = await adoptProject(kitRoot, target, { dryRun, allowDirty }); }
  catch (e) { console.error(`adopt: ${e.message}`); return e.exitCode ?? 2; }
  const { adopt, plan } = r;
  if (asJson) {
    const { agents, lock, ...rest } = adopt;
    process.stdout.write(JSON.stringify({ adopt: { ...rest, lockedFiles: Object.keys(lock.files).length, agentsConverted: !!agents }, upgrade: publicPlan(plan), dryRun: !!dryRun }, null, 2) + '\n');
    return 0;
  }
  console.log(`adopt: ${target}`);
  console.log(`  geriye dönük kilit: kit ${adopt.lock.kit.version} · ${adopt.profile} · ${Object.keys(adopt.lock.files).length} dosya tanındı`);
  for (const p of adopt.unknown) console.log(`  [tanınmadı] ${p} — kitin hiçbir sürümüyle aynı değil; ezilmez`);
  if (adopt.agents) console.log('  [blok] AGENTS.md kit bölümleri yönetilen bloğa çevrildi');
  for (const m of adopt.manual) console.log(`  [manual] ${m.path} — ${m.reason}`);
  printPlan(plan, { dryRun });
  printCheck(plan.check);
  return plan.check?.fail ? 3 : 0;
}
