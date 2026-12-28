// board.mjs — Q-086: birleşik iş görünümü.
// `keel.mjs board` tek ekranda: aktif/sıradaki kuyruk işi, aktif oturumlar,
// iş akışı dosyası ve okunmamış posta sayısı. Yalnız okur; hiçbir şey yazmaz.
import { existsSync } from 'node:fs';
import path from 'node:path';
import { readText } from './util.mjs';
import { ensureIds, loadQueue } from './queue.mjs';
import { readSessions } from './session.mjs';
import { readMail } from './mail.mjs';
import { coordRoot } from './worktree.mjs';
import { stateFileFor, stateRootFor } from './harness.mjs';

const WORKFLOW = '.agents/project-workflow.json';

export function board(root, { log = console.log } = {}) {
  const out = [];
  out.push(`İş panosu — ${root}`);

  // Kuyruk
  try {
    const q = ensureIds(loadQueue(root));
    const active = q.sections['Aktif']?.items ?? [];
    const next = q.sections['Sırada']?.items ?? [];
    const evals = q.sections['Değerlendirilecek']?.items ?? [];
    if (active.length) for (const it of active) out.push(`Queue  : aktif ${it.id ?? ''} ${it.text}`.replace(/\s+/g, ' '));
    else out.push('Queue  : aktif iş yok');
    if (next.length) out.push(`Queue  : sırada ${next.length} iş — ilk: ${next[0].id ?? ''} ${next[0].text}`.replace(/\s+/g, ' '));
    if (evals.length) out.push(`Queue  : ${evals.length} iş değerlendirme bekliyor`);
  } catch (e) { out.push(`Queue  : okunamadı (${e.message})`); }

  // Oturumlar
  try {
    const sessions = readSessions(root);
    const active = sessions.filter((s) => s.status === 'active');
    const recent = sessions.filter((s) => s.status !== 'active').slice(-1)[0];
    if (active.length) {
      for (const s of active) out.push(`Oturum : ${s.id} · ${s.agent ?? '?'} · ${[].concat(s.scope ?? []).join(',')}`.replace(/\s+/g, ' '));
    } else out.push('Oturum : aktif oturum yok');
    if (recent) out.push(`Oturum : son ${recent.id} · ${recent.agent ?? '?'} · ${recent.status}`);
  } catch (e) { out.push(`Oturum : okunamadı (${e.message})`); }

  // İş akışı
  const wf = stateFileFor(root, WORKFLOW);
  if (existsSync(wf)) {
    try {
      const w = JSON.parse(readText(wf));
      out.push(`Akış   : ${WORKFLOW} — ekip ${w.team ?? '-'} · ${[].concat(w.roles ?? []).length} rol · ${[].concat(w.gates ?? []).length} kapı`);
    } catch { out.push(`Akış   : ${WORKFLOW} tanımlı (okunamadı)`); }
  } else out.push(`Akış   : ${WORKFLOW} yok — workflow-init`);

  // Posta
  try {
    const coord = coordRoot(root);
    const unread = readMail(coord).filter((m) => m.status === 'new');
    out.push(`Posta  : ${unread.length} okunmamış (mail.jsonl${unread.length ? ` — kinds: ${[...new Set(unread.map((m) => m.kind))].join(', ')}` : ''})`);
  } catch { out.push('Posta  : mailPath okunamadı'); }

  for (const l of out) log(l);
  return 0;
}

export function runBoardCli({ root, log = console.log } = {}) {
  return board(path.resolve(String(root ?? process.cwd())), { log });
}
