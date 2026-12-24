// card.mjs — kalıcı init kaydı: agent.config.json (eski _lib.ps1 → Write-Manifest).
// "Bu klasörü hangi fabrika, hangi sürümle, hangi şablonlarla üretti" sorusunun tek cevabı.
// Yeniden yazımda initializedAt korunur, geçmişe satır eklenir (son 20); profile, stack ve
// sourceKeel verilmezse önceki değer kalır.
import { existsSync, writeFileSync } from 'node:fs';
import { isoLocal, normalizeCard, readText } from './util.mjs';

export { normalizeCard } from './util.mjs';

export function writeManifest(file, { kind, name, slug, keelVersion, templates = [], answers = '', outputs = [], action = 'init', profile = '', stack = '', sourceKeel = '', parent, branchStrategy = '' }) {
  const prev = normalizeCard(existsSync(file) ? JSON.parse(readText(file)) : null);
  const now = isoLocal();
  const history = [...(Array.isArray(prev?.history) ? prev.history.filter(Boolean) : []), { at: now, action, keelVersion }].slice(-20);
  const card = {
    schema: 1, kind, name, slug, keelVersion,
    initializedAt: prev?.initializedAt ? String(prev.initializedAt) : now,
    updatedAt: now,
    answers: answers || (prev?.answers ? String(prev.answers) : ''),
    templates: [...templates], outputs: [...outputs], history,
  };
  for (const [k, v] of Object.entries({ profile, stack, sourceKeel, branchStrategy, sessionRemote: '' })) {
    if (v) card[k] = v;
    else if (prev && prev[k] !== undefined) card[k] = String(prev[k]);
  }
  // Köken yazılır ya da korunur; kimlik (kind, name) hiçbir zaman kökenden okunmaz.
  if (parent ?? prev?.parent) card.parent = parent ?? prev.parent;
  writeFileSync(file, JSON.stringify(card, null, 2));
  return card;
}
