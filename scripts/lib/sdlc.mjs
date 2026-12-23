// sdlc.mjs — zorunlu SDLC kapıları (künyede `sdlc.enforce: true` iken; 0.43.0 göçü var olan projelerde açar).
// checkpoint her commit'ten önce çağırır; kapı kırmızıysa commit atılmaz.
//   dal     : develop-master ve gitflow'da günlük commit sürüm dalına (master) gitmez; sürüm kapanışı --milestone ile.
//   talimat : her commit talimat defterine bağlanır (--talimat T-…); küçük iş --trivial "<neden>" (ADR 0037).
// Yalnız kitin kendi bakım commit'leri (chore(kit), kit hizalaması), birleştirme, geri alma ve ilk commit talimatsız geçer.
// Aynı kural .githooks/commit-msg'de de çalışır (adim commit-msg); düz git commit kapıyı atlayamaz.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { readStrategy, STRATEGIES } from './branch.mjs';

export const WORK_TYPES = ['feat', 'fix', 'refactor', 'perf'];

export function sdlcSettings(root) {
  try {
    const card = JSON.parse(readFileSync(path.join(root, 'agent.config.json'), 'utf8').replace(/^﻿/, ''));
    return { enforce: card?.sdlc?.enforce === true };
  } catch { return { enforce: false }; }
}

const currentBranch = (root) => {
  const r = spawnSync('git', ['-C', root, 'rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return r.status === 0 ? r.stdout.trim() : '';
};

const AUTOMATIC = /^(Merge |Revert |revert(\([^)]*\))?!?:|chore\(kit\)!?:|chore: align project with agent kit|chore\(release\)!?:)/;
const LINKED = /^(Talimat: T-\d{8}-\d{2,3}|Trivial: \S|Milestone: \S)/m;

function branchFinding(root) {
  const st = readStrategy(root);
  const strat = st.name ? STRATEGIES[st.name] : null;
  const branch = currentBranch(root);
  // Kimsenin seçmediği varsayılan strateji dayatılmaz; seçim eksiği kapanışta görünür (adim.mjs).
  if (!strat || !st.declared || strat.work === strat.release || branch !== strat.release) return '';
  return `dal: ${st.name} stratejisinde günlük iş ${strat.work} dalında yapılır, ${branch} yalnız sürüm kapanışında değişir — git switch ${strat.work} (sürüm kapanışıysa --milestone "<ad>")`;
}

// Hazır commit mesajının bulguları. hook: kapı açıksa dal da ölçülür; birleştirme ve ilk commit geçer.
export function commitMessageFindings(text, { root = '', hook = false } = {}) {
  const body = String(text).split(/\r?\n/).filter((l) => !l.startsWith('#')).join('\n').trim();
  if (AUTOMATIC.test(body)) return [];
  if (hook) {
    if (!sdlcSettings(root).enforce) return [];
    const ref = (name) => spawnSync('git', ['-C', root, 'rev-parse', '--verify', '--quiet', name]).status === 0;
    if (ref('MERGE_HEAD') || ref('CHERRY_PICK_HEAD') || ref('REVERT_HEAD') || !ref('HEAD')) return [];
  }
  const out = [];
  if (hook && !/^Milestone: \S/m.test(body)) { const b = branchFinding(root); if (b) out.push(b); }
  if (!LINKED.test(body)) out.push('talimat: commit talimat defterine bağlanmalı — kit.mjs talimat add, sonra gövdeye "Talimat: T-YYYYMMDD-NN" (checkpoint --talimat yazar); küçük iş için "Trivial: <neden>"');
  return out;
}

// Kapı bulguları (boşsa geçer). o: { message, talimat: [], trivial, milestone }
export function sdlcFindings(root, o) {
  if (!sdlcSettings(root).enforce) return [];
  const out = [];
  if (!o.milestone) { const b = branchFinding(root); if (b) out.push(b); }
  const message = String(o.message ?? '');
  if (!o.milestone && !(o.talimat ?? []).length && !String(o.trivial ?? '').trim() && !AUTOMATIC.test(message)) {
    const type = (message.match(/^([a-z]+)(\([^)]*\))?!?:/) ?? [])[1] ?? 'bu';
    out.push(`talimat: "${type}" commit'i talimat defterine bağlanır — önce kit.mjs talimat add, sonra --talimat T-…; küçük iş için --trivial "<neden>"`);
  }
  return out;
}

export const sdlcEnabledHint = (root) => existsSync(path.join(root, 'agent.config.json')) && sdlcSettings(root).enforce;

// Künyede sdlc alanı yoksa zorunlu kapıları açar (init ve 0.43.0 göçü). Kullanıcı `enforce: false` yazdıysa dokunmaz.
// value:false (init --no-sdlc) kapıları açıkça kapalı yazar; göç bu değeri korur.
export function enableSdlc(root, { dryRun = false, value = true } = {}) {
  const file = path.join(root, 'agent.config.json');
  if (!existsSync(file)) return false;
  const raw = readFileSync(file, 'utf8');
  let card;
  try { card = JSON.parse(raw.replace(/^﻿/, '')); } catch { return false; }
  // Kapı açık ama başlangıç anı yazılmamış (kit < 0.48): iz denetimi bu andan başlar.
  if (card.sdlc?.enforce === true && !card.sdlc.since && value === true) {
    if (!dryRun) { card.sdlc.since = new Date().toISOString(); writeFileSync(file, JSON.stringify(card, null, 2) + (raw.includes('\r\n') ? '\r\n' : '\n')); }
    return true;
  }
  if (card.kind === 'kit' || (value === true && card.sdlc && typeof card.sdlc.enforce === 'boolean')) return false;
  if (!dryRun) {
    card.sdlc = { ...(card.sdlc ?? {}), enforce: value, ...(value ? { since: new Date().toISOString() } : {}) };
    writeFileSync(file, JSON.stringify(card, null, 2) + (raw.includes('\r\n') ? '\r\n' : '\n'));
  }
  return true;
}
