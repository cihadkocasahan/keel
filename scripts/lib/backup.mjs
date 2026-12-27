// backup.mjs — Keel komple makine ve tek proje bazlı yedekleme / taşıma (export & import).
//
//   keel export --all --out <klasör>                  komple ~/.keel yedeği (workspaces, packs, registry, settings, committer)
//   keel export [<proje-yolu|id>] --out <klasör>      tek proje yedeği (workspace + varsa özel pack)
//   keel import <yedek-klasörü> [--project <yeni-yol>] [--no-hooks] [--dry-run] [--json]
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import {
  ENGINE_ROOT, installThinHooks, isManagedMode, readRegistry, resolvePackDir,
  resolveWorkspace, stateHome, workspacesDir, writeRegistry,
} from './harness.mjs';
import { configPath, isoLocal, keelVersionAt, readConfig, readText, writeAtomic } from './util.mjs';

export const BACKUP_MANIFEST = 'keel-backup.json';
const SKIP_NAMES = new Set(['worktrees', 'tmp', 'node_modules']);

function copyFiltered(src, dst) {
  if (!existsSync(src)) return 0;
  let count = 0;
  const visit = (s, d) => {
    const st = statSync(s);
    if (st.isDirectory()) {
      if (SKIP_NAMES.has(path.basename(s))) return;
      mkdirSync(d, { recursive: true });
      for (const e of readdirSync(s)) {
        if (e.endsWith('.tmp') || SKIP_NAMES.has(e)) continue;
        visit(path.join(s, e), path.join(d, e));
      }
    } else if (st.isFile()) {
      mkdirSync(path.dirname(d), { recursive: true });
      cpSync(s, d, { force: true });
      count++;
    }
  };
  visit(src, dst);
  return count;
}

function readJsonSafe(file) {
  if (!existsSync(file)) return null;
  try { return JSON.parse(readText(file)); } catch { return null; }
}

// ── export ──
export function exportBackup({
  all = false,
  target = '',
  out = '',
  dryRun = false,
  env = process.env,
} = {}) {
  if (!out) throw new Error('export: --out <hedef-klasör> zorunludur.');
  const outDir = path.resolve(out);
  const home = stateHome(env);
  const reg = readRegistry(env);
  const now = isoLocal();
  const keelVer = keelVersionAt(ENGINE_ROOT) || '0.0.0';

  if (all) {
    const wsEntries = Object.values(reg.workspaces);
    const copied = { workspaces: wsEntries.length, packs: 0, files: 0 };
    if (!dryRun) {
      mkdirSync(outDir, { recursive: true });
      copied.files += copyFiltered(workspacesDir(env), path.join(outDir, 'workspaces'));
      const packsSrc = path.join(home, 'packs');
      if (existsSync(packsSrc)) {
        copied.packs = readdirSync(packsSrc, { withFileTypes: true }).filter((e) => e.isDirectory()).length;
        copied.files += copyFiltered(packsSrc, path.join(outDir, 'packs'));
      }
      const settingsFile = path.join(home, 'settings.json');
      if (existsSync(settingsFile)) {
        cpSync(settingsFile, path.join(outDir, 'settings.json'), { force: true });
        copied.files++;
      }
      const cfg = readConfig({ env });
      if (cfg) {
        writeAtomic(path.join(outDir, 'machine-config.json'), JSON.stringify(cfg, null, 2) + '\n');
        copied.files++;
      }
      writeAtomic(path.join(outDir, 'registry.json'), JSON.stringify(reg, null, 2) + '\n');
      const manifest = {
        schema: 1,
        kind: 'all',
        keelVersion: keelVer,
        exportedAt: now,
        workspaces: wsEntries.map((w) => ({ id: w.id, name: w.name, mode: w.mode, vcs: w.vcs || 'git', pack: w.pack || '', projectRoot: w.projectRoot })),
      };
      writeAtomic(path.join(outDir, BACKUP_MANIFEST), JSON.stringify(manifest, null, 2) + '\n');
    }
    return { kind: 'all', outDir, workspaces: wsEntries.length, copied, dryRun };
  }

  // Tek proje export: yol veya workspace id
  const byId = target && reg.workspaces[target] ? reg.workspaces[target] : null;
  let entry = byId;
  let wsId = byId?.id || '';
  if (!entry) {
    const ws = resolveWorkspace(target || process.cwd(), env);
    if (!isManagedMode(ws.mode)) {
      throw new Error(`Bağlı bir harness projesi bulunamadı: ${target || process.cwd()}`);
    }
    wsId = ws.id;
    entry = reg.workspaces[ws.id] || { id: ws.id, name: ws.name, projectRoot: ws.projectRoot, mode: ws.mode, vcs: ws.vcs || 'git', pack: ws.pack || '' };
  }

  const wsSrc = path.join(workspacesDir(env), wsId);
  if (!existsSync(wsSrc)) throw new Error(`Workspace state klasörü bulunamadı: ${wsSrc}`);

  let filesCopied = 0;
  let packIncluded = '';
  if (!dryRun) {
    mkdirSync(outDir, { recursive: true });
    filesCopied += copyFiltered(wsSrc, path.join(outDir, 'workspaces', wsId));

    // Projeye özel (builtin olmayan) pack varsa onu da yedeğe al
    const packRef = entry.packPath || entry.pack || '';
    if (packRef) {
      const pDir = resolvePackDir(packRef, env);
      const builtinBase = path.join(ENGINE_ROOT, 'packs');
      if (pDir && !pDir.startsWith(builtinBase)) {
        const pId = entry.pack || path.basename(pDir);
        filesCopied += copyFiltered(pDir, path.join(outDir, 'packs', pId));
        packIncluded = pId;
      }
    }

    const manifest = {
      schema: 1,
      kind: 'project',
      keelVersion: keelVer,
      exportedAt: now,
      workspace: { ...entry, id: wsId },
      ...(packIncluded ? { packIncluded } : {}),
    };
    writeAtomic(path.join(outDir, BACKUP_MANIFEST), JSON.stringify(manifest, null, 2) + '\n');
  }

  return { kind: 'project', id: wsId, name: entry.name, outDir, filesCopied, packIncluded, dryRun };
}

// ── import ──
export function importBackup({
  source,
  project = '',
  noHooks = false,
  dryRun = false,
  env = process.env,
} = {}) {
  if (!source) throw new Error('import: yedek klasörü yolu zorunludur.');
  const srcDir = path.resolve(source);
  const mf = readJsonSafe(path.join(srcDir, BACKUP_MANIFEST));
  if (!mf || mf.schema !== 1 || !['all', 'project'].includes(mf.kind)) {
    throw new Error(`Geçerli bir Keel yedeği değil (${BACKUP_MANIFEST} eksik veya bozuk): ${srcDir}`);
  }

  const home = stateHome(env);
  const reg = readRegistry(env);
  const restored = [];
  const needsReattach = [];
  let packsRestored = 0;

  if (!dryRun) {
    mkdirSync(workspacesDir(env), { recursive: true });
  }

  // Özel pack'leri ~/.keel/packs/ altına yükle
  const packsSrc = path.join(srcDir, 'packs');
  if (existsSync(packsSrc)) {
    for (const e of readdirSync(packsSrc, { withFileTypes: true })) {
      if (!e.isDirectory()) continue;
      if (!dryRun) copyFiltered(path.join(packsSrc, e.name), path.join(home, 'packs', e.name));
      packsRestored++;
    }
  }

  if (mf.kind === 'all') {
    const srcReg = readJsonSafe(path.join(srcDir, 'registry.json')) || { workspaces: {} };
    for (const [id, entry] of Object.entries(srcReg.workspaces || {})) {
      const wsSrc = path.join(srcDir, 'workspaces', id);
      if (existsSync(wsSrc) && !dryRun) {
        copyFiltered(wsSrc, path.join(workspacesDir(env), id));
      }
      reg.workspaces[id] = { ...entry, id, updatedAt: isoLocal() };
      const existsLocally = entry.projectRoot && existsSync(entry.projectRoot);
      if (existsLocally) {
        if (!noHooks && entry.vcs !== 'none' && !dryRun) installThinHooks(entry.projectRoot);
        restored.push({ id, name: entry.name, projectRoot: entry.projectRoot, status: 'linked' });
      } else {
        needsReattach.push({ id, name: entry.name, oldPath: entry.projectRoot });
        restored.push({ id, name: entry.name, projectRoot: entry.projectRoot, status: 'path-missing' });
      }
    }
    if (!dryRun) {
      const settingsSrc = path.join(srcDir, 'settings.json');
      if (existsSync(settingsSrc)) cpSync(settingsSrc, path.join(home, 'settings.json'), { force: true });
      const cfgSrc = path.join(srcDir, 'machine-config.json');
      const cfgDst = configPath({ env });
      if (existsSync(cfgSrc) && !existsSync(cfgDst)) {
        mkdirSync(path.dirname(cfgDst), { recursive: true });
        cpSync(cfgSrc, cfgDst, { force: true });
      }
      writeRegistry(reg, env);
    }
    return { kind: 'all', restored, needsReattach, packsRestored, dryRun };
  }

  // Tek proje import
  const entry = mf.workspace;
  if (!entry?.id) throw new Error('Yedekte workspace kimliği eksik.');
  const targetProject = project ? path.resolve(project) : entry.projectRoot;
  const wsSrc = path.join(srcDir, 'workspaces', entry.id);
  if (existsSync(wsSrc) && !dryRun) {
    copyFiltered(wsSrc, path.join(workspacesDir(env), entry.id));
  }
  const updatedEntry = { ...entry, projectRoot: targetProject, updatedAt: isoLocal() };
  if (mf.packIncluded) {
    updatedEntry.pack = mf.packIncluded;
    delete updatedEntry.packPath;
  }
  reg.workspaces[entry.id] = updatedEntry;
  const existsLocally = targetProject && existsSync(targetProject);
  if (!dryRun) {
    writeRegistry(reg, env);
    if (existsLocally && !noHooks && updatedEntry.vcs !== 'none') installThinHooks(targetProject);
  }
  if (!existsLocally) needsReattach.push({ id: entry.id, name: entry.name, oldPath: targetProject });
  restored.push({ id: entry.id, name: entry.name, projectRoot: targetProject, status: existsLocally ? 'linked' : 'path-missing' });

  return { kind: 'project', restored, needsReattach, packsRestored, dryRun };
}

// ── CLI girişleri ──
export function runExportCli(o) {
  try {
    const out = o.out && o.out !== true ? String(o.out) : '';
    const all = !!o.all;
    const target = !all ? (o._?.[0] ? String(o._[0]) : (o.path && o.path !== true ? String(o.path) : process.cwd())) : '';
    const res = exportBackup({ all, target, out, dryRun: !!o['dry-run'] });
    if (o.json) { console.log(JSON.stringify(res, null, 2)); return 0; }
    if (res.kind === 'all') {
      console.log(`${res.dryRun ? '[dry-run] ' : ''}Komple yedek oluşturuldu: ${res.outDir} (${res.workspaces} workspace, ${res.copied.packs} özel pack)`);
    } else {
      console.log(`${res.dryRun ? '[dry-run] ' : ''}Proje yedeği oluşturuldu: ${res.name} (${res.id}) → ${res.outDir}`);
    }
    return 0;
  } catch (e) {
    console.error(`export: ${e.message}`);
    return 2;
  }
}

export function runImportCli(o) {
  try {
    const source = o._?.[0] ? String(o._[0]) : (o.from && o.from !== true ? String(o.from) : '');
    const project = o.project && o.project !== true ? String(o.project) : '';
    const res = importBackup({ source, project, noHooks: !!o['no-hooks'], dryRun: !!o['dry-run'] });
    if (o.json) { console.log(JSON.stringify(res, null, 2)); return 0; }
    console.log(`${res.dryRun ? '[dry-run] ' : ''}Yedek yüklendi (${res.kind}): ${res.restored.length} workspace, ${res.packsRestored} özel pack`);
    for (const r of res.restored) {
      console.log(`  [${r.status === 'linked' ? 'BAĞLANDI' : 'YOL YOK '}] ${r.name} (${r.id}) → ${r.projectRoot}`);
    }
    if (res.needsReattach.length) {
      console.log('Not: Yolu bu PC\'de farklı olan projeleri klonladıktan sonra o klasörde `keel attach` çalıştırın (mevcut hafıza otomatik eşleşir).');
    }
    return 0;
  } catch (e) {
    console.error(`import: ${e.message}`);
    return 2;
  }
}
