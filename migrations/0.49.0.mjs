// 0.49.0 — iş birimi ve sürüm kapıları (ADR 0041): geçmiş denetiminin başlangıç anı künyeye yazılır; önceki commit ve
// etiketler için geriye dönük kayıt istenmez. Kullanıcının `enforce: false` seçimine dokunulmaz.
import { startWorkUnits } from '../scripts/lib/sdlc.mjs';

export const description = 'iş birimi ve sürüm denetiminin başlangıç anı künyeye yazılır';

export function after({ target, dryRun }) {
  return startWorkUnits(target, { dryRun }) ? ['agent.config.json → sdlc.isBirimi (iş birimi ve sürüm denetimi bu andan başlar)'] : [];
}
