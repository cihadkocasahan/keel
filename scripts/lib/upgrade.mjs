// upgrade.mjs — projeyi kilitteki keel sürümünden bu Keel’in sürümüne yükseltir (ADR 0016, dilim 3).
//
//   node scripts/keel.mjs upgrade <proje> [--dry-run] [--json]
//
// Önce plan çıkar, sonra uygular; --dry-run yalnız planı yazar. Karar tablosu (keel dosyaları):
//   projede yok                              → add      (yazılır)
//   projede, yeni keel baytıyla aynı          → —        (dokunulmaz)
//   projede, kilitteki hash ile aynı          → update   (üzerine yazılır)
//   projede, ikisinden de farklı (elle)       → replace  (proje sürümü arşive, keel sürümü yerine; manual satırı)
//   Keel’den kalkmış, kilitteki hash ile aynı   → retire   (el değmemiş: doğrudan silinir, boş klasör kalkar)
//   Keel’den kalkmış, elle değiştirilmiş        → retire   (arşive taşınır; manual satırı)
//   eski yükseltmeden kalan <yol>.keel-new     → retire   (arşive taşınır)
//
// Kirli-dosya bekçisi (Q-012): planın yazacağı/sileceği dosyalardan git'te commit'lenmemiş
// değişikliği olanlar `dirtyWrite`'a girer; uygulama onlara dokunmadan durur (çıkış 2).
// `--allow-dirty` ile geçilirse her kirli dosyanın yükseltme öncesi hali
// `<arşiv>/oncesi/<yol>` altına kopyalanır. .keel-new artıkları ve keel defteri
// (agent.config.json, keel.lock.json, INDEX.md) kapsam dışıdır; göçlerin kendi yazdıkları
// bu listeye giremez — göçler ctx.archive ile kendi arşivini tutar.
// Arşiv: .agentwork/archive/<zaman>-<eski>-to-<yeni>/ altında aynı göreli yollar + ARCHIVE.md listesi (workspace.mjs).
// Yalnız elle değiştirilmiş/kirli dosyalar arşivlenir; el değmemiş kalkan Keel dosyaları doğrudan silinir.
// Her yükseltme sonunda en fazla son ARCHIVE_KEEP (3) zaman damgalı yükseltme arşivi tutulur, eskiler budanır.
// seed dosyası projenindir: yalnız yoksa yazılır, hiç silinmez. AGENTS.md'de (lite) yalnız
// keel:begin/keel:end arası değişir; blok yoksa manual satırı. Yapısal adımlar migrations/<sürüm>.mjs
// (kilitteki sürümden sonra, bu Keel’in sürümüne kadar, sırayla; her adım tekrar çalıştırılabilir).
// Sonunda kilit yeni yükle yazılır ve agent.config.json geçmişine satır eklenir.
//
// Uygulamadan sonra denetim ve onarım koşar (checkAfterUpgrade): onarılan [onarım], kalan [denetim] satırıdır.
//
// Çıkış: 0 tamam (manual satırı olabilir), 1 kilit bozuk, 2 ret veya hata, 3 uygulandı ama denetimde FAIL kaldı. CLI'da kilitsiz projede adopt çalışır.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync, realpathSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildManifest, liteBytes, loadPayload, pathRewrites, sameContent, sha256 } from './manifest.mjs';
import { detectPacks, readCardPacks } from './packs.mjs';
import { createLock, readLock, validateLock, writeLock, LOCK_PATH } from './lock.mjs';
import { findBlock, keelBlock, normalizeBlock, replaceBlock } from './block.mjs';
import { parentOf } from './identity.mjs';
import { isoLocal, readText } from './util.mjs';
import { normalizeCard } from './card.mjs';
import { reconcile } from './reconcile.mjs';
import { ensureWorkspace, workPath, workRel } from './workspace.mjs';
import { buildIndex } from './index.mjs';
import { findPsCommands, rewriteProjectCommands } from './commands.mjs';
import { verify } from './verify.mjs';
import { docCheck } from './doc-check.mjs';
import { missingProjectDocs } from './init.mjs';
import { adrIndex, adrIndexState } from './adr.mjs';

export const KEEL_NEW = '.keel-new';
export const ARCHIVE_KEEP = 3;
const UPGRADE_ARCHIVE_RE = /^\d{8}-\d{6}-/;

// .agentwork/archive/ içindeki zaman damgalı yükseltme arşivlerini budar: en yeni `keep` (varsayılan 3)
// klasör korunur, daha eskiler silinir. `legacy-zwork` gibi zaman damgasız özel klasörlere dokunulmaz.
export function pruneUpgradeArchives(target, { keep = ARCHIVE_KEEP, dryRun = false } = {}) {
  const dir = workPath(target, 'archive');
  if (!existsSync(dir)) return [];
  const list = readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && UPGRADE_ARCHIVE_RE.test(e.name))
    .map((e) => e.name)
    .sort()
    .reverse();
  const drop = list.slice(Math.max(0, keep));
  if (!dryRun) {
    for (const name of drop) rmSync(path.join(dir, name), { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
  }
  return drop.map((name) => workRel('archive', name));
}

// Bu yükseltmenin arşiv klasörü (kök-göreli POSIX). Aynı adda klasör varsa sonuna sayı eklenir.
export function archiveDirFor(target, from, to, now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}${p(now.getSeconds())}`;
  const base = `${stamp}-${from}-to-${to}`;
  let name = base;
  for (let i = 2; existsSync(workPath(target, 'archive', name)); i++) name = `${base}-${i}`;
  return workRel('archive', name);
}

// SemVer karşılaştırması (ön sürüm etiketi sürümden küçük sayılır).
export function semverCmp(a, b) {
  const parse = (v) => {
    const [core, pre = ''] = String(v).trim().split('-', 2);
    return { nums: core.split('.').map((n) => Number.parseInt(n, 10) || 0), pre };
  };
  const x = parse(a), y = parse(b);
  for (let i = 0; i < 3; i++) if ((x.nums[i] ?? 0) !== (y.nums[i] ?? 0)) return (x.nums[i] ?? 0) < (y.nums[i] ?? 0) ? -1 : 1;
  if (x.pre === y.pre) return 0;
  if (!x.pre) return 1;
  if (!y.pre) return -1;
  return x.pre < y.pre ? -1 : 1;
}

// migrations/<sürüm>.mjs dosyaları, sürüme göre sıralı.
export function listMigrations(keelRoot) {
  const dir = path.join(keelRoot, 'migrations');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => /^\d+\.\d+\.\d+(-[\w.]+)?\.mjs$/.test(f))
    .map((f) => ({ version: f.slice(0, -4), file: path.join(dir, f) }))
    .sort((a, b) => semverCmp(a.version, b.version));
}

// Diskteki dosya girdiyle aynı içerik mi (satır sonu farkı yok sayılır; manifest.mjs sameContent).
export const sameOnDisk = (abs, entry) => sameContent(readFileSync(abs), entry);

function keelBytes(keelRoot, profile, rewrites, rel, entry) {
  if (profile === 'full') return readFileSync(path.join(keelRoot, rel));
  return liteBytes(path.join(keelRoot, entry.source ?? rel), rewrites);
}

function readCard(target) {
  const file = path.join(target, 'agent.config.json');
  if (!existsSync(file)) return null;
  try { return normalizeCard(JSON.parse(readText(file))); } catch { return null; }
}

// Planı çıkarır; diske yazmaz. Göç adımları dryRun ile çalıştırılıp değiştirecekleri listelenir.
// lock / agentsText: adopt'un dry-run'ı diske yazmadan kurduğu kilidi ve AGENTS.md metnini verir.
export async function planUpgrade(keelRoot, target, { git = true, lock: givenLock = null, agentsText = null } = {}) {
  const card = readCard(target);
  if (card?.kind === 'keel') throw Object.assign(new Error(`hedef bir keel (kind=keel); upgrade projeler içindir: ${target}`), { exitCode: 2 });
  let lock = givenLock;
  if (!lock) try { lock = readLock(target); }
  catch (e) { throw Object.assign(new Error(`kilit okunamadı (${e.message})`), { exitCode: 1 }); }
  if (!lock) {
    throw Object.assign(new Error(`${LOCK_PATH} yok — kilitsiz (eski düzen) proje. Önce içeri al: node <keel>/scripts/keel.mjs adopt "${target}" (ADR 0016, dilim 4)`), { exitCode: 1 });
  }
  const errors = validateLock(lock);
  if (errors.length) throw Object.assign(new Error('kilit geçersiz — ' + errors.join('; ')), { exitCode: 1 });

  const profile = lock.profile;
  // Stack paketleri (ADR 0022): künyede seçim yoksa projeden algılanır ve uygulamada künyeye yazılır.
  const cardPacks = profile === 'lite' ? readCardPacks(target) : null;
  const packs = profile === 'lite' ? (cardPacks ?? detectPacks(target, { stack: card?.stack ?? '' })) : [];
  const recordPacks = profile === 'lite' && Boolean(card) && !cardPacks;
  const manifest = buildManifest(keelRoot, { profile, git, packs });
  const from = lock.keel.version, to = manifest.keel.version;
  if (semverCmp(from, to) > 0) {
    throw Object.assign(new Error(`proje keel ${from} ile kurulmuş, bu keel ${to}; geri sürüme inilmez`), { exitCode: 2 });
  }
  const local = new RegExp(loadPayload(keelRoot).local);
  const rewrites = profile === 'lite' ? pathRewrites(loadPayload(keelRoot)) : [];
  const actions = [];
  const manual = [];
  const archive = archiveDirFor(target, from, to);

  // Paket skill'i projede kilitsiz ve farklı olarak zaten varsa (proje aynı adla kendi skill'ini yazmış):
  // dokunulmaz, keel malı sayılmaz; klasörün tamamı paketten düşer ve not düşülür.
  if (profile === 'lite') {
    const own = new Set();
    for (const [rel, entry] of Object.entries(manifest.files)) {
      const m = rel.match(/^skills\/([^/]+)\//);
      if (!m || entry.owner !== 'keel' || lock.files[rel] || rel === 'skills/README.md') continue;
      const abs = path.join(target, rel);
      if (existsSync(abs) && !sameOnDisk(abs, entry)) own.add(m[1]);
    }
    for (const name of own) {
      for (const rel of Object.keys(manifest.files)) if (rel.startsWith(`skills/${name}/`) && !lock.files[rel]) delete manifest.files[rel];
      manual.push({ path: `skills/${name}/`, reason: 'projede aynı adlı kendi skill\'i var; keel paketi yazılmadı — Keel’in sürümüyle karşılaştırmak istersen <keel>/skills/' + name + '/' });
    }
  }

  for (const [rel, entry] of Object.entries(manifest.files)) {
    const abs = path.join(target, rel);
    if (entry.owner === 'seed') {
      if (!existsSync(abs)) actions.push({ path: rel, action: 'add', owner: 'seed' });
      continue;
    }
    if (!existsSync(abs)) { actions.push({ path: rel, action: 'add', owner: 'keel' }); continue; }
    if (sameOnDisk(abs, entry)) continue;
    const locked = lock.files[rel];
    if (locked && sameOnDisk(abs, locked)) { actions.push({ path: rel, action: 'update', owner: 'keel' }); continue; }
    actions.push({ path: rel, action: 'replace', owner: 'keel' });
    manual.push({ path: rel, reason: rel === '.githooks/pre-push' ? `projenin kendi push adımı vardı (ör. Git LFS), arşivde (${archive}/${rel}) — .githooks/pre-push.local olarak geri koy; keel hook'u onu çalıştırır` : `elle değiştirilmişti; keel sürümü yazıldı, proje sürümü arşivde (${archive}/${rel}) — farkı incele, projeye özel kısmı proje dosyasına taşı` });
  }

  for (const [rel, entry] of Object.entries(lock.files)) {
    if (entry.owner !== 'keel' || manifest.files[rel]) continue;
    const abs = path.join(target, rel);
    if (!existsSync(abs)) continue;
    const edited = !sameOnDisk(abs, entry);
    // Keel’in eskiden yanlışlıkla kopyaladığı kayıt (sprint, ders): proje kendi satırını yazdıysa artık projenindir, yerinde kalır.
    if (edited && local.test(rel)) {
      manual.push({ path: rel, reason: 'projenin kaydı olarak yerinde kaldı; içinde Keel’in eski satırları da olabilir (sprint numarası, ders) — sana ait olmayanı sil' });
      continue;
    }
    actions.push({ path: rel, action: 'retire', owner: 'keel', edited });
    if (edited) manual.push({ path: rel, reason: `Keel’den kaldırıldı, elle değiştirilmişti; arşive taşındı (${archive}/${rel}) — gerekiyorsa projeye özel yere geri al` });
  }
  if (profile === 'full' && existsSync(path.join(target, 'README.md')) && /assets\/logo\.svg" alt="Keel"/.test(readText(path.join(target, 'README.md')))) {
    manual.push({ path: 'README.md', reason: 'eski kurulum Keel’in README\'sini kopyalamış; projeyi anlatan kendi metninle değiştir' });
  }
  // Eski sürümlerin bıraktığı <yol>.keel-new dosyaları da arşive toplanır.
  for (const rel of new Set([...Object.keys(lock.files), ...Object.keys(manifest.files)])) {
    if (existsSync(path.join(target, rel + KEEL_NEW))) actions.push({ path: rel + KEEL_NEW, action: 'retire', owner: 'leftover' });
  }

  if (profile === 'lite') {
    const agentsFile = path.join(target, 'AGENTS.md');
    if (agentsText !== null || existsSync(agentsFile)) {
      const text = agentsText ?? readFileSync(agentsFile, 'utf8');
      let found = null;
      try { found = findBlock(text); }
      catch (e) { manual.push({ path: 'AGENTS.md', reason: e.message }); found = undefined; }
      if (found === null) {
        manual.push({ path: 'AGENTS.md', reason: 'yönetilen blok (keel:begin/keel:end) yok; keel metni bu dosyada güncellenmez — bloğu ekle (metin: <keel>/payload/lite/agents-block.md.tpl)' });
      } else if (found && normalizeBlock(found.inner) !== keelBlock(keelRoot)) {
        actions.push({ path: 'AGENTS.md', action: 'block', owner: 'managed' });
      }
    }
  }

  // ADR 0019: full projede AGENTS.md projenin malıdır; skill dizini yoksa kendiliğinden yazılmaz, elle eklenir.
  if (profile === 'full' && manifest.files['skills/keel-akis/SKILL.md']) {
    const agentsFile = path.join(target, 'AGENTS.md');
    if (existsSync(agentsFile) && !readFileSync(agentsFile, 'utf8').includes('keel-akis')) {
      manual.push({ path: 'AGENTS.md', reason: 'skill dizini yok (ADR 0019): §1 okuma sırasına skills/keel-akis/SKILL.md, §3\'e skill dizini ekle; örnek <keel>/templates/project-agents.md' });
    }
  }

  const has = (rel) => Boolean(manifest.files[rel]) || existsSync(path.join(target, rel));
  const migrations = [];
  for (const m of listMigrations(keelRoot)) {
    if (semverCmp(m.version, from) <= 0 || semverCmp(m.version, to) > 0) continue;
    const mod = await import(pathToFileURL(m.file).href);
    const changes = [];
    if (typeof mod.before === 'function') changes.push(...(await mod.before({ keelRoot, target, dryRun: true, has, lock, manifest, archive }) ?? []));
    if (typeof mod.after === 'function') changes.push(...(await mod.after({ keelRoot, target, dryRun: true, has, lock, manifest, archive }) ?? []));
    migrations.push({ version: m.version, description: String(mod.description ?? ''), changes });
  }

  // Proje dokümanları (ADR 0024): eski projede eksik olan CONTEXT/CHANGELOG/handoff/ADR listesi/README
  // Keel’in başlangıç metniyle eklenir; var olana dokunulmaz, kilide girmez (projenin malıdır).
  const projectDocs = missingProjectDocs(keelRoot, target, { profile, name: card?.name ?? '', stack: card?.stack ?? '' })
    .map(([rel, text]) => ({ path: rel, text }));
  // ADR listesi: var olan docs/adr/README.md işaretsizse ya da diskteki ADR'lerle uyuşmuyorsa yenilenir.
  const adrList = !projectDocs.some((d) => d.path === 'docs/adr/README.md') && adrIndexState(target).stale;
  if (profile !== 'lite') {
    for (const rel of ['CONTEXT.md', 'CHANGELOG.md', 'docs/handoff.md']) {
      if (!existsSync(path.join(target, rel))) manual.push({ path: rel, reason: 'proje dokümanı yok; full şablonundan üret: node <keel>/scripts/keel.mjs init "<Ad>" --path <proje> --profile full --align' });
    }
  }

  // INDEX.md üretilmiş dosyadır (elle düzenlenmez): yükseltme bir şey değiştirirse komut yolları ve sürüm
  // satırı bayatlar; uygulama onu yeniden üretir ki projedeki `index --check` kapısı kırmızıya düşmesin.
  const changed = actions.length > 0 || migrations.some((m) => m.changes.length) || projectDocs.length > 0 || adrList || from !== to;
  const index = changed && existsSync(path.join(target, 'INDEX.md'));

  // Q-012 kirli-dosya bekçisi: planın yazacağı/sileceği yollardan git'te commit'lenmemiş
  // değişikliği olanlar. .keel-new artıkları keel malıdır; sayılmaz. Git yoksa/okunamazsa boş.
  const dirtySet = gitDirtyPaths(target);
  const dirtyWrite = dirtySet
    ? [...new Set(actions.filter((a) => a.owner !== 'leftover').map((a) => a.path))]
      .filter((rel) => dirtyHit(dirtySet, rel)).sort()
    : [];

  return {
    schema: 1,
    target,
    profile,
    from: { version: from, commit: lock.keel.commit ?? null },
    to: { version: to, commit: manifest.keel.commit ?? null },
    actions,
    archive,
    migrations,
    reconcile: reconcile(keelRoot, target, { dryRun: true }),
    manual,
    projectDocs,
    adrList,
    index,
    dirtyWrite,
    packs: profile === 'lite' ? { list: packs, record: recordPacks } : null,
    _internal: { manifest, lock, rewrites, card },
  };
}

function removeEmptyParents(target, rel) {
  let dir = path.dirname(rel);
  while (dir && dir !== '.') {
    const abs = path.join(target, dir);
    try { if (readdirSync(abs).length) break; rmdirSync(abs); } catch { break; }
    dir = path.dirname(dir);
  }
}

// Planı uygular: önce kirli-dosya bekçisi, sonra göçlerin "before" adımı, dosya tablosu, blok, "after".
export async function applyUpgrade(keelRoot, plan, { allowDirty = false } = {}) {
  const dirty = plan.dirtyWrite ?? [];
  if (dirty.length && !allowDirty) {
    throw Object.assign(new Error(
      `yazılacak/silinecek dosyalarda commit'lenmemiş değişiklik var (${dirty.length}): ` +
      `${dirty.slice(0, 12).join(', ')}${dirty.length > 12 ? ', …' : ''} — önce commit'le ya da --allow-dirty ile önceki halleri arşive aldır`),
      { exitCode: 2 });
  }
  const { manifest, lock, rewrites } = plan._internal;
  const target = plan.target;
  const has = (rel) => Boolean(manifest.files[rel]) || existsSync(path.join(target, rel));
  const mods = [];
  for (const m of listMigrations(keelRoot)) {
    if (!plan.migrations.some((x) => x.version === m.version)) continue;
    mods.push(await import(pathToFileURL(m.file).href));
  }
  const ctx = { keelRoot, target, dryRun: false, has, lock, manifest, archive: plan.archive };
  const archived = [];
  ctx.recordArchive = (rel, why) => archived.push({ path: rel, why }); // göçün arşive taşıdığı dosya da listeye girer
  // --allow-dirty: kirli yazma hedeflerinin yükseltme ÖNCESİ hali arşive alınır — göçler ve
  // dosya tablosu yazmadan önce, tek noktadan (replace/retire'ın kendi arşivi göç sonrası
  // içeriği yakalayabilir; oncesi/ her zaman gerçek önceki haldir).
  if (dirty.length) {
    for (const rel of dirty) {
      const src = path.join(target, rel);
      if (!existsSync(src)) continue;
      const dst = path.join(target, plan.archive, 'oncesi', rel);
      mkdirSync(path.dirname(dst), { recursive: true });
      writeFileSync(dst, readFileSync(src));
      archived.push({ path: `oncesi/${rel}`, why: 'git\'te kirliydi; yükseltme öncesi hali korundu (--allow-dirty)' });
    }
  }
  for (const mod of mods) if (typeof mod.before === 'function') await mod.before(ctx);

  ensureWorkspace(target);
  const toArchive = (rel, why) => {
    const src = path.join(target, rel);
    const dst = path.join(target, plan.archive, rel);
    mkdirSync(path.dirname(dst), { recursive: true });
    writeFileSync(dst, readFileSync(src));
    archived.push({ path: rel, why });
  };
  for (const a of plan.actions) {
    const abs = path.join(target, a.path);
    if (a.action === 'add' || a.action === 'update' || a.action === 'replace') {
      const entry = manifest.files[a.path];
      const bytes = keelBytes(keelRoot, plan.profile, rewrites, a.path, entry);
      if (sha256(bytes) !== entry.sha256) throw new Error(`keel baytı yükle uyuşmuyor: ${a.path}`);
      if (a.action === 'replace') toArchive(a.path, 'elle değiştirilmişti; yerine keel sürümü yazıldı');
      mkdirSync(path.dirname(abs), { recursive: true });
      writeFileSync(abs, bytes);
    } else if (a.action === 'retire') {
      if (a.edited || a.owner === 'leftover') {
        toArchive(a.path, a.owner === 'leftover' ? 'eski yükseltmeden kalan .keel-new' : 'Keel’den kalktı; elle değiştirilmişti');
      }
      rmSync(abs);
      removeEmptyParents(target, a.path);
    } else if (a.action === 'block') {
      const file = path.join(target, 'AGENTS.md');
      const next = replaceBlock(readFileSync(file, 'utf8'), keelBlock(keelRoot));
      if (next !== null) writeFileSync(file, next);
    }
  }

  for (const d of plan.projectDocs ?? []) {
    const abs = path.join(target, d.path);
    if (existsSync(abs)) continue;
    mkdirSync(path.dirname(abs), { recursive: true });
    writeFileSync(abs, d.text);
  }
  if (adrIndexState(target).stale) adrIndex(target, { log: () => {} });

  for (const mod of mods) if (typeof mod.after === 'function') await mod.after(ctx);
  if (archived.length) {
    const lines = [`# Yükseltme arşivi — keel ${plan.from.version} → ${plan.to.version}`, '',
      `- **Tarih:** ${isoLocal()}`, `- **Proje:** ${target}`, '',
      `Bu klasördeki dosyalar yükseltmede ezildi ya da elle değiştirilmişken Keel’den kalktı. İncele, gerekeni projeye özel yere taşı. En fazla son ${ARCHIVE_KEEP} yükseltme arşivi tutulur, eskiler sonraki yükseltmede otomatik silinir.`,
      'Projede kalan sürümle karşılaştırmak için: `git diff --no-index <bu klasör>/<yol> <yol>`', '',
      '| Dosya | Neden |', '|---|---|', ...archived.map((x) => `| \`${x.path}\` | ${x.why} |`), ''];
    writeFileSync(path.join(target, plan.archive, 'ARCHIVE.md'), lines.join('\n'));
    plan.archived = archived;
  }
  plan.pruned = pruneUpgradeArchives(target);
  // Hook baytı yazılınca izin kaybolur; eski kurulumlarda hiç verilmemişti (git hook'u atlar).
  reconcile(keelRoot, target);

  // Kilit yeni yükle yazılır: elle değişenin proje sürümü arşivdedir, diskteki dosya artık kitinkiyle aynıdır.
  const answers = lock.answers && typeof lock.answers === 'object' ? lock.answers : {};
  const next = createLock(manifest, { answers });
  writeLock(target, next);

  // Künye göçlerden sonra yeniden okunur: plan sırasında okunan kopya yazılırsa göçün künyeye eklediği alan silinir.
  const card = plan._internal.card ? readCard(target) ?? plan._internal.card : null;
  if (card) {
    const now = isoLocal();
    card.keelVersion = manifest.keel.version;
    card.updatedAt = now;
    // Projeyi artık bu keel yükseltiyor; künye eski keel klasörünü gösterirse verify R25 uyarır (init de böyle yazar).
    // Künye commit edilir ve birden çok makinede (Windows, Linux, bulut ajanı) paylaşılır: kayıtlı yol bu
    // makinede yoksa başka makineye aittir, ezilmez (o makinede bozulurdu). Bu makinenin yolu `sourceKeels`
    // listesine eklenir; findKeel ve verify R25 listedeki, bu makinede var olan yolu kullanır.
    const prev = String(card.sourceKeel ?? '').trim();
    // Geçici klasördeki keel kopyası silinecektir: geçerli kayıtlı yolun üstüne yazılmaz.
    if (keepSource(prev, keelRoot)) { /* kayıtlı yol durur */ }
    else if (!prev || prev.startsWith('$') || existsSync(prev)) card.sourceKeel = keelRoot;
    else {
      const list = (Array.isArray(card.sourceKeels) ? card.sourceKeels : []).map(String).filter((d) => d && d !== prev && d !== keelRoot);
      card.sourceKeels = [keelRoot, ...list].slice(0, 5);
    }
    card.parent = parentOf(keelRoot) ?? card.parent;
    if (plan.packs?.record) card.skillPacks = plan.packs.list;
    card.history = [...(Array.isArray(card.history) ? card.history.filter(Boolean) : []),
      { at: now, action: 'upgrade', keelVersion: manifest.keel.version, from: plan.from.version }].slice(-20);
    writeFileSync(path.join(target, 'agent.config.json'), JSON.stringify(card, null, 2) + '\n');
  }

  if (plan.index) {
    const indexPath = path.join(target, 'INDEX.md');
    const crlf = readFileSync(indexPath, 'utf8').includes('\r\n');
    const { markdown } = buildIndex(target);
    const lf = markdown.replace(/\r\n/g, '\n');
    writeFileSync(indexPath, crlf ? lf.replace(/\n/g, '\r\n') : lf);
  }
}

const LABELS = { add: 'ekle', update: 'güncelle', replace: 'ez+arşiv', retire: 'arşive', block: 'blok' };

export function publicPlan(plan) {
  const { _internal, ...rest } = plan;
  return { ...rest, projectDocs: (plan.projectDocs ?? []).map((d) => d.path) };
}

export function printPlan(plan, { dryRun, log = console.log }) {
  const fromC = plan.from.commit ? ` @ ${plan.from.commit.slice(0, 7)}` : '';
  const toC = plan.to.commit ? ` @ ${plan.to.commit.slice(0, 7)}` : '';
  log(`upgrade: ${plan.target}`);
  log(`  keel ${plan.from.version}${fromC} → ${plan.to.version}${toC} · ${plan.profile}`);
  for (const a of plan.actions) {
    const label = a.action === 'retire' && !a.edited && a.owner !== 'leftover' ? 'kaldır' : LABELS[a.action];
    log(`  [${label}] ${a.path}`);
  }
  if (plan.actions.some((a) => a.action === 'replace' || (a.action === 'retire' && (a.edited || a.owner === 'leftover')))) {
    log(`  [arşiv] ${plan.archive}/ (yalnız elle değişen/kirli dosyalar burada toplanır; en fazla son ${ARCHIVE_KEEP} arşiv tutulur)`);
  }
  for (const p of plan.pruned ?? []) log(`  [arşiv-temizlik] ${p} (son ${ARCHIVE_KEEP} arşiv sınırını aştığı için silindi)`);
  for (const m of plan.migrations) {
    log(`  [göç] ${m.version}: ${m.description}`);
    for (const c of m.changes) log(`         ${c}`);
  }
  for (const c of plan.reconcile ?? []) log(`  [hizala] ${c.path} — ${c.reason}`);
  if (plan.packs?.record) log(`  [paket] künyeye yazılır: ${plan.packs.list.join(', ')} (algılanan; değiştirmek: keel.mjs packs)`);
  for (const d of plan.projectDocs ?? []) log(`  [ekle] ${d.path} (proje dokümanı; yoktu, başlangıç metniyle)`);
  if (plan.adrList) log('  [hizala] docs/adr/README.md (ADR listesi kendiliğinden üretilir)');
  if (plan.index) log('  [dizin] INDEX.md yeniden üretilir');
  for (const m of plan.manual) log(`  [manual] ${m.path} — ${m.reason}`);
  for (const rel of plan.dirtyWrite ?? []) log(`  [kirli] ${rel} — commit'lenmemiş değişiklik; uygulama durur, önce commit'le ya da --allow-dirty`);
  const changes = plan.actions.length + plan.migrations.reduce((n, m) => n + m.changes.length, 0) + (plan.reconcile ?? []).length + (plan.projectDocs ?? []).length + (plan.adrList ? 1 : 0);
  if (!changes && !plan.manual.length && plan.from.version === plan.to.version) log('Güncel: değişiklik yok.');
  else log(`Plan: ${changes} değişiklik, ${plan.manual.length} manual${dryRun ? ' (dry-run: dosya yazılmadı)' : ''}`);
}

function gitDirty(target) {
  const r = spawnSync('git', ['-C', target, 'status', '--porcelain'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return r.status === 0 && r.stdout.trim().length > 0;
}

// Hedefin git çalışma ağacındaki kirli (commit'lenmemiş) yollar — porcelain v1, hedefe göreli.
// Git deposu değilse ya da git okunamazsa null döner; bekçi o durumda sessiz kalır.
export function gitDirtyPaths(target) {
  const r = spawnSync('git', ['-C', target, '-c', 'core.quotePath=false', 'status', '--porcelain'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) return null;
  const out = new Set();
  for (const line of String(r.stdout).split(/\r?\n/)) {
    if (line.length < 4) continue;
    let p = line.slice(3);
    const arrow = p.indexOf(' -> ');
    if (arrow >= 0) p = p.slice(arrow + 4); // rename/copy: yeni yol
    p = p.replace(/^"|"$/g, '');
    if (p) out.add(p);
  }
  return out;
}

// Kirli kümede yol var mı: tam eşitlik ya da izlenmeyen klasör öneki (`dir/`).
function dirtyHit(dirty, rel) {
  const n = String(rel).replace(/\\/g, '/');
  for (const d of dirty) if (n === d || (d.endsWith('/') && n.startsWith(d))) return true;
  return false;
}

// Yükseltme sonrası denetim ve onarım (ADR 0020): kırılanı yakalar, güvenle onarılabileni onarır, kalanı raporlar.
// Onarımlar: (1) proje malı metinde kalan .ps1 komutu (Keel’den kalkmış betiğe giden yol) → node keel.mjs komutu,
// (2) bayat INDEX.md → yeniden üretilir. Sonra verify ve doc-check yeniden koşar; kalan FAIL/WARN ve kırık
// doküman başvuruları check.findings'e yazılır (manual sayılır, ajan audit-triage / upgrade-onarim ile çözer).
export function checkAfterUpgrade(keelRoot, target, { profile = 'lite', skip = () => false } = {}) {
  const repaired = [];
  const bin = profile === 'full' ? 'scripts' : '.agents/bin';
  for (const rel of rewriteProjectCommands(target, { bin, skip })) repaired.push({ path: rel, reason: '.ps1 komutu node keel.mjs komutuna çevrildi' });
  const indexPath = path.join(target, 'INDEX.md');
  if (existsSync(indexPath)) {
    const disk = readFileSync(indexPath, 'utf8');
    const crlf = disk.includes('\r\n');
    const lf = buildIndex(target).markdown.replace(/\r\n/g, '\n');
    const want = crlf ? lf.replace(/\n/g, '\r\n') : lf;
    if (disk !== want) { writeFileSync(indexPath, want); repaired.push({ path: 'INDEX.md', reason: 'dizin bayattı, yeniden üretildi' }); }
  }
  let res;
  try { res = verify(target); } catch (e) { res = { fail: 1, warn: 0, findings: [{ severity: 'FAIL', id: 'R00', message: `verify koşulamadı: ${e.message}`, file: '' }] }; }
  const findings = res.findings.map((f) => ({ severity: f.severity, id: f.id, message: f.message, file: f.file }));
  const lines = [];
  docCheck(target, { strict: false }, (l) => lines.push(String(l)));
  for (const l of lines) {
    const m = /^\s*\[(HAYALI\/KIRIK REF|MKDOCS KIRIK NAV)\]\s*(.+)$/.exec(l);
    if (m) findings.push({ severity: 'WARN', id: 'doc-check', message: `${m[1]}: ${m[2]}`, file: '' });
  }
  const leftover = [];
  for (const rel of ['AGENTS.md', 'CONTEXT.md', 'README.md', 'PROJE.md', 'docs/handoff.md']) {
    const abs = path.join(target, rel);
    if (existsSync(abs) && findPsCommands(readFileSync(abs, 'utf8')).length) leftover.push(rel);
  }
  for (const rel of leftover) findings.push({ severity: 'WARN', id: 'ps1', message: '.ps1 komutu kaldı (çevrilemedi); node keel.mjs karşılığını yaz', file: rel });
  return {
    repaired,
    fail: findings.filter((f) => f.severity === 'FAIL').length,
    warn: findings.filter((f) => f.severity !== 'FAIL').length,
    findings,
  };
}

export async function upgradeProject(keelRoot, target, { dryRun = false, git = true, check = true, allowDirty = false } = {}) {
  const plan = await planUpgrade(keelRoot, target, { git });
  if (!dryRun) {
    await applyUpgrade(keelRoot, plan, { allowDirty });
    if (check) plan.check = checkAfterUpgrade(keelRoot, target, { profile: plan.profile, skip: (rel) => plan._internal.manifest.files[rel]?.owner === 'keel' });
    // Q-011: her yükseltmeden sonra repo taranır — eksik ekip/alt-ajan/pack önerileri
    // capabilities.json + iş sırasına 'kaynak: keşif' ile düşer. Tarama hatası yükseltmeyi bozmaz.
    try {
      const { kesifIfStale } = await import('./repo-scan.mjs');
      const card = JSON.parse(readText(path.join(target, 'agent.config.json')) || '{}');
      kesifIfStale(target, { keelVersion: String(card.keelVersion || '') });
    } catch { /* keşif taraması yükseltme sonucunu etkilemez */ }
  }
  return plan;
}

export function printCheck(check, log = console.log) {
  if (!check) return;
  for (const r of check.repaired) log(`  [onarım] ${r.path} — ${r.reason}`);
  for (const f of check.findings) log(`  [denetim] ${f.severity} ${f.id} ${f.message}${f.file ? ' → ' + f.file : ''}`);
  if (!check.fail && !check.warn) log('Denetim: TAMAM (verify 0 FAIL, 0 WARN; doküman başvuruları sağlam)');
  else log(`Denetim: ${check.fail} FAIL, ${check.warn} WARN kaldı — skills/upgrade-onarim/SKILL.md ile çöz`);
}

export async function runUpgradeCli({ keelRoot, target, dryRun, asJson, allowDirty = false }) {
  if (!target) { console.error('upgrade: proje klasörü gerekli — node scripts/keel.mjs upgrade <proje> [--dry-run]'); return 2; }
  if (!existsSync(target)) { console.error(`upgrade: klasör yok: ${target}`); return 2; }
  // Kilitsiz ama künyeli (Keel’le kurulmuş eski) proje: ajan tek komutla ilerlesin diye adopt'a geçilir.
  if (!readLock(target) && existsSync(path.join(target, 'agent.config.json'))) {
    if (!asJson) console.log('upgrade: kilit yok → adopt (geriye dönük kilit, sonra yükseltme)');
    const { runAdoptCli } = await import('./adopt.mjs');
    return runAdoptCli({ keelRoot, target, dryRun, asJson, allowDirty });
  }
  if (!dryRun && !asJson && existsSync(path.join(target, '.git')) && gitDirty(target)) {
    console.log('upgrade: uyarı — çalışma ağacında commit edilmemiş değişiklik var; yükseltme farkı onlarla karışır.');
  }
  let plan;
  try { plan = await upgradeProject(keelRoot, target, { dryRun, allowDirty }); }
  catch (e) { console.error(`upgrade: ${e.message}`); return e.exitCode ?? 2; }
  if (asJson) process.stdout.write(JSON.stringify({ ...publicPlan(plan), dryRun: !!dryRun }, null, 2) + '\n');
  else { printPlan(plan, { dryRun }); printCheck(plan.check); }
  return plan.check?.fail ? 3 : 0;
}

const real = (p) => { try { return realpathSync(p); } catch { return path.resolve(p); } };
export function keepSource(prev, keelRoot, tmp = os.tmpdir()) {
  if (!prev || prev.startsWith('$') || !existsSync(prev) || real(prev) === real(keelRoot)) return false;
  const inTmp = (p) => { const r = path.relative(real(tmp), real(p)); return r !== '' && !r.startsWith('..') && !path.isAbsolute(r); };
  return inTmp(keelRoot) && !inTmp(prev);
}
