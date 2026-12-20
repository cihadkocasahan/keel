// sdlc.mjs — zorunlu SDLC kapıları (künyede `sdlc.enforce: true` iken; 0.43.0 göçü var olan projelerde açar).
// checkpoint her commit'ten önce çağırır; kapı kırmızıysa commit atılmaz.
//   dal     : develop-master ve gitflow'da günlük commit sürüm dalına (master) gitmez; sürüm kapanışı --milestone ile.
//   talimat : feat/fix/refactor/perf commit'i talimat defterine bağlanır (--talimat T-…); küçük iş --trivial "<neden>".
// Dokümantasyon, bakım ve test commit'leri (docs/chore/test/ci/style/build) talimatsız geçer.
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

// Kapı bulguları (boşsa geçer). o: { message, talimat: [], trivial, milestone }
export function sdlcFindings(root, o) {
  if (!sdlcSettings(root).enforce) return [];
  const out = [];
  const st = readStrategy(root);
  const strat = st.name ? STRATEGIES[st.name] : null;
  const branch = currentBranch(root);
  if (strat && strat.work !== strat.release && branch === strat.release && !o.milestone) {
    out.push(`dal: ${st.name} stratejisinde günlük iş ${strat.work} dalında yapılır, ${branch} yalnız sürüm kapanışında değişir — git switch ${strat.work} (sürüm kapanışıysa --milestone "<ad>")`);
  }
  const type = (String(o.message ?? '').match(/^([a-z]+)(\([^)]*\))?!?:/) ?? [])[1] ?? '';
  if (WORK_TYPES.includes(type) && !(o.talimat ?? []).length && !String(o.trivial ?? '').trim()) {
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
  if (card.kind === 'kit' || (value === true && card.sdlc && typeof card.sdlc.enforce === 'boolean')) return false;
  if (!dryRun) {
    card.sdlc = { ...(card.sdlc ?? {}), enforce: value };
    writeFileSync(file, JSON.stringify(card, null, 2) + (raw.includes('\r\n') ? '\r\n' : '\n'));
  }
  return true;
}
