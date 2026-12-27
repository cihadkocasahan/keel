// is-birimi.mjs — commit'in bağlandığı kayıt gerçekten var ve açık mı (ADR 0041).
// İkinci bir kayıt düzeni kurmaz: iş sırası (.agents/queue.md), sprint (.agents/sprints.json) ve talimat defteri okunur.
//   iş birimi : feat, fix, refactor, perf commit'i `Work: Q-NNN` ya da `Work: SPR-NNN` taşır; küçük iş `Trivial: <neden>`.
//   talimat   : commit kapalı ya da defterde olmayan kayda bağlanamaz.
// Kapalı sayılma ölçütü: kayıt hem çalışma ağacında hem son commit'te kapalı ve arada yeniden açılmamış. Böylece kaydı kapatan commit durmaz.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseQueue, QUEUE_PATH } from './queue.mjs';
import { LEDGER_PATH, parseLedger } from './instruction.mjs';
import { binRel } from './util.mjs';
import { coordRoot } from './worktree.mjs';
import { isManagedMode, resolveWorkspace, stateRootFor } from './harness.mjs';

const SPRINTS = '.agents/sprints.json';
const git = (root, ...a) => { const r = spawnSync('git', ['-C', root, ...a], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); return r.status === 0 ? r.stdout : null; };
const clean = (t) => t.replace(/^﻿/, '').replace(/\r\n/g, '\n');
const onDisk = (root, rel) => { const f = path.join(root, rel); return existsSync(f) ? clean(readFileSync(f, 'utf8')) : null; };
const atRef = (root, rel, ref) => { const t = git(root, 'show', `${ref}:./${rel}`); return t === null ? null : clean(t); };
// İzole oturumun kaydı ana ağaçta, harness (thin/attached) projelerinin kaydı ~/.keel/workspaces/<id> altında tutulur.
const roots = (root) => [...new Set([stateRootFor(root), stateRootFor(coordRoot(root)), root, coordRoot(root)])];

// Metin → Map(kimlik → 'acik' | 'bekleyen' | 'kapali')
const READERS = {
  T: [LEDGER_PATH, (t) => parseLedger(t).map((e) => [e.id, e.state === 'açık' ? 'acik' : `kapali${(e.correction?.match(/yeniden açıldı/g) ?? []).length || ''}`])],
  Q: [QUEUE_PATH, (t) => Object.entries(parseQueue(t).sections).flatMap(([sec, s]) => s.items.filter((it) => it.id).map((it) => [it.id, sec === 'Bitti' ? 'kapali' : sec === 'Değerlendirilecek' ? 'bekleyen' : 'acik']))],
  S: [SPRINTS, (t) => { try { return (JSON.parse(t).sprints ?? []).map((s) => [`SPR-${s.no}`, s.status === 'open' ? 'acik' : 'kapali']); } catch { return []; } }],
};
const ARCHIVE = '.agents/archive', ARCHIVED = { T: 'instructions.md', Q: 'items.md' };
// Arşivdeki durum (ADR 0050): canlı dosyada yoksa bakılır. ref boşsa diskteki, doluysa o commit'teki arşiv.
function archivedState(root, id, ref = '') {
  const name = ARCHIVED[id[0]];
  if (!name) return undefined;
  const dirs = ref ? (git(root, 'ls-tree', '--name-only', ref, `${ARCHIVE}/`) ?? '').split('\n').filter(Boolean).map((x) => x.split('/').at(-1))
    : existsSync(path.join(root, ARCHIVE)) ? readdirSync(path.join(root, ARCHIVE)) : [];
  for (const d of dirs) { const rel = `${ARCHIVE}/${d}/${name}`; const s = states(id[0], ref ? atRef(root, rel, ref) : onDisk(root, rel)).get(id); if (s) return s; }
  return undefined;
}
const states = (kind, text) => new Map(text === null ? [] : READERS[kind][1](text));

// 'acik' · 'bekleyen' (sıraya alınmamış) · 'kapali' · 'yok'
export function recordState(root, id, { base = 'HEAD' } = {}) {
  const kind = id[0];
  const [rel] = READERS[kind];
  const live = roots(root).map((r) => states(kind, onDisk(r, rel)).get(id) ?? archivedState(r, id)).filter(Boolean);
  if (live.includes('acik')) return 'acik';
  const before = roots(root).map((r) => states(kind, atRef(r, rel, base)).get(id) ?? archivedState(r, id, base)).filter(Boolean);
  if (live.includes('bekleyen')) return 'bekleyen';
  // `kapaliN`: N kez yeniden açılıp kapanmış talimat; sayı değiştiyse bu commit yeniden açıp kapatıyor.
  const closed = before.filter((s) => s.startsWith('kapali'));
  if (closed.length && live.every((s) => closed.includes(s))) return 'kapali';
  // Önce açıktı, yeniden açıldı ya da hiç commit'lenmemişti: bu commit kapatıyor.
  return before.length || live.length ? 'acik' : 'yok';
}

// Kayıt bu değişiklikte kapanıyorsa dosyası da commit'te olmalı; yoksa kapanmış kayda sınırsız commit bağlanır.
export function closingRecordFindings(root, ids, { base = 'HEAD' } = {}) {
  if (isManagedMode(resolveWorkspace(root).mode)) return []; // harness kipinde kayıtlar repo dışında (stateRoot) tutulur
  if (coordRoot(root) !== root) return []; // izole oturumun kaydı ana ağaçta commit'lenir
  const staged = (git(root, '-c', 'core.quotePath=false', 'diff', '--cached', '--name-only', '--relative', base) ?? '').split('\n');
  return ids.flatMap((id) => {
    const [rel] = READERS[id[0]];
    const s = states(id[0], onDisk(root, rel)).get(id) ?? '';
    return s.startsWith('kapali') && recordState(root, id, { base }) === 'acik' && !staged.includes(rel)
      ? [`${id} kapatılmış ama ${rel} bu commit'te yok — dosyayı commit'e ekle ya da kaydı yeniden aç`] : [];
  });
}

// `git commit --amend` son commit'i yeniden yazar: karşılaştırma onun öncesiyle yapılır.
// Git hook'a yazar tarihini verir; amend'de bu, son commit'in yazar tarihidir.
export function baseFor(root, text) {
  const subject = String(text).split('\n').find((l) => l.trim() && !l.startsWith('#'))?.trim() ?? '';
  const sameSubject = () => !!subject && subject === git(root, 'log', '-1', '--format=%s')?.trim();
  const stamp = /^@?(\d+) /.exec(process.env.GIT_AUTHOR_DATE ?? '')?.[1];
  // Son commit yeni atıldıysa saniye eşitliği tesadüf olabilir: o zaman konu da aynı olmalı.
  const fresh = Date.now() / 1000 - Number(stamp) < 5; // yavaş hook payı
  if (stamp) return stamp === git(root, 'log', '-1', '--format=%at')?.trim() && (!fresh || sameSubject()) && git(root, 'rev-parse', '--verify', '--quiet', 'HEAD^') !== null ? 'HEAD^' : 'HEAD';
  return sameSubject() && git(root, 'rev-parse', '--verify', '--quiet', 'HEAD^') !== null ? 'HEAD^' : 'HEAD';
}

export function talimatFindings(root, ids, o = {}) {
  const bin = `node ${binRel(root)}/keel.mjs`;
  return ids.flatMap((id) => {
    const s = recordState(root, id, o);
    if (s === 'acik') return [];
    return [s === 'kapali'
      ? `talimat: ${id} kapalı, yeni commit bağlanamaz — aynı iş sürüyorsa ${bin} instruction reopen ${id} --note "<neden>", ayrı istekse ${bin} instruction add`
      : `talimat: ${id} defterde yok — ${bin} instruction add`];
  });
}

export const workIds = (text) => [...String(text ?? '').matchAll(/\b(?:Q-\d+|SPR-\d{3})\b/g)].map((m) => m[0]);

export function workFindings(root, ids, o = {}) {
  const bin = `node ${binRel(root)}/keel.mjs`;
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
