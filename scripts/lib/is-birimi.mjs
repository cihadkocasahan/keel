// is-birimi.mjs — commit'in bağlandığı kayıt gerçekten var ve açık mı (ADR 0041).
// İkinci bir kayıt düzeni kurmaz: iş sırası (.agents/queue.md), sprint (.agents/sprints.json) ve talimat defteri okunur.
//   iş birimi : feat, fix, refactor, perf commit'i `Work: Q-NNN` ya da `Work: SPR-NNN` taşır; küçük iş `Trivial: <neden>`.
//   talimat   : commit kapalı ya da defterde olmayan kayda bağlanamaz.
// Kapalı sayılma ölçütü: kayıt hem çalışma ağacında hem son commit'te kapalı. Böylece kaydı kapatan commit durmaz.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseQueue, QUEUE_PATH } from './queue.mjs';
import { LEDGER_PATH, parseLedger } from './talimat.mjs';
import { binRel } from './util.mjs';
import { coordRoot } from './worktree.mjs';

const SPRINTS = '.agents/sprints.json';
const git = (root, ...a) => { const r = spawnSync('git', ['-C', root, ...a], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); return r.status === 0 ? r.stdout : null; };
const clean = (t) => t.replace(/^﻿/, '').replace(/\r\n/g, '\n');
const onDisk = (root, rel) => { const f = path.join(root, rel); return existsSync(f) ? clean(readFileSync(f, 'utf8')) : null; };
const atRef = (root, rel, ref) => { const t = git(root, 'show', `${ref}:./${rel}`); return t === null ? null : clean(t); };
// İzole oturumun kaydı ana ağaçta tutulmuş olabilir.
const roots = (root) => [...new Set([root, coordRoot(root)])];

// Metin → Map(kimlik → 'acik' | 'bekleyen' | 'kapali')
const READERS = {
  T: [LEDGER_PATH, (t) => parseLedger(t).map((e) => [e.id, e.state === 'açık' ? 'acik' : 'kapali'])],
  Q: [QUEUE_PATH, (t) => Object.entries(parseQueue(t).sections).flatMap(([sec, s]) => s.items.filter((it) => it.id).map((it) => [it.id, sec === 'Bitti' ? 'kapali' : sec === 'Değerlendirilecek' ? 'bekleyen' : 'acik']))],
  S: [SPRINTS, (t) => { try { return (JSON.parse(t).sprints ?? []).map((s) => [`SPR-${s.no}`, s.status === 'open' ? 'acik' : 'kapali']); } catch { return []; } }],
};
const states = (kind, text) => new Map(text === null ? [] : READERS[kind][1](text));

// 'acik' · 'bekleyen' (sıraya alınmamış) · 'kapali' · 'yok'
export function recordState(root, id, { base = 'HEAD' } = {}) {
  const kind = id[0];
  const [rel] = READERS[kind];
  const live = roots(root).map((r) => states(kind, onDisk(r, rel)).get(id)).filter(Boolean);
  if (live.includes('acik')) return 'acik';
  const before = roots(root).map((r) => states(kind, atRef(r, rel, base)).get(id)).filter(Boolean);
  if (live.includes('bekleyen')) return 'bekleyen';
  if (before.includes('kapali')) return 'kapali';
  // Önce açıktı ya da hiç commit'lenmemişti: bu commit kapatıyor.
  return before.length || live.length ? 'acik' : 'yok';
}

// `git commit --amend` son commit'i yeniden yazar: karşılaştırma onun öncesiyle yapılır.
export function baseFor(root, text) {
  const subject = String(text).split('\n').find((l) => l.trim() && !l.startsWith('#'))?.trim() ?? '';
  const last = git(root, 'log', '-1', '--format=%s')?.trim();
  return subject && subject === last && git(root, 'rev-parse', '--verify', '--quiet', 'HEAD^') !== null ? 'HEAD^' : 'HEAD';
}

export function talimatFindings(root, ids, o = {}) {
  const bin = `node ${binRel(root)}/kit.mjs`;
  return ids.flatMap((id) => {
    const s = recordState(root, id, o);
    if (s === 'acik') return [];
    return [s === 'kapali'
      ? `talimat: ${id} kapalı, yeni commit bağlanamaz — aynı iş sürüyorsa ${bin} talimat ac ${id} --note "<neden>", ayrı istekse ${bin} talimat add`
      : `talimat: ${id} defterde yok — ${bin} talimat add`];
  });
}

export const workIds = (text) => [...String(text ?? '').matchAll(/\b(?:Q-\d+|SPR-\d{3})\b/g)].map((m) => m[0]);

export function workFindings(root, ids, o = {}) {
  const bin = `node ${binRel(root)}/kit.mjs`;
  const how = `${bin} queue add "<iş>" ve queue start, ya da sprint open <NNN>; küçük iş için --trivial "<neden>"`;
  if (!ids.length) return [`iş birimi: kod işi sıradaki bir işe (Q-NNN) ya da açık sprint'e (SPR-NNN) bağlanır — ${how}`];
  return ids.flatMap((id) => {
    const s = recordState(root, id, o);
    if (s === 'acik') return [];
    if (s === 'bekleyen') return [`iş birimi: ${id} henüz sıraya alınmamış — ${bin} queue prio ${id} P1`];
    return [`iş birimi: ${id} ${s === 'kapali' ? 'kapanmış' : id.startsWith('SPR') ? 'açılmamış' : 'iş sırasında yok'} — ${how}`];
  });
}

// Aktif iş ve açık sprint: checkpoint `Work:` satırını bunlarla kendiliğinden yazar.
export function currentWork(root) {
  for (const r of roots(root)) {
    const q = onDisk(r, QUEUE_PATH);
    const active = q === null ? '' : parseQueue(q).sections['Aktif'].items[0]?.id ?? '';
    const sprint = [...states('S', onDisk(r, SPRINTS))].find(([, s]) => s === 'acik')?.[0] ?? '';
    const ids = [active, sprint].filter(Boolean);
    if (ids.length) return ids;
  }
  return [];
}
