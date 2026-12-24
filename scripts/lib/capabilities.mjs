// capabilities.mjs — .agents/capabilities.json: keşifle önerilen/üretilen yeteneklerin kaydı (Q-011, ADR 0033 SPR-003).
// Kayıt her girişte "ne, ne için, hangi kanıt, ne zaman" taşır; sonraki oturum/ajanlar buradan okur,
// repo değiştikçe kesif.mjs taraması yeniden değerlendirir. Dosya projeye aittir ve commit'lenir.
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { isoLocal, readText, today, writeAtomic } from './util.mjs';

export const CAP_PATH = '.agents/capabilities.json';
export const KINDS = ['skill', 'team', 'agent', 'arac'];
export const STATUSES = ['onerildi', 'uretimde', 'kullanildi', 'kaldirildi'];

export function loadCapabilities(root) {
  const p = path.join(root, CAP_PATH);
  if (!existsSync(p)) return { schema: 1, keelVersion: '', scannedAt: '', entries: [] };
  try {
    const j = JSON.parse(readText(p));
    return {
      schema: 1,
      keelVersion: String(j.keelVersion ?? ''),
      scannedAt: String(j.scannedAt ?? ''),
      ...(j.kurulum && typeof j.kurulum === 'object' ? { kurulum: j.kurulum } : {}),
      ...(j.ekAlanlar && typeof j.ekAlanlar === 'object' ? { ekAlanlar: j.ekAlanlar } : {}),
      ...(j.destek && typeof j.destek === 'object' ? { destek: j.destek } : {}),
      ...(j.araclar && typeof j.araclar === 'object' ? { araclar: j.araclar } : {}),
      entries: Array.isArray(j.entries) ? j.entries.filter((e) => e && typeof e === 'object') : [],
    };
  } catch { return { schema: 1, keelVersion: '', scannedAt: '', entries: [] }; }
}

export function saveCapabilities(root, cap) {
  const p = path.join(root, CAP_PATH);
  mkdirSync(path.dirname(p), { recursive: true });
  writeAtomic(p, `${JSON.stringify(cap, null, 2)}\n`);
  return p;
}

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'x';

// Aynı kind+name için açık kayıt varsa onu döndürür (duplicate: true); yoksa 'onerildi' ekler.
export function addCapability(root, { kind, name, why = '', evidence = '', source = 'kesif', status = 'onerildi' }, { keelVersion = '' } = {}) {
  if (!KINDS.includes(kind)) throw new Error(`capabilities: bilinmeyen kind '${kind}' (${KINDS.join(', ')})`);
  const cap = loadCapabilities(root);
  const dup = cap.entries.find((e) => e.kind === kind && e.name === name && e.status !== 'kaldirildi');
  if (dup) return { entry: dup, duplicate: true };
  const entry = {
    id: `cap-${kind}-${slug(name)}-${randomUUID().replace(/-/g, '').slice(0, 4)}`,
    kind, name, why, evidence, source, status,
    created: today(), lastUsed: '',
  };
  cap.entries.push(entry);
  if (keelVersion) cap.keelVersion = keelVersion;
  saveCapabilities(root, cap);
  return { entry, duplicate: false };
}

// Üretim/kullanım işaretleri: agent new → 'uretimde', open/ilan eden akış → 'kullanildi'.
export function setCapabilityStatus(root, idOrName, status, { kind } = {}) {
  if (!STATUSES.includes(status)) throw new Error(`capabilities: bilinmeyen status '${status}'`);
  const cap = loadCapabilities(root);
  const e = cap.entries.find((x) => (idOrName && (x.id === idOrName || x.name === idOrName)) && (!kind || x.kind === kind));
  if (!e) return null;
  e.status = status;
  if (status === 'kullanildi') e.lastUsed = today();
  saveCapabilities(root, cap);
  return e;
}

export function touchCapability(root, name, { kind } = {}) {
  const cap = loadCapabilities(root);
  const e = cap.entries.find((x) => x.name === name && (!kind || x.kind === kind) && x.status !== 'kaldirildi');
  if (!e) return null;
  e.lastUsed = today();
  if (e.status === 'onerildi') e.status = 'kullanildi';
  saveCapabilities(root, cap);
  return e;
}

export function markScanned(root, { keelVersion = '' } = {}) {
  const cap = loadCapabilities(root);
  cap.scannedAt = isoLocal();
  if (keelVersion) cap.keelVersion = keelVersion;
  saveCapabilities(root, cap);
  return cap;
}

export function pendingSuggestions(root) {
  return loadCapabilities(root).entries.filter((e) => e.status === 'onerildi');
}
