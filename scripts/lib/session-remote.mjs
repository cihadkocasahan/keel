// session-remote.mjs — ayrı klonlardaki oturumlar için uzak dal ve uzak oturum kaydı (ADR 0026).
//
// Proje künyesinde `sessionRemote: "<uzak ad>"` varsa (session remote on) oturum kaydı ayrıca uzakta,
// dal olmayan tek bir başvuruda tutulur: refs/keel/sessions → sessions.json taşıyan commit zinciri.
// Her değişiklik eski uca bağlı yeni bir commit olarak *fast-forward* push edilir; sunucu push'ı eski
// uç hâlâ aynıysa kabul eder (karşılaştır-değiştir). Reddedilirse kayıt yeniden okunur ve işlem
// tekrarlanır: ayrı kilit dosyası gerekmez, force-push hiç kullanılmaz.
//
// Keel uzakta yalnız iki şeye push eder: bu kayıt başvurusu ve oturumun kendi `feature/...` dalı
// (gönderme, birleşince silme). İş dalına ve master'a push etmez; birleşmiş iş dalını uzağa göndermek
// kullanıcının adımıdır.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { readText } from './util.mjs';
import { gitIn, repoInfo, WORKTREE_DIR } from './worktree.mjs';

export const REGISTRY_REF = 'refs/keel/sessions';
const TRACK_REF = 'refs/keel/sessions-remote';
const KEEP_CLOSED = 50;
const fail = (message, exitCode = 1) => Object.assign(new Error(message), { exitCode });
const out = (r) => (r.status === 0 ? r.stdout.trim() : '');
// Hook durdurduysa neden, son satırdaki genel git hatası değil [BLOCKED] satırlarıdır.
const why = (r) => { const l = (r.stderr || r.stdout || '').trim().split(/\r?\n/), b = l.filter((x) => x.includes('[BLOCKED]')); return (b.length ? b.slice(0, 3) : l.slice(-2)).join(' '); };

// Künyedeki uzak ad ('' = kapalı).
export function readRemoteSetting(root) {
  const file = path.join(root, 'agent.config.json');
  try { return existsSync(file) ? String(JSON.parse(readText(file))?.sessionRemote ?? '').trim() : ''; } catch { return ''; }
}

// Uzak dal modu açıksa { name, top, rel }; kapalıysa null. Açık ama uzak tanımsızsa hata.
export function remoteOf(root) {
  const name = readRemoteSetting(root);
  if (!name) return null;
  const info = repoInfo(root);
  if (!info) throw fail(`sessionRemote '${name}' açık ama proje bir git deposu değil.`);
  if (gitIn(info.mainTop, ['remote', 'get-url', name]).status !== 0) {
    throw fail(`sessionRemote '${name}' açık ama bu klonda böyle bir uzak yok (git remote add ${name} <adres> ya da session remote off).`);
  }
  return { name, top: info.mainTop, rel: info.rel };
}

// Keel uzakta yalnız oturum dalına push eder: feature/<ad>, iş dalı ya da master değil.
export function assertSessionBranch(branch, base = '') {
  const b = String(branch ?? '');
  if (!/^feature\/[a-z0-9][a-z0-9-]*$/.test(b) || b === base || ['master', 'main', 'develop'].includes(b)) {
    throw fail(`Uzakta yalnız oturum dalına (feature/...) push edilir; reddedildi: ${b || '(boş)'}`);
  }
}

// ── Kayıt ──
function lsRemote(remote, ref) {
  const r = gitIn(remote.top, ['ls-remote', '--exit-code', remote.name, ref]);
  if (r.status === 2) return null;
  if (r.status !== 0) throw fail(`Uzağa ulaşılamadı (${remote.name}): ${why(r)}`);
  return r.stdout.trim().split(/\s+/)[0] || null;
}

// Uzaktaki kaydın güncel ucu ve oturumları. Kayıt yoksa { sha: null, sessions: [] }.
export function fetchRegistry(remote) {
  const tip = lsRemote(remote, REGISTRY_REF);
  if (!tip) return { sha: null, sessions: [] };
  let sha = tip;
  if (gitIn(remote.top, ['cat-file', '-e', `${tip}^{commit}`]).status !== 0) {
    const f = gitIn(remote.top, ['fetch', '-q', '--no-tags', remote.name, `+${REGISTRY_REF}:${TRACK_REF}`]);
    if (f.status !== 0) throw fail(`Uzak oturum kaydı alınamadı (${remote.name}): ${why(f)}`);
    sha = out(gitIn(remote.top, ['rev-parse', '--verify', '--quiet', TRACK_REF])) || tip;
  }
  const show = gitIn(remote.top, ['show', `${sha}:sessions.json`]);
  let state = null;
  try { state = JSON.parse(show.stdout.replace(/^﻿/, '')); } catch { state = null; }
  if (show.status !== 0 || !state || state.schema !== 1 || !Array.isArray(state.sessions)) {
    throw fail(`Uzak oturum kaydı okunamadı (${remote.name} ${REGISTRY_REF}).`);
  }
  const sessions = state.sessions.filter(Boolean);
  for (const s of sessions) attachLocalTree(remote, s);
  return { sha, sessions };
}

// Çalışma ağacı yolu klona özeldir, uzağa yazılmaz; bu klonda varsa kayda eklenir.
function attachLocalTree(remote, s) {
  delete s.worktree;
  if (!s.isolated || !s.branch) return;
  const dir = path.join(remote.top, WORKTREE_DIR, s.branch.replace(/^feature\//, ''), remote.rel);
  if (existsSync(dir)) s.worktree = dir;
}

function trimClosed(sessions) {
  const done = sessions.filter((s) => s.status !== 'active').sort((a, b) => String(b.endedAt).localeCompare(String(a.endedAt)));
  const drop = new Set(done.slice(KEEP_CLOSED));
  return sessions.filter((s) => !drop.has(s));
}

function gitInput(cwd, args, input, env) {
  return spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, input, env: { ...process.env, ...env } });
}

function identityEnv(top) {
  const env = {};
  if (!out(gitIn(top, ['config', 'user.name']))) Object.assign(env, { GIT_AUTHOR_NAME: 'agent-keel', GIT_COMMITTER_NAME: 'agent-keel' });
  if (!out(gitIn(top, ['config', 'user.email']))) Object.assign(env, { GIT_AUTHOR_EMAIL: 'agent-keel@localhost', GIT_COMMITTER_EMAIL: 'agent-keel@localhost' });
  return env;
}

// Yeni kaydı eski uca bağlı commit olarak push eder. true: yazıldı; false: uç bu arada değişti (yeniden oku).
export function pushRegistry(remote, oldSha, sessions, message) {
  const clean = trimClosed(sessions).map((s) => { const c = { ...s }; delete c.worktree; return c; });
  const json = JSON.stringify({ schema: 1, sessions: clean }, null, 2) + '\n';
  const blob = out(gitInput(remote.top, ['hash-object', '-w', '--stdin'], json));
  const tree = blob && out(gitInput(remote.top, ['mktree'], `100644 blob ${blob}\tsessions.json\n`));
  const commit = tree && out(gitInput(remote.top, ['commit-tree', tree, ...(oldSha ? ['-p', oldSha] : []), '-m', `keel sessions: ${message}`], '', identityEnv(remote.top)));
  if (!commit) throw fail('Oturum kaydı commit\'i oluşturulamadı.');
  const r = gitIn(remote.top, ['push', '-q', '--no-verify', remote.name, `${commit}:${REGISTRY_REF}`]);
  if (r.status === 0) { gitIn(remote.top, ['update-ref', TRACK_REF, commit]); return true; }
  if (lsRemote(remote, REGISTRY_REF) !== oldSha) return false;
  throw fail(`Uzak oturum kaydı gönderilemedi (${remote.name} ${REGISTRY_REF}): ${why(r)}. Sunucu bu başvuruyu kabul etmiyorsa session remote off.`);
}

// ── Oturum dalı ──
export function pushBranch(remote, branch, base) {
  assertSessionBranch(branch, base);
  const r = gitIn(remote.top, ['push', '-q', '--set-upstream', remote.name, `refs/heads/${branch}:refs/heads/${branch}`]);
  return r.status === 0 ? { ok: true } : { ok: false, error: why(r) };
}

export function deleteRemoteBranch(remote, branch, base) {
  assertSessionBranch(branch, base);
  const r = gitIn(remote.top, ['push', '-q', remote.name, '--delete', `refs/heads/${branch}`]);
  return r.status === 0;
}

// Uzaktaki dalı refs/remotes/<uzak>/<dal> olarak getirir; dal uzakta yoksa null.
export function fetchBranch(remote, branch) {
  const ref = `refs/remotes/${remote.name}/${branch}`;
  if (!lsRemote(remote, `refs/heads/${branch}`)) return null;
  const f = gitIn(remote.top, ['fetch', '-q', '--no-tags', remote.name, `+refs/heads/${branch}:${ref}`]);
  if (f.status !== 0) throw fail(`Dal alınamadı (${remote.name}/${branch}): ${why(f)}`);
  return ref;
}

// İş dalının en güncel hâli: uzaktaki yerelden ilerideyse o, yoksa yerel. İkisi de yoksa ''.
export function freshestBase(remote, base) {
  const local = gitIn(remote.top, ['rev-parse', '--verify', '--quiet', `refs/heads/${base}`]).status === 0 ? `refs/heads/${base}` : '';
  let remoteRef = '';
  try { remoteRef = fetchBranch(remote, base) ?? ''; } catch { remoteRef = ''; }
  if (!remoteRef) return local;
  if (!local) return remoteRef;
  return gitIn(remote.top, ['merge-base', '--is-ancestor', local, remoteRef]).status === 0 ? remoteRef : local;
}

// Bu klonun kimliği (yerel git ayarı keel.cloneId; worktree'ler paylaşır). Kayıtta hangi oturumun
// bu klonda çalıştığını ayırır; makine adı ya da yol uzağa yazılmaz.
const cloneIds = new Map();
export function cloneId(root) {
  const info = repoInfo(root);
  if (!info) return '';
  if (cloneIds.has(info.common)) return cloneIds.get(info.common);
  let id = out(gitIn(info.mainTop, ['config', '--local', '--get', 'keel.cloneId']));
  if (!id) {
    id = Array.from({ length: 12 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    gitIn(info.mainTop, ['config', '--local', 'keel.cloneId', id]);
  }
  cloneIds.set(info.common, id);
  return id;
}
