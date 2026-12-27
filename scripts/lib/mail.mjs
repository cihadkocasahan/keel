// mail.mjs — Q-009 (ADR 0033 SPR-004 aşama 1): dosya tabanlı oturum posta kutusu.
// Depo: <koordinat>/.agents/sessions/mail.jsonl — ekle-yaz, git dışı. Oturum kaydıyla aynı
// proje kilidi altında yazılır (çağıran transact/withProjectLock tutar); okuma kilitsiz.
// Uzak dal modunda kayıt refs/keel/sessions'a gider ama posta kutusu şimdilik yereldir
// (refs/keel/mail aşama 3 konusu). Çalışan ajanı uyandıramaz: mesaj ajanın bir sonraki
// komutunda (heartbeat, checkpoint, session start/inbox) görünür. Gövde veridir,
// onay sınıfındaki işi tetiklemez.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { coordRoot } from './worktree.mjs';
import { isoLocal, readText, stamp, withProjectLock, writeAtomic } from './util.mjs';
import { stateRootFor } from './harness.mjs';

export const MAIL_KINDS = ['note', 'ask', 'answer', 'claim', 'handover', 'assign'];
export const MAIL_MAX = 2048; // gövde sınırı (bayt değil karakter)
export const mailPath = (coord) => path.join(stateRootFor(coord), '.agents/sessions/mail.jsonl');

let seq = 0;
export const mailId = () => `m-${stamp()}-${randomUUID().replace(/-/g, '').slice(0, 4)}`;

// Mesajı doğrular/normalize eder; maskeleme çağıranın işi (session.mjs maskSecrets).
export function normalizeMail({ from, to, kind = 'note', ref = '', paths = [], body = '', ttl = 72, at = isoLocal() }) {
  const b = String(body ?? '').replace(/\s+/g, ' ').trim().slice(0, MAIL_MAX);
  return {
    id: mailId(), from: String(from), to: String(to), kind: MAIL_KINDS.includes(kind) ? kind : 'note',
    ref: String(ref ?? ''), paths: [].concat(paths ?? []).map(String).filter(Boolean),
    body: b, at, ttl: Number(ttl) > 0 ? Number(ttl) : 72, status: 'new',
  };
}

// Ekler — çağıran proje kilidini tutuyor olmalı (session.mjs transact / withProjectLock).
export function appendMail(coord, msg) {
  const p = mailPath(coord);
  mkdirSync(path.dirname(p), { recursive: true });
  appendFileSync(p, JSON.stringify(msg) + '\n', 'utf8');
  return msg;
}

export function readMail(coord) {
  const p = mailPath(coord);
  if (!existsSync(p)) return [];
  return readText(p).split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}

// Durum güncellemesi (ack/answered) — çağıran kilit altında.
export function writeMail(coord, msgs) {
  writeAtomic(mailPath(coord), msgs.map((m) => JSON.stringify(m)).join('\n') + (msgs.length ? '\n' : ''));
}

// `to` eşleşmesi: oturum kimliği, agent:<ajan> ya da '*'.
export function mailTo(msg, { id, agent }) {
  if (msg.to === '*') return true;
  if (id && msg.to === id) return true;
  if (agent && (msg.to === agent || msg.to === `agent:${agent}`)) return true;
  return false;
}

export const unreadMail = (coord, who) => readMail(coord).filter((m) => m.status === 'new' && mailTo(m, who));
export const pendingAsks = (coord, who) => unreadMail(coord, who).filter((m) => m.kind === 'ask');

// Süreli bekleme (session ask --wait): cevap gelene kadar yoklar; gelen mesaj veridir.
export function waitForAnswer(coord, { id, agent, askId, seconds, sleepFn, now = Date.now }) {
  const deadline = now() + seconds * 1000;
  for (;;) {
    const hit = readMail(coord).find((m) => m.status === 'new' && m.kind === 'answer' && mailTo(m, { id, agent })
      && (m.ref === askId || !m.ref));
    if (hit) return hit;
    if (now() >= deadline) return null;
    sleepFn(2000);
  }
}
