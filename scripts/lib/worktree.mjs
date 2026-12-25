// worktree.mjs — paralel oturumlar için git worktree ve kısa ömürlü dal (ADR 0025).
//
// Bir proje aynı anda birden çok ajanla çalışırken her paralel oturum kendi çalışma ağacında
// (`.agentwork/worktrees/<ajan>-<kısa kimlik>`) ve kendi dalında (`feature/<ajan>-<kısa kimlik>`) çalışır.
// Dal, projenin dal stratejisinin iş dalından açılır (branch.mjs: develop-master/gitflow → develop, trunk → master)
// ve `session end --merge` ile yine oraya --no-ff birleşir. Oturum kaydı ana çalışma ağacında tek yerde durur:
// bağlı (linked) worktree'den çalışan komutlar kaydı ana ağaçtaki projeden okur (coordRoot).
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';

export const WORKTREE_DIR = '.agentwork/worktrees';
const EXCLUDE_LINE = '/.agentwork/worktrees/';

export const gitIn = (cwd, args) => spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const out = (r) => (r.status === 0 ? r.stdout.trim() : '');

export function real(p) {
  try { return realpathSync.native(path.resolve(p)); } catch { return path.resolve(p); }
}

// Windows'ta büyük/küçük harf ve ters bölü farkı aynı yol sayılır.
export function samePath(a, b) {
  if (!a || !b) return false;
  let x = real(a), y = real(b);
  if (process.platform === 'win32') { x = x.toLowerCase(); y = y.toLowerCase(); }
  return x === y;
}

// Depo bilgisi: top = bu çalışma ağacının kökü, mainTop = ana çalışma ağacının kökü,
// rel = projenin depo içindeki yeri (proje deponun alt klasörü olabilir), linked = bağlı worktree mi.
// Bir komut aynı kökü defalarca sorar; bulunan depo süreç boyunca hatırlanır (depo değilse hatırlanmaz: init sonradan açar).
const repoCache = new Map();
export function repoInfo(root) {
  if (!root || !existsSync(root)) return null;
  const key = path.resolve(root);
  const hit = repoCache.get(key);
  if (hit && existsSync(path.join(hit.top, '.git'))) return { ...hit };
  const info = readRepoInfo(root);
  if (info) repoCache.set(key, info); else repoCache.delete(key);
  return info && { ...info };
}
function readRepoInfo(root) {
  const [top = '', common = ''] = out(gitIn(root, ['rev-parse', '--show-toplevel', '--path-format=absolute', '--git-common-dir'])).split(/\r?\n/);
  if (!top) return null;
  const mainTop = common && path.basename(common) === '.git' ? path.dirname(common) : top;
  let rel = path.relative(real(top), real(root));
  if (rel.startsWith('..') || path.isAbsolute(rel)) rel = '';
  return { top: real(top), mainTop: real(mainTop), rel, common: common ? real(common) : '', linked: !samePath(top, mainTop) };
}

// Oturum kaydının tutulduğu proje kökü: bağlı worktree'den çağrılınca ana ağaçtaki aynı proje.
export function coordRoot(root) {
  const info = repoInfo(root);
  if (!info || !info.linked) return root;
  return path.join(info.mainTop, info.rel);
}

export const hasHead = (root) => gitIn(root, ['rev-parse', '--verify', '--quiet', 'HEAD']).status === 0;
export const hasLocalBranch = (root, b) => gitIn(root, ['rev-parse', '--verify', '--quiet', `refs/heads/${b}`]).status === 0;
export const currentBranch = (root) => out(gitIn(root, ['symbolic-ref', '--quiet', '--short', 'HEAD']));

// Dalın çıkış yaptığı çalışma ağacı (yoksa null). git dal başına en çok bir worktree'ye izin verir.
export function worktreeOf(anyRoot, branch) {
  const r = gitIn(anyRoot, ['worktree', 'list', '--porcelain']);
  if (r.status !== 0) return null;
  let cur = null;
  for (const line of r.stdout.split(/\r?\n/)) {
    if (line.startsWith('worktree ')) cur = line.slice('worktree '.length);
    else if (line === `branch refs/heads/${branch}` && cur) return real(cur);
  }
  return null;
}

// .agentwork/ projenin .gitignore'unda olmayabilir: ağaçlar ana ağacın `git status`'unda görünmesin.
function excludeWorktrees(info) {
  if (!info.common) return;
  const file = path.join(info.common, 'info', 'exclude');
  const text = existsSync(file) ? readFileSync(file, 'utf8') : '';
  if (text.split(/\r?\n/).includes(EXCLUDE_LINE)) return;
  mkdirSync(path.dirname(file), { recursive: true });
  appendFileSync(file, (text && !text.endsWith('\n') ? '\n' : '') + EXCLUDE_LINE + '\n');
}

// Yeni çalışma ağacı ve dal: base dalından `branch` açılır. Dönüş: { top, project } (project = ağaçtaki proje kökü).
export const worktreeTop = (info, name) => path.join(info.mainTop, WORKTREE_DIR, name);

export function addWorktree(info, { name, branch, base }) {
  const top = worktreeTop(info, name);
  if (existsSync(top)) throw new Error(`Çalışma ağacı klasörü zaten var: ${top}`);
  excludeWorktrees(info);
  mkdirSync(path.dirname(top), { recursive: true });
  const args = branch ? ['worktree', 'add', '-q', '--no-track', '-b', branch, top, base] : ['worktree', 'add', '-q', top, base];
  const r = gitIn(info.mainTop, args);
  if (r.status !== 0) throw new Error(`Çalışma ağacı açılamadı: ${(r.stderr || r.stdout).trim()}`);
  return { top: real(top), project: path.join(real(top), info.rel) };
}

export function removeWorktree(mainTop, top) {
  // Çağıran ağacın temiz olduğunu (izlenen değişiklik ve izlenmeyen dosya yok) önceden denetler;
  // --force yalnız git dışı bırakılmış (ignored) derleme çıktılarını da siler.
  return gitIn(mainTop, ['worktree', 'remove', '--force', top]).status === 0;
}

// `git status --porcelain` satırları (ignored hariç).
export const dirtyFiles = (top) => out(gitIn(top, ['status', '--porcelain'])).split(/\r?\n/).filter(Boolean);

export const isAncestor = (root, a, b) => gitIn(root, ['merge-base', '--is-ancestor', a, b]).status === 0;
const mergeInProgress = (top) => gitIn(top, ['rev-parse', '--verify', '--quiet', 'MERGE_HEAD']).status === 0;

// `from` dalını `top` ağacındaki dala birleştirir. Çakışmada birleştirmeyi geri alır ve çakışan dosyaları döner.
export function mergeInto(top, from, { noFf = false, message = '' } = {}) {
  const args = ['merge', '-q', noFf ? '--no-ff' : '--no-edit', ...(message ? ['-m', message] : []), from];
  const r = gitIn(top, args);
  if (r.status === 0) return { ok: true };
  const conflicts = out(gitIn(top, ['diff', '--name-only', '--diff-filter=U'])).split(/\r?\n/).filter(Boolean);
  if (mergeInProgress(top)) gitIn(top, ['merge', '--abort']);
  return { ok: false, conflicts, error: (r.stderr || r.stdout).trim() };
}

// Dal adı için güvenli parça: ajan adından küçük harf, rakam ve tire.
export function branchSlug(agent) {
  const s = String(agent).toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);
  return s || 'ajan';
}
