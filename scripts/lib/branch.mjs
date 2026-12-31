// branch.mjs — projenin dal stratejisi (ADR 0017): künyede `branchStrategy`, kurulum, denetim, sürüm adımı.
//   develop-master (varsayılan; eski R8): develop = günlük iş, master = sürüm; kapanışta develop → master merge + tag
//   trunk                               : tek dal master; kısa ömürlü dal birleşir, sürüm master'da tag
//   gitflow                             : develop + master, feature/* release/* hotfix/*; kapanışta release/<sürüm> dalı,
//                                         master'a merge + tag, develop'a geri merge
// Hiçbir strateji `main` kullanmaz (keel standardı). Künyede alan yoksa varsayılan geçerlidir.
import { spawnSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { readText } from './util.mjs';
import { cardFor } from './harness.mjs';

export const DEFAULT_STRATEGY = 'develop-master';

export const STRATEGIES = {
  'develop-master': { branches: ['master', 'develop'], work: 'develop', release: 'master',
    rule: 'develop = günlük iş; master = sprint/milestone kapanınca develop merge + tag' },
  trunk: { branches: ['master'], work: 'master', release: 'master',
    rule: 'tek dal master; kısa ömürlü dal (feature/*) aynı gün birleşir; sürüm master üzerinde tag' },
  gitflow: { branches: ['master', 'develop'], work: 'develop', release: 'master', prefixes: ['feature/', 'release/', 'hotfix/'],
    rule: 'develop = entegrasyon, feature/* oradan; kapanışta release/<sürüm> → master merge + tag → develop geri merge; hotfix/* master\'dan' },
};

const ALIASES = { r8: 'develop-master', default: 'develop-master', 'master-develop': 'develop-master',
  'trunk-based': 'trunk', 'git-flow': 'gitflow' };

// Kullanıcı girdisini strateji adına çevirir; bilinmiyorsa null.
export function normalizeStrategy(value) {
  if (value === undefined || value === null || value === '' || value === true) return null;
  const v = String(value).trim().toLowerCase();
  const s = ALIASES[v] ?? v;
  return STRATEGIES[s] ? s : null;
}

export function strategyNames() { return Object.keys(STRATEGIES); }

// Künyedeki strateji: alan yoksa varsayılan; geçersizse { invalid } ile döner.
export function readStrategy(root) {
  const card = cardFor(root);
  const raw = card?.branchStrategy;
  if (raw === undefined || raw === null || raw === '') return { name: DEFAULT_STRATEGY, declared: false, card };
  const name = normalizeStrategy(raw);
  return name ? { name, declared: true, card } : { name: null, invalid: String(raw), declared: true, card };
}

// Cevap dosyasında BRANCH_STRATEGY / branchStrategy varsa okur (yeniden üretim tarifi).
export function strategyFromAnswers(file) {
  try {
    if (!file || !existsSync(file)) return null;
    const a = JSON.parse(readText(file));
    return normalizeStrategy(a.BRANCH_STRATEGY ?? a.branchStrategy);
  } catch { return null; }
}

export const git = (cwd, args) => spawnSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
// Git'te izlenmeyen dosyalar (alt dizin verilirse o kapsamda); repo değilse boş küme.
export function untrackedFiles(root, subdir = '') {
  const args = ['ls-files', '-o', '--exclude-standard', '--', ...(subdir ? [subdir] : [])];
  const r = git(root, args);
  if (r.status !== 0) return new Set();
  return new Set(r.stdout.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => path.resolve(root, ...l.split('/'))));
}
// Yerel ya da origin üzerindeki dallar (CI tam klonda yerel dal yalnız HEAD olabilir). Windows'ta her git süreci
// pahalıdır; bütün dallar tek çağrıda okunur (Q-125).
export function branchSet(root) {
  return new Set(git(root, ['for-each-ref', '--format=%(refname)', 'refs/heads', 'refs/remotes/origin']).stdout
    .split(/\r?\n/).map((r) => r.replace(/^refs\/(heads|remotes\/origin)\//, '')).filter(Boolean));
}

// İlk commit'ten sonra stratejinin dallarını kurar; aktif dal stratejinin iş dalı olur.
export function setupBranches(root, strategy, log = () => {}) {
  const s = STRATEGIES[strategy] ?? STRATEGIES[DEFAULT_STRATEGY];
  const have = branchSet(root);
  for (const b of s.branches) {
    if (!have.has(b)) git(root, ['branch', b]);
  }
  git(root, ['checkout', '-q', s.work]);
  log(`[git]    dallar hazir: ${s.branches.join(' + ')} (aktif: ${s.work}, strateji: ${strategy})`);
}

// Denetim: depo varsa dallar stratejiye uyuyor mu. Bulgu: { severity, message }.
// FAIL ve WARN verify'a gider (geçersiz değer; seçimle çelişen dal). INFO yalnız open/align raporunda görünür:
// eksik dal ya da `main` checkpoint'i (verify --strict) durdurmaz, kurulumu normalize/sprint kapanışı yapar.
export function checkBranches(root) {
  const out = [];
  const st = readStrategy(root);
  if (st.invalid !== undefined) {
    out.push({ severity: 'FAIL', message: `branchStrategy geçersiz: '${st.invalid}' (seçenekler: ${strategyNames().join(', ')})` });
    return out;
  }
  if (!existsSync(path.join(root, '.git'))) return out;
  // Depo mu ve ilk commit var mı: tek çağrı.
  const head = git(root, ['rev-parse', '--is-inside-work-tree', 'HEAD']);
  if (head.status !== 0 || !head.stdout.startsWith('true')) return out;
  const have = branchSet(root), has = (b) => have.has(b);
  const s = STRATEGIES[st.name];
  if (has('main')) out.push({ severity: 'INFO', message: `'main' dalı var; ${st.name} stratejisi master kullanır` });
  for (const b of s.branches) {
    if (!has(b)) out.push({ severity: 'INFO', message: `${st.name} stratejisi '${b}' dalını ister; dal yok` });
  }
  if (st.name === 'trunk' && has('develop')) out.push({ severity: 'WARN', message: "trunk stratejisinde 'develop' dalı var; iş master'da birleşir" });
  return out;
}

// Künyeye stratejiyi yazar (diğer alanlar korunur). Kurulumda: açık seçim > künyedeki > varsayılan.
export function writeStrategy(root, value) {
  const file = path.join(root, 'agent.config.json');
  if (!existsSync(file)) return null;
  const card = JSON.parse(readText(file));
  if (card.branchStrategy === value) return value;
  card.branchStrategy = value;
  writeFileSync(file, JSON.stringify(card, null, 2));
  return value;
}

// init için seçim: açık değer (geçersizse hata), cevap dosyası, künyede kayıtlı olan, varsayılan.
export function chooseStrategy({ explicit, answersFile, previous } = {}) {
  if (explicit !== undefined && explicit !== null && explicit !== '' && explicit !== true) {
    const s = normalizeStrategy(explicit);
    if (!s) throw Object.assign(new Error(`--branch-strategy şunlardan biri olmalı: ${strategyNames().join(', ')} (verilen: ${explicit})`), { exitCode: 2 });
    return s;
  }
  return strategyFromAnswers(answersFile) ?? (previous ? String(previous) : DEFAULT_STRATEGY);
}
