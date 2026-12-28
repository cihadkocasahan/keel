// mode.mjs — proje modu (arketip): projenin türüne göre paket, rol, kapı, doküman, sürüm çıktısı ve keşif soruları.
// Her mod tek dosyadır: Keel’de `modes/<id>.json`, lite projede `.agents/modes/<id>.json`. Yeni tür = yeni dosya.
//   node scripts/keel.mjs mode [--root <proje>] [--set <id>|auto] [--json]
// Seçim künyede `mode` alanıdır; yoksa projeden algılanır (profile.mjs → projectKind). Modu project-workflow kapılara,
// keşif görüşmesi (discovery) soruya çevirir.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { projectProfile } from './profile.mjs';
import { readCardPacks } from './packs.mjs';
import { cardFileFor, ENGINE_ROOT } from './harness.mjs';

const MODE_DIRS = ['modes', '.agents/modes'];
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^﻿/, ''));

// Kökte bulunan mod tanımları (id → tanım). İlk bulunan klasör geçerlidir.
export function loadModes(root) {
  for (const d of MODE_DIRS) {
    const dir = path.join(root, d);
    if (!existsSync(dir)) continue;
    const out = {};
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.json')).sort()) {
      const m = readJson(path.join(dir, f));
      out[m.id] = m;
    }
    if (Object.keys(out).length) return out;
  }
  return {};
}

export function validateMode(m) {
  const errors = [];
  if (m.schema !== 1) errors.push('schema 1 olmalı');
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(String(m.id ?? ''))) errors.push(`id standart dışı: ${m.id}`);
  for (const k of ['label', 'match', 'packs', 'roles', 'gates', 'release', 'discovery']) if (m[k] === undefined) errors.push(`${k} yok`);
  if (Array.isArray(m.roles) && !m.roles.some((r) => r.review)) errors.push('bağımsız inceleyici rolü (review: true) yok');
  for (const q of m.discovery ?? []) {
    if (!q.id || !q.question) errors.push('keşif sorusunda id/question yok');
    if (!Array.isArray(q.options) || q.options.length < 2) errors.push(`keşif sorusu ${q.id}: en az 2 seçenek`);
    else if (q.recommended && !q.options.some((o) => o.value === q.recommended)) errors.push(`keşif sorusu ${q.id}: önerilen seçenek listede yok`);
  }
  return errors;
}

const readCard = (root) => { try { return readJson(cardFileFor(root)); } catch { return null; } };

// Projenin modu: künyedeki seçim, yoksa algılanan. { id, source: 'card'|'detected', detected, mode }
// Mod tanımı arama sırası: proje (modes/, .agents/modes/) → projenin kayıtlı motoru (keelRoot) →
// çalışmakta olan motor (ENGINE_ROOT). Thin/attached projelerde tanım yalnız motorda yaşar (ADR 0053).
export function resolveMode(root, { modes = null, keelRoot = null } = {}) {
  const found = [loadModes(root), keelRoot ? loadModes(keelRoot) : {}, loadModes(ENGINE_ROOT)].find((m) => Object.keys(m).length);
  const all = modes ?? found ?? {};
  const kind = projectProfile(root).projectKind;
  const detected = Object.values(all).find((m) => (m.match?.projectKind ?? []).includes(kind))?.id ?? (all.generic ? 'generic' : null);
  const chosen = String(readCard(root)?.mode ?? '').trim();
  const id = chosen && all[chosen] ? chosen : detected;
  return { id, source: chosen && all[chosen] ? 'card' : 'detected', detected, projectKind: kind, mode: id ? all[id] : null, unknownChoice: chosen && !all[chosen] ? chosen : null };
}

export function runModeCli({ root, set = '', asJson = false, keelRoot = null, log = console.log, err = console.error }) {
  const projectModes = loadModes(root);
  const modes = Object.keys(projectModes).length ? projectModes : (Object.keys(loadModes(keelRoot ?? ENGINE_ROOT)).length ? loadModes(keelRoot ?? ENGINE_ROOT) : loadModes(ENGINE_ROOT));
  if (!Object.keys(modes).length) { err('mode: mod tanımı bulunamadı (modes/ ya da .agents/modes/)'); return 2; }
  for (const m of Object.values(modes)) {
    const e = validateMode(m);
    if (e.length) { err(`mode: ${m.id} tanımı bozuk — ${e.join('; ')}`); return 2; }
  }
  if (set) {
    const cardFile = cardFileFor(root);
    if (!existsSync(cardFile)) { err(`mode: künye yok (${cardFile})`); return 2; }
    if (set !== 'auto' && !modes[set]) { err(`mode: bilinmeyen mod ${set} (var olanlar: ${Object.keys(modes).join(', ')})`); return 2; }
    const raw = readFileSync(cardFile, 'utf8');
    const card = JSON.parse(raw.replace(/^﻿/, ''));
    if (set === 'auto') delete card.mode; else card.mode = set;
    writeFileSync(cardFile, JSON.stringify(card, null, 2) + (raw.includes('\r\n') ? '\r\n' : '\n'));
  }
  const r = resolveMode(root, { modes });
  const m = r.mode;
  const selected = readCardPacks(root);
  const missingPacks = selected ? m.packs.filter((p) => !selected.includes(p)) : [];
  if (asJson) {
    process.stdout.write(JSON.stringify({ id: r.id, source: r.source, detected: r.detected, projectKind: r.projectKind, missingPacks, mode: m }, null, 2) + '\n');
    return 0;
  }
  log(`Mod: ${m.id} — ${m.label} (${r.source === 'card' ? 'künyede seçili' : 'algılandı'}; tür ${r.projectKind}${r.detected !== r.id ? `, algılanan ${r.detected}` : ''})`);
  if (r.unknownChoice) log(`  UYARI: künyedeki mod "${r.unknownChoice}" tanımlı değil; algılanan kullanıldı`);
  log(`  Paketler: ${m.packs.join(', ') || '-'}${missingPacks.length ? ` · künyede eksik: ${missingPacks.join(', ')} (keel.mjs packs --add ${missingPacks.join(',')})` : ''}`);
  log(`  Roller: ${m.roles.map((x) => `${x.id}${x.review ? ' (inceleyici)' : ''}`).join(', ')}`);
  for (const g of m.gates) log(`  Kapı [${g.stage}] ${g.id}: ${g.command}`);
  if (m.docs?.length) log(`  Dokümanlar: ${m.docs.join(', ')}`);
  log(`  Sürüm çıktısı: ${m.release.artifact}`);
  log(`  Keşif soruları: ${m.discovery.length} (keel.mjs discover)`);
  log(`  Diğer modlar: ${Object.keys(modes).filter((k) => k !== m.id).join(', ')} — değiştirmek: keel.mjs mode --set <id> | auto`);
  return 0;
}
