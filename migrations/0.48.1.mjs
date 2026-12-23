// 0.48.1 — önceki sürümlerde yükseltme, göçün künyeye yazdığı kapı ayarını eski kopyayla eziyordu; ayar yeniden yazılır.
// Kullanıcının `enforce: false` seçimi korunur.
import { enableSdlc } from '../scripts/lib/sdlc.mjs';

export const description = 'yükseltmede kaybolan kapı ayarı künyeye yeniden yazılır';

export function after({ target, dryRun }) {
  return enableSdlc(target, { dryRun }) ? ['agent.config.json → sdlc.enforce: true, sdlc.since (adım kapıları)'] : [];
}
