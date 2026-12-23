// arsiv.mjs — sürüme göre kayıt arşivi (ADR 0050).
//   node <bin>/kit.mjs arsiv <sürüm> [--dry-run]     sprint close sürüm çıkarırken kendisi çağırır
// Kapanmış talimatlar ve biten işler `.agents/arsiv/<sürüm>/` altına taşınır; açık olanlar yerinde kalır.
// Kimlik değişmez. Defteri okuyan kapılar arşivi de okur (talimat.mjs loadLedger, graph.mjs).
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { formatItem, loadQueue, saveQueue } from './queue.mjs';
import { ARCHIVE_DIR, loadLedger, parseLedger, renderEntries, saveLedger } from './talimat.mjs';

const read = (f) => (existsSync(f) ? readFileSync(f, 'utf8').replace(/\r\n/g, '\n') : '');

export function archiveRecords(root, version, { dryRun = false } = {}) {
  const tag = String(version).trim();
  if (!/^[A-Za-z0-9][\w.-]*$/.test(tag) || tag.includes('..')) return { error: `sürüm adı geçersiz: ${tag}` };
  const all = loadLedger(root);
  const closed = all.filter((e) => !e.arsiv && e.state !== 'açık');
  const q = loadQueue(root);
  const done = q.sections['Bitti'].items;
  const out = { talimat: closed.length, is: done.length, klasor: `${ARCHIVE_DIR}/${tag}` };
  if (dryRun || (!closed.length && !done.length)) return out;
  const dir = path.join(root, ARCHIVE_DIR, tag);
  mkdirSync(dir, { recursive: true });
  // Önce arşive yazılır, sonra canlı dosyadan çıkar: yarıda kesilirse kayıt iki yerde durur, kaybolmaz.
  if (closed.length) {
    const f = path.join(dir, 'talimatlar.md');
    const ids = new Set(closed.map((e) => e.id));
    writeFileSync(f, `# Talimat arşivi — ${tag}\n\n${renderEntries([...parseLedger(read(f)).filter((e) => !ids.has(e.id)), ...closed]).trimEnd()}\n`);
    // Yeniden açılıp kapanan kayıt eski sürümün arşivinden çıkar: her kimlik tek yerdedir.
    for (const d of readdirSync(path.join(root, ARCHIVE_DIR))) {
      const old = path.join(root, ARCHIVE_DIR, d, 'talimatlar.md');
      if (d === tag || !existsSync(old)) continue;
      const list = parseLedger(read(old));
      if (list.some((e) => ids.has(e.id))) writeFileSync(old, `# Talimat arşivi — ${d}\n\n${renderEntries(list.filter((e) => !ids.has(e.id))).trimEnd()}\n`);
    }
    saveLedger(root, all.filter((e) => !ids.has(e.id)));
  }
  if (done.length) {
    const f = path.join(dir, 'isler.md');
    const old = read(f).split('\n').filter((l) => /^- \[/.test(l));
    writeFileSync(f, `# İş arşivi — ${tag}\n\n## Bitti\n\n${[...new Set([...done.map(formatItem), ...old])].join('\n')}\n`);
    q.sections['Bitti'].items = [];
    saveQueue(root, q);
  }
  return out;
}

export function runArsivCli({ root, _ = [], dryRun = false, log = console.log, err = console.error } = {}) {
  if (!_[0]) { err('arsiv <sürüm> [--dry-run]'); return 2; }
  const r = archiveRecords(root, _[0], { dryRun });
  if (r.error) { err(`arsiv: ${r.error}`); return 2; }
  log(`arsiv: ${r.talimat} talimat, ${r.is} iş → ${r.klasor}${dryRun ? ' (DRY-RUN, yazılmadı)' : ''}`);
  return 0;
}
