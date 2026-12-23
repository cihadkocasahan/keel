// 0.48.0 — adım ve seçim denetimi (ADR 0037): kapısı yazılı olmayan projede zorunlu kapılar açılır (kullanıcının
// `enforce: false` seçimi korunur), iz denetiminin başlangıç anı yazılır, modun rol ve kapıları project-workflow.json'a işlenir.
import { existsSync } from 'node:fs';
import path from 'node:path';
import { extendR33 } from './0.39.0.mjs';
import { applyMode } from '../scripts/lib/adim.mjs';
import { enableSdlc } from '../scripts/lib/sdlc.mjs';

export const description = 'zorunlu adım kapıları açılır; modun rol ve kapıları project-workflow.json dosyasına işlenir';

export function after({ target, dryRun }) {
  const out = extendR33(target, { dryRun, paths: ['docs/sohbet/'] });
  if (enableSdlc(target, { dryRun })) out.push('agent.config.json → sdlc.enforce: true, sdlc.since (adım kapıları)');
  if (existsSync(path.join(target, '.agents/project-workflow.json'))) {
    const r = applyMode(target, { dryRun });
    if (r.changed) out.push('.agents/project-workflow.json → modun rol ve kapıları');
  }
  return out;
}
