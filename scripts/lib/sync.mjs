// sync.mjs — Keel’i kopyalara taşır (eski sync-keel.ps1).
// Künyesi olan proje (lite ya da full) kilitle yükselir: kilit varsa upgrade, yoksa adopt (ADR 0016).
// Klasör kopyası yalnız keel kopyaları (kind=keel) ve künyesiz eski klasörler için kalır.
// Çıkış: 0 tamam, 1 kök denetimi ya da bir kopyanın denetimi kırmızı, 2 dry-run'da fark var.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { loadPayload } from './manifest.mjs';
import { verify, formatFinding } from './verify.mjs';
import { copyKeelItem } from './init-full.mjs';
import { writeManifest } from './card.mjs';
import { lockProject, LOCK_PATH, LEGACY_LOCK_PATH } from './lock.mjs';
import { initCoordination } from './init.mjs';
import { buildIndex } from './index.mjs';
import { alignmentBaseline, writeAlignmentNote } from './align.mjs';
import { readText, keelVersionAt } from './util.mjs';

const hashOf = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

function fileMap(base, dir) {
  const map = new Map();
  const abs = path.join(base, dir);
  if (!existsSync(abs) || !statSync(abs).isDirectory()) return map;
  const walk = (d, rel) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(path.join(d, e.name), r);
      else if (e.isFile()) map.set(r, path.join(d, e.name));
    }
  };
  walk(abs, '');
  return map;
}

function readCard(dir) {
  const f = path.join(dir, 'agent.config.json');
  if (!existsSync(f)) return null;
  try { return JSON.parse(readText(f)); } catch { return null; }
}

function findTargets(keelRoot, { only = [], external = [] }, log) {
  let targets = [];
  for (const group of ['keels', 'projects']) {
    const g = path.join(keelRoot, group);
    if (!existsSync(g)) continue;
    for (const name of readdirSync(g).sort()) {
      const dir = path.join(g, name);
      if (!statSync(dir).isDirectory() || !existsSync(path.join(dir, 'AGENTS.md'))) continue;
      targets.push({ kind: group === 'keels' ? 'keel' : 'proje', dir, name, rel: `${group}/${name}` });
    }
  }
  for (const ext of external) {
    if (!ext) continue;
    const abs = path.resolve(keelRoot, ext);
    if (!existsSync(abs)) { log(`[UYARI] External hedef bulunamadı: ${abs}`); continue; }
    targets.push({ kind: 'external', dir: abs, name: path.basename(abs), rel: abs });
  }
  if (only.length) {
    targets = targets.filter((t) => only.some((o) => t.name === o || t.rel === o || t.rel === `projects/${o}` || t.rel === `keels/${o}` || t.dir === o));
  }
  return targets;
}

async function upgradeTarget(keelRoot, t, before, version, { dryRun, noVerify }, log) {
  const hasLock = [LOCK_PATH, LEGACY_LOCK_PATH].some((rel) => existsSync(path.join(t.dir, rel)));
  const cmd = hasLock ? 'upgrade' : 'adopt';
  let plan; let manual;
  try {
    if (hasLock) {
      plan = await (await import('./upgrade.mjs')).upgradeProject(keelRoot, t.dir, { dryRun });
      manual = plan.manual;
    } else {
      const r = await (await import('./adopt.mjs')).adoptProject(keelRoot, t.dir, { dryRun });
      plan = r.plan;
      manual = [...r.adopt.manual, ...plan.manual];
    }
  } catch (e) {
    log('');
    log(`[${t.rel}]  ${cmd} · FAIL`);
    log(`  ${e.message}`);
    return { fail: true };
  }
  const changes = plan.actions.filter((a) => a.action !== 'keep');
  let count = changes.length + plan.migrations.reduce((n, m) => n + m.changes.length, 0);
  if (!hasLock) count++;
  log('');
  log(`[${t.rel}]  ${plan.profile} · ${cmd} · sürüm ${before} → ${version} · ${count} değişiklik, ${manual.length} manual`);
  if (!hasLock) log('  kilit: geriye dönük kuruluyor (adopt)');
  for (const a of changes) log(`  ${a.action}: ${a.path}`);
  for (const m of manual) log(`  [manual] ${m.path} — ${m.reason}`);
  for (const r of plan.check?.repaired ?? []) log(`  [onarım] ${r.path} — ${r.reason}`);
  for (const f of (plan.check?.findings ?? []).filter((x) => x.id === 'doc-check' || x.id === 'ps1')) log(`  [denetim] ${f.severity} ${f.message}${f.file ? ' → ' + f.file : ''}`);
  let verifyResult = '—';
  let fail = false;
  if (!dryRun && !noVerify) {
    const v = verify(t.dir);
    verifyResult = v.fail ? 'FAIL' : 'TAMAM';
    fail = v.fail > 0;
    log(`  verify: ${verifyResult}`);
  }
  return { fail, row: { target: t.rel, kind: t.kind, version: `${before} → ${version}`, added: 0, updated: count, same: 0, verify: verifyResult } };
}

function copyTarget(keelRoot, t, before, version, { dryRun, noVerify }, log) {
  const payload = loadPayload(keelRoot);
  const local = new RegExp(payload.local);
  const seeds = payload.full.seed ?? {};
  const baseline = dryRun ? null : alignmentBaseline(keelRoot, t.dir, 'full');
  let added = 0; let updated = 0; let same = 0;
  const newFiles = []; const updatedFiles = []; const extraNotes = [];
  for (const dir of payload.full.dirs) {
    const src = fileMap(keelRoot, dir);
    const dst = fileMap(t.dir, dir);
    for (const [k, abs] of src) {
      if (local.test(`${dir}/${k}`) || seeds[`${dir}/${k}`]) continue; // tohum dosyası kopyanın malı
      if (!dst.has(k)) { added++; newFiles.push(`${dir}/${k}`); }
      else if (hashOf(abs) === hashOf(dst.get(k))) same++;
      else { updated++; updatedFiles.push(`${dir}/${k}`); }
    }
    // Kopyada olup Keel’de olmayan dosya silinmez (proje türevi skill, kopyaya özel şablon); yalnız raporlanır.
    const extra = [...dst.keys()].filter((k) => !src.has(k)).length;
    if (extra) extraNotes.push(`${dir}:${extra}`);
  }
  for (const f of payload.full.files) {
    const src = path.join(keelRoot, f);
    if (!existsSync(src)) continue;
    const dst = path.join(t.dir, f);
    if (!existsSync(dst)) { added++; newFiles.push(f); }
    else if (hashOf(src) === hashOf(dst)) same++;
    else { updated++; updatedFiles.push(f); }
  }

  let verifyResult = 'atlandı';
  let fail = false;
  if (!dryRun) {
    for (const item of [...payload.full.dirs, ...payload.full.files]) copyKeelItem(keelRoot, t.dir, item, local);
    const cardFile = path.join(t.dir, 'agent.config.json');
    const card = readCard(t.dir);
    if (card) {
      writeManifest(cardFile, {
        kind: card.kind || 'project', name: card.name || t.name, slug: card.slug || t.name, keelVersion: version,
        templates: (card.templates || []).filter(Boolean).map(String), answers: card.answers ? String(card.answers) : '',
        outputs: (card.outputs || []).filter(Boolean).map(String), action: 'sync',
        sourceKeel: t.kind === 'external' ? keelRoot : '',
      });
    }
    lockProject(keelRoot, t.dir, { profile: 'full' });
    initCoordination(keelRoot, t.dir);
    writeFileSync(path.join(t.dir, 'INDEX.md'), buildIndex(t.dir).markdown);
    if (baseline) writeAlignmentNote(keelRoot, t.dir, baseline);
    if (!noVerify) {
      const v = verify(t.dir);
      if (v.fail) {
        verifyResult = 'FAIL';
        fail = true;
        log('');
        log(`[${t.rel}] verify FAIL:`);
        for (const f of v.findings) log(`  ${formatFinding(f)}`);
      } else verifyResult = 'TAMAM';
    }
  }
  const versionText = before !== version ? `${before} → ${version}` : before;
  log('');
  log(`[${t.rel}]  ${t.kind} · sürüm ${versionText}`);
  log(`  yeni: ${added}  güncel: ${updated}  aynı: ${same}  verify: ${verifyResult}`);
  if (extraNotes.length) log(`  korunan özel dosyalar → ${extraNotes.join(', ')}`);
  if (dryRun) {
    for (const f of newFiles) log(`  yeni: ${f}`);
    for (const f of updatedFiles) log(`  güncellenecek: ${f}`);
  }
  return { fail, row: { target: t.rel, kind: t.kind, version: versionText, added, updated, same, verify: verifyResult } };
}

export async function syncKeel(keelRoot, { only = [], external = [], dryRun = false, noVerify = false, skipRootCheck = false } = {}, log = console.log) {
  const version = keelVersionAt(keelRoot) || '0.0.0';
  if (!skipRootCheck) {
    log('');
    log(`kök denetimi: ${keelRoot}`);
    const v = verify(keelRoot);
    if (v.fail) {
      for (const f of v.findings) log(formatFinding(f));
      log('sync iptal: kök verify FAIL verdi. Önce kökü düzelt, sonra taşı.');
      return 1;
    }
    log('kök: TAMAM');
  }
  const targets = findTargets(keelRoot, { only, external }, log);
  if (!targets.length) {
    log('sync: taşınacak kopya bulunamadı (--external <proje> verin; yerel keels/*, projects/* de yok).');
    return 0;
  }
  log('');
  log(`sync: keel ${version}  →  ${targets.length} kopya`);
  const rows = [];
  let failCount = 0;
  for (const t of targets) {
    const before = keelVersionAt(t.dir) || '0.0.0';
    const card = readCard(t.dir);
    const r = card && card.kind !== 'keel'
      ? await upgradeTarget(keelRoot, t, before, version, { dryRun, noVerify }, log)
      : copyTarget(keelRoot, t, before, version, { dryRun, noVerify }, log);
    if (r.fail) failCount++;
    if (r.row) rows.push(r.row);
  }
  log('');
  log('────────────────────────────────');
  if (dryRun) {
    log('DRY-RUN: hiçbir dosya yazılmadı.');
    // CI kapısı: 0 kopyalar güncel, 1 kök kırmızı, 2 fark var.
    const diff = rows.reduce((n, r) => n + r.added + r.updated, 0);
    if (diff) { log(`Fark var: ${diff} dosya taşınmayı bekliyor.`); return 2; }
    log('Fark yok: kopyalar güncel.');
    return failCount ? 1 : 0;
  }
  const totalNew = rows.reduce((n, r) => n + r.added, 0);
  const totalUpd = rows.reduce((n, r) => n + r.updated, 0);
  log(`taşınan: ${totalNew} yeni, ${totalUpd} güncel dosya · ${rows.length} kopya`);
  if (failCount) { log(`FAIL: ${failCount} kopya verify vermedi`); return 1; }
  log('Sonuç: TAMAM');
  return 0;
}

const list = (v) => (v === undefined || v === true ? [] : (Array.isArray(v) ? v : [v]).flatMap((x) => String(x).split(',')).map((s) => s.trim()).filter(Boolean));

export function runSyncCli({ keelRoot, ...o }) {
  return syncKeel(keelRoot, {
    only: list(o.only), external: [...list(o.external), ...(o._ || []).map(String)],
    dryRun: !!(o['dry-run'] || o.dryrun), noVerify: !!(o['no-verify'] || o.noverify), skipRootCheck: !!(o['skip-root-check'] || o.skiprootcheck),
  });
}
