// update.mjs — global Keel CLI güncelleme komutu (`keel update`).
//
//   keel update [--tag vX.Y.Z | --branch <dal>] [--repo <owner/repo>] [--local [<klasör>]] [--dry-run] [--json]
//
// Varsayılan kaynak: GitHub (git+https://github.com/<repo>.git#<ref>). Etiket/dal verilmezse
// en yeni vX.Y.Z release etiketini `git ls-remote --tags` ile çözer; bulunamazsa master dalından kurar.
// `github:` kısayolu yerine açık git+https kullanılır: npm kısayolu bağlantı hatasında SSH'ye
// düşüp yanıltıcı "Permission denied (publickey)" üretiyordu (Q-131).
// `--local` verilirse yerel Keel kaynak reposundan `npm run release:local` çalıştırır.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { behindWorkspaces, ENGINE_ROOT, UPGRADE_HINT } from './harness.mjs';
import { compareVersions, parseVersion } from './release.mjs';
import { findKeel, isKeelRoot, keelVersionAt } from './util.mjs';

export const DEFAULT_REPO = 'cihadkocasahan/keel';
const npmBin = () => (process.platform === 'win32' ? 'npm.cmd' : 'npm');

export function pickLatestTag(lsRemoteStdout) {
  const tags = String(lsRemoteStdout ?? '')
    .split(/\r?\n/)
    .map((line) => line.split('\t')[1] ?? '')
    .filter((ref) => ref.startsWith('refs/tags/') && !ref.endsWith('^{}'))
    .map((ref) => ref.slice('refs/tags/'.length))
    .filter((t) => parseVersion(t))
    .sort((a, b) => compareVersions(a, b));
  return tags.at(-1) ?? '';
}

export function resolveUpdatePlan({
  tag = '',
  branch = '',
  repo = DEFAULT_REPO,
  local = false,
  cwd = process.cwd(),
  exec = spawnSync,
} = {}) {
  const currentVersion = keelVersionAt(ENGINE_ROOT) || '0.0.0';
  if (local) {
    const localRef = typeof local === 'string' && local !== 'true' ? path.resolve(local) : '';
    const candidate = localRef || (isKeelRoot(cwd) ? cwd : findKeel(cwd));
    if (!candidate || !isKeelRoot(candidate)) {
      throw new Error('update --local: Keel kaynak reposu bulunamadı (keel update --local <klasör>).');
    }
    return {
      mode: 'local',
      currentVersion,
      source: candidate,
      ref: 'local',
      command: `${npmBin()} run release:local`,
      args: ['run', 'release:local'],
      cwd: candidate,
    };
  }

  let ref = String(tag || branch || '').trim();
  if (!ref) {
    const url = `https://github.com/${repo}.git`;
    const ls = exec('git', ['ls-remote', '--tags', url], { encoding: 'utf8', windowsHide: true });
    if (ls.status === 0) ref = pickLatestTag(ls.stdout);
    if (!ref) ref = 'master';
  }
  const spec = `git+https://github.com/${repo}.git#${ref}`;
  return {
    mode: 'github',
    currentVersion,
    repo,
    ref,
    source: spec,
    command: `${npmBin()} install -g ${spec}`,
    args: ['install', '-g', spec],
    cwd: process.cwd(),
  };
}

// Yeni kurulan paketin sürümü. `keel identity` bulunulan projenin sürümünü yazdığı için kullanılmaz.
export function installedVersionOf({ exec = spawnSync } = {}) {
  const r = exec('npm root -g', { encoding: 'utf8', shell: true, windowsHide: true });
  return r.status === 0 && r.stdout?.trim() ? keelVersionAt(path.join(r.stdout.trim(), 'keel-kit')) || '' : '';
}

export function afterUpdateLines(version, env = process.env) {
  const behind = parseVersion(version) ? behindWorkspaces(version, env) : [];
  return behind.length
    ? [`${behind.length} proje eski sürümle bağlı: ${behind.map((w) => w.name).join(', ')}`, `Yenilemek için: ${UPGRADE_HINT}`]
    : ['Bağlı projelerde ek işlem gerekmez.'];
}

export function runUpdateCli(o = {}) {
  try {
    const localOpt = o.local === true ? true : (o.local ? String(o.local) : false);
    const plan = resolveUpdatePlan({
      tag: o.tag && o.tag !== true ? String(o.tag) : '',
      branch: o.branch && o.branch !== true ? String(o.branch) : '',
      repo: o.repo && o.repo !== true ? String(o.repo) : DEFAULT_REPO,
      local: localOpt,
      cwd: o.root && o.root !== true ? String(o.root) : process.cwd(),
    });

    if (o['dry-run']) {
      if (o.json) { console.log(JSON.stringify({ ...plan, dryRun: true }, null, 2)); return 0; }
      console.log(`[dry-run] Mevcut: v${plan.currentVersion} → ${plan.source}`);
      console.log(`  Komut: ${plan.command}`);
      return 0;
    }

    if (!o.json) console.log(`Güncelleniyor: v${plan.currentVersion} → ${plan.source}`);
    const exec = typeof o.exec === 'function' ? o.exec : spawnSync;
    const opts = {
      cwd: plan.cwd,
      stdio: o.json ? 'pipe' : 'inherit',
      encoding: 'utf8',
      shell: process.platform === 'win32',
      windowsHide: true,
    };
    let res = exec(npmBin(), plan.args, opts);
    if (res.status !== 0) {
      if (!o.json) console.error('update: kurulum başarısız, bir kez daha deneniyor…');
      res = exec(npmBin(), plan.args, opts);
    }
    if (res.status !== 0) {
      if (o.json) console.log(JSON.stringify({ ...plan, ok: false, exit: res.status ?? 1, stderr: res.stderr || '' }, null, 2));
      else console.error(`update: kurulum başarısız (exit=${res.status ?? 1})`);
      return res.status ?? 1;
    }

    const installedVersion = installedVersionOf() || plan.ref;
    if (o.json) {
      console.log(JSON.stringify({ ...plan, ok: true, installedVersion, behind: parseVersion(installedVersion) ? behindWorkspaces(installedVersion).map((w) => w.name) : [] }, null, 2));
      return 0;
    }
    console.log(`Tamam: ${plan.source} kuruldu (${installedVersion}).`);
    for (const line of afterUpdateLines(installedVersion)) console.log(`  ${line}`);
    return 0;
  } catch (e) {
    if (o.json) console.log(JSON.stringify({ ok: false, error: e.message }, null, 2));
    else console.error(`update: ${e.message}`);
    return 2;
  }
}
