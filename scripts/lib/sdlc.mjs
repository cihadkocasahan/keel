// sdlc.mjs — zorunlu SDLC kapıları (künyede `sdlc.enforce: true` iken; 0.43.0 göçü var olan projelerde açar).
// checkpoint her commit'ten önce çağırır; kapı kırmızıysa commit atılmaz.
//   dal     : develop-master ve gitflow'da günlük commit sürüm dalına (master) gitmez; sürüm kapanışı --milestone ile.
//   talimat : her commit talimat defterindeki açık bir kayda bağlanır (--instruction T-…); küçük iş --trivial "<neden>" (ADR 0037, 0041).
//   iş      : feat, fix, refactor, perf sıradaki bir işe ya da açık sprint'e bağlanır (`Work: Q-…|SPR-…`, ADR 0041).
// Yalnız Keel’in kendi bakım commit'leri (chore(keel), keel hizalaması), birleştirme, geri alma ve ilk commit talimatsız geçer.
// Aynı kural .githooks/commit-msg'de de çalışır (step commit-msg); düz git commit kapıyı atlayamaz.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { readStrategy, STRATEGIES } from './branch.mjs';
import { existingRefs } from './util.mjs';
import { baseFor, closingRecordFindings, talimatFindings, workFindings, workIds } from './work-unit.mjs';
import { cardFileFor, cardFor } from './harness.mjs';

export const WORK_TYPES = ['feat', 'fix', 'refactor', 'perf'];

export function sdlcSettings(root) {
  try {
    const card = cardFor(root);
    return { enforce: card?.sdlc?.enforce === true };
  } catch { return { enforce: false }; }
}

const currentBranch = (root) => {
  const r = spawnSync('git', ['-C', root, 'rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return r.status === 0 ? r.stdout.trim() : '';
};

const AUTOMATIC = /^(Merge |Revert |revert(\([^)]*\))?!?:|chore\(keel\)!?:|chore: align project with agent keel|chore\(release\)!?:)/;
export const commitType = (text) => (/^([a-z]+)(\([^)]*\))?!?:/.exec(String(text)) ?? [])[1] ?? '';
const LINKED = /^(Talimat: T-\d{8}-\d{2,3}|Trivial: \S|Milestone: \S)/m;
// Ajan imzası/trailer'ı commit'e girmez (ADR 0034). .githooks/commit-msg payload'ındaki grep ile aynı kural.
// Kapsam: Co-Authored-By / Signed-off-by / "Generated with|by" satırlarında bilinen ajan adı ya da bot e-postası
// (Claude, Devin, Copilot, Cursor, Codex, Gemini, Antigravity, Kiro, Trae, Qoder, CodeBuddy, OpenHands, Aider,
// Cline/Roo, Continue, Amp/Sourcegraph, Junie, Tabnine, Pieces, Jules, OpenCode, Goose, Qodo, Factory/Droid…).
// İnsan DCO "Signed-off-by: <kişi>" satırları ajan adı taşımadığından geçer.
const AGENT_SIG = /^[^\w\n]*(co-authored-by|signed-off-by|generated[-\s]+(?:with|by))\b[^\n]*\b(devin|claude|anthropic|copilot|codex|openai|chatgpt|gpt|cursor|codeium|windsurf|gemini|antigravity|kiro|trae|qoder|codebuddy|autoclaw|cline|roo|aider|openhands|continue|amp|sourcegraph|junie|jetbrains|tabnine|pieces|bito|jules|opencode|goose|plandex|sweep|mentat|coderabbit|graphite|ellipsis|aichat|kode|cosine|genie|qodo|factory|droid|noreply@anthropic\.com|cursoragent@cursor\.com|devin-ai-integration|copilot@github\.com|noreply@openai\.com)\b/im;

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
  const out = [];
  if (AGENT_SIG.test(body)) out.push('imza: ajan imzası/trailer\'ı kullanılmaz (ADR 0034) — "Generated with …", "Co-Authored-By: <ajan>", "Signed-off-by: <ajan>" satırlarını kaldır');
  if (/^(Merge |Revert )/.test(body)) return out;
  if (hook) {
    if (!sdlcSettings(root).enforce) return out;
    const refs = existingRefs(root, ['HEAD', 'MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'REBASE_HEAD']);
    if (refs.size !== 1 || !refs.has('HEAD')) return []; // ilk commit ya da süren birleştirme
    const base = baseFor(root, body);
    const line = (key) => [...body.matchAll(new RegExp(`^${key}: (.+)$`, 'gm'))].map((m) => m[1]).join(' ');
    const linked = line('Talimat').match(/T-\d{8}-\d{2,3}/g) ?? [];
    out.push(...talimatFindings(root, linked, { base }), ...closingRecordFindings(root, linked, { base }));
    if (WORK_TYPES.includes(commitType(body)) && !/^(Trivial|Milestone): \S/m.test(body)) out.push(...workFindings(root, workIds(line('Work')), { base }).map((x) => `${x} (gövdeye "Work: <kimlik>" ya da "Trivial: <neden>"; checkpoint kendisi yazar)`));
  }
  if (AUTOMATIC.test(body)) return out;
  if (hook && !/^Milestone: \S/m.test(body)) { const b = branchFinding(root); if (b) out.push(b); }
  if (!LINKED.test(body)) out.push('talimat: commit talimat defterine bağlanmalı — keel.mjs instruction add, sonra gövdeye "Talimat: T-YYYYMMDD-NN" (checkpoint --instruction yazar); küçük iş için "Trivial: <neden>"');
  return out;
}

// Kapı bulguları (boşsa geçer). o: { message, talimat: [], work: [], trivial, milestone }
export function sdlcFindings(root, o) {
  if (!sdlcSettings(root).enforce) return [];
  const out = [];
  if (!o.milestone) { const b = branchFinding(root); if (b) out.push(b); }
  const message = String(o.message ?? '');
  if (!o.milestone && !(o.talimat ?? []).length && !String(o.trivial ?? '').trim() && !AUTOMATIC.test(message)) {
    const type = commitType(message) || 'bu';
    out.push(`talimat: "${type}" commit'i talimat defterine bağlanır — önce keel.mjs instruction add, sonra --instruction T-…; küçük iş için --trivial "<neden>"`);
  }
  out.push(...talimatFindings(root, o.talimat ?? []));
  if (!o.milestone && !String(o.trivial ?? '').trim() && WORK_TYPES.includes(commitType(message))) out.push(...workFindings(root, o.work ?? []));
  return out;
}

// Denetimin başlangıç anı. Git tarihi saniyeye yuvarlıdır: son commit bu saniyedeyse sonraki saniye yazılır.
// Böylece beforeSince eski commit'i sormaz. Aynı saniyede hem önce hem sonra commit varsa sonraki ayırt edilemez, sorulmaz.
function startMoment(root) {
  const now = Date.now(), r = spawnSync('git', ['-C', root, 'log', '-1', '--format=%at %ct'], { encoding: 'utf8' });
  const same = r.status === 0 && r.stdout.trim().split(' ').some((x) => Number(x) === Math.floor(now / 1000));
  return new Date(same ? (Math.floor(now / 1000) + 1) * 1000 : now).toISOString();
}
// Kart dosyası kip bağlıdır (thin → keel.json, attached → stateRoot/agent.config.json); bkz. harness.mjs cardFileFor.
const cardFile = cardFileFor;

// Künyede sdlc alanı yoksa zorunlu kapıları açar (init ve 0.43.0 göçü). Kullanıcı `enforce: false` yazdıysa dokunmaz.
// value:false (init --no-sdlc) kapıları açıkça kapalı yazar; göç bu değeri korur.
export function enableSdlc(root, { dryRun = false, value = true } = {}) {
  const file = cardFile(root);
  if (!existsSync(file)) return false;
  const raw = readFileSync(file, 'utf8');
  let card;
  try { card = JSON.parse(raw.replace(/^﻿/, '')); } catch { return false; }
  // Kapı açık ama başlangıç anı yazılmamış (keel < 0.48): iz denetimi bu andan başlar.
  if (card.sdlc?.enforce === true && !card.sdlc.since && value === true) {
    if (!dryRun) { card.sdlc.since = startMoment(root); card.sdlc.isBirimi = card.sdlc.since; card.sdlc.ders ??= card.sdlc.since; writeFileSync(file, JSON.stringify(card, null, 2) + (raw.includes('\r\n') ? '\r\n' : '\n')); }
    return true;
  }
  if (card.kind === 'keel' || (value === true && card.sdlc && typeof card.sdlc.enforce === 'boolean')) return false;
  if (!dryRun) {
    const now = startMoment(root);
    card.sdlc = { ...(card.sdlc ?? {}), enforce: value, ...(value ? { since: now, isBirimi: now, ders: now } : {}) };
    writeFileSync(file, JSON.stringify(card, null, 2) + (raw.includes('\r\n') ? '\r\n' : '\n'));
  }
  return true;
}

// İş birimi ve sürüm denetiminin geçmişe bakmaya başladığı an (0.49.0 göçü): önceki commit ve etiketler sorulmaz.
export const startWorkUnits = (root, o) => startGate(root, 'isBirimi', o);
export const startLessons = (root, o) => startGate(root, 'ders', o);
function startGate(root, key, { dryRun = false } = {}) {
  const file = cardFile(root);
  if (!existsSync(file)) return false;
  const raw = readFileSync(file, 'utf8');
  let card;
  try { card = JSON.parse(raw.replace(/^﻿/, '')); } catch { return false; }
  if (card.sdlc?.enforce !== true || card.sdlc[key]) return false;
  if (!dryRun) { card.sdlc[key] = startMoment(root); writeFileSync(file, JSON.stringify(card, null, 2) + (raw.includes('\r\n') ? '\r\n' : '\n')); }
  return true;
}
