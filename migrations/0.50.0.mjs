// 0.50.0 — ders döngüsü (ADR 0045): denetimin başlangıç anı künyeye yazılır; önceki düzeltme ve geri almalar için
// geriye dönük ders istenmez. Kullanıcının `enforce: false` seçimine dokunulmaz.
import { startLessons } from '../scripts/lib/sdlc.mjs';

export const description = 'ders denetiminin başlangıç anı künyeye yazılır';

export function after({ target, dryRun }) {
  return startLessons(target, { dryRun }) ? ['agent.config.json → sdlc.ders (ders denetimi bu andan başlar)'] : [];
}
