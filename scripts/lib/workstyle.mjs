// workstyle.mjs — kalıcı çalışma tarzı tercihi (ADR 0056): auto (varsayılan; ajan karar verir) | tek-ajan | orkestrator.
// Künyede `calisma = { mod, by, at }`; alan yoksa ya da 'auto' ise ajan her işte §1b ölçütlerine göre karar verir.
//   keel workstyle [--set <deger>|auto] [--json]
// Bu bir protokol/tercih katmanıdır: `Mod:` iş kararı (modplan) bundan bağımsız kalır.
import { readFileSync, writeFileSync } from 'node:fs';
import { cardFileFor } from './harness.mjs';
import { detectAgent, isoLocal } from './util.mjs';

export const CALISMA_MODS = ['tek-ajan', 'orkestrator'];
export const workstyleLabel = { auto: 'otomatik', 'tek-ajan': 'tek ajan', orkestrator: 'orkestratör' };

const readCard = (root) => {
  try { return JSON.parse(readFileSync(cardFileFor(root), 'utf8').replace(/^﻿/, '')); } catch { return null; }
};

// Kartın çalışma tarzı: { mod, by?, at? } — tanımsız/yabancı değer 'auto'ya düşer (ajan karar verir).
export function workstyleOf(card) {
  const mod = String(card?.calisma?.mod ?? '').trim();
  return CALISMA_MODS.includes(mod) ? { mod, by: card.calisma.by ?? '', at: card.calisma.at ?? '' } : { mod: 'auto', by: '', at: '' };
}

export function runWorkstyleCli({ root, set = '', asJson = false, by = '', log = console.log, err = console.error } = {}) {
  const file = cardFileFor(root);
  const card = readCard(root);
  if (!card) { err(`workstyle: künye yok (${file})`); return 2; }
  // by: açık verilmediyse ortamdan tahmin et — ajan çalıştırırsa 'user' yazılmasın.
  by = ['user', 'agent'].includes(by) ? by : (detectAgent(process.env) ? 'agent' : 'user');

  if (set && set !== 'auto') {
    if (!CALISMA_MODS.includes(set)) { err(`workstyle: bilinmeyen tarz ${set} (var olanlar: ${CALISMA_MODS.join(', ')}, auto)`); return 2; }
    const raw = readFileSync(file, 'utf8');
    card.calisma = { mod: set, by, at: isoLocal().slice(0, 10) };
    writeFileSync(file, JSON.stringify(card, null, 2) + (raw.includes('\r\n') ? '\r\n' : '\n'));
  } else if (set === 'auto') {
    const raw = readFileSync(file, 'utf8');
    delete card.calisma;
    writeFileSync(file, JSON.stringify(card, null, 2) + (raw.includes('\r\n') ? '\r\n' : '\n'));
  }

  const w = workstyleOf(readCard(root));
  if (asJson) { process.stdout.write(JSON.stringify({ calisma: w, modes: CALISMA_MODS }, null, 2) + '\n'); return 0; }
  const src = card.calisma?.mod ? ` (${card.calisma.by ?? '?'}${card.calisma.at ? `, ${card.calisma.at}` : ''})` : '';
  log(`Çalışma tarzı: ${workstyleLabel[w.mod]}${src}`);
  if (w.mod === 'orkestrator') log('  Orkestratör protokolü: .agents/workflows/orchestration.md §1b — bağımsız işler alt ajana, plan/doğrulama/sentez burada; ara sözler triage (queue). Değiştir: keel workstyle --set tek-ajan|auto');
  else if (w.mod === 'auto') log('  Otomatik: ajan her işte orkestratör ölçütlerini (orchestration.md §1b) değerlendirip kendisi karar verir; sabitlemek için --set tek-ajan|orkestrator');
  else log(`  Diğer tarz: ${CALISMA_MODS.filter((m) => m !== w.mod).join(', ')} — değiştirmek: keel workstyle --set <değer> | auto`);
  return 0;
}
