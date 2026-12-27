// arsiv.mjs — sürüme göre kayıt arşivi (ADR 0050).
//   node <bin>/keel.mjs archive <sürüm> [--dry-run]     sprint close sürüm çıkarırken kendisi çağırır
// Kapanmış talimatlar ve biten işler `.agents/arsiv/<sürüm>/` altına taşınır; açık olanlar yerinde kalır.
// Kimlik değişmez. Defteri okuyan kapılar arşivi de okur (talimat.mjs loadLedger, graph.mjs).
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { appendDone, loadQueue, saveQueue } from './queue.mjs';
import { ARCHIVE_DIR, archivedEntries, loadLedger, parseLedger, renderEntries, sameRecord, saveLedger } from './instruction.mjs';
import { stateRootFor } from './harness.mjs';

const read = (f) => (existsSync(f) ? readFileSync(f, 'utf8').replace(/\r\n/g, '\n') : '');

export function archiveRecords(root, version, { dryRun = false } = {}) {
  const tag = String(version).trim();
  if (!/^[A-Za-z0-9][\w.-]*$/.test(tag) || tag.includes('..')) return { error: `sürüm adı geçersiz: ${tag}` };
  const all = loadLedger(root);
  // Kimliği çakışan kayıt taşınmaz: hangisinin kalacağına araç karar veremez, biri kaybolur.
  const live = all.filter((e) => !e.arsiv), old = archivedEntries(root);
  const clash = live.filter((e, i) => live.findIndex((x) => x.id === e.id) !== i || old.some((x) => x.id === e.id && !sameRecord(x, e))).map((e) => e.id);
  if (clash.length) return { error: `aynı kimlik iki ayrı kayıtta: ${[...new Set(clash)].join(', ')} — birinin numarasını değiştir (instruction check)` };
  const closed = all.filter((e) => !e.arsiv && e.state !== 'açık');
  const q = loadQueue(root);
  const done = q.sections['Bitti'].items;
  const out = { talimat: closed.length, is: done.length, klasor: `${ARCHIVE_DIR}/${tag}` };
  if (dryRun || (!closed.length && !done.length)) return out;
  const stateRoot = stateRootFor(root);
  const dir = path.join(stateRoot, ARCHIVE_DIR, tag);
  mkdirSync(dir, { recursive: true });
  // Önce arşive yazılır, sonra canlı dosyadan çıkar: yarıda kesilirse kayıt iki yerde durur, kaybolmaz.
  if (closed.length) {
    const f = path.join(dir, 'instructions.md');
    const ids = new Set(closed.map((e) => e.id));
    writeFileSync(f, `# Talimat arşivi — ${tag}\n\n${renderEntries([...parseLedger(read(f)).filter((e) => !ids.has(e.id)), ...closed]).trimEnd()}\n`);
    // Yeniden açılıp kapanan kayıt eski sürümün arşivinden çıkar: her kimlik tek yerdedir.
    for (const d of readdirSync(path.join(stateRoot, ARCHIVE_DIR))) {
      const old = existsSync(path.join(stateRoot, ARCHIVE_DIR, d, 'instructions.md')) ? path.join(stateRoot, ARCHIVE_DIR, d, 'instructions.md') : path.join(stateRoot, ARCHIVE_DIR, d, 'talimatlar.md');
      if (d === tag || !existsSync(old)) continue;
      const list = parseLedger(read(old));
      if (list.some((e) => ids.has(e.id))) writeFileSync(old, `# Talimat arşivi — ${d}\n\n${renderEntries(list.filter((e) => !ids.has(e.id))).trimEnd()}\n`);
    }
    saveLedger(root, all.filter((e) => !ids.has(e.id)));
  }
  if (done.length) {
    appendDone(root, tag, done);
    q.sections['Bitti'].items = [];
    saveQueue(root, q);
  }
  return out;
}

export function runArsivCli({ root, _ = [], dryRun = false, log = console.log, err = console.error } = {}) {
  if (!_[0]) { err('archive <sürüm> [--dry-run]'); return 2; }
  const r = archiveRecords(root, _[0], { dryRun });
  if (r.error) { err(`archive: ${r.error}`); return 2; }
  log(`archive: ${r.talimat} talimat, ${r.is} iş → ${r.klasor}${dryRun ? ' (DRY-RUN, yazılmadı)' : ''}`);
  return 0;
}
