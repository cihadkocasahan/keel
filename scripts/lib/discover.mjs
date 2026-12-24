// discover.mjs — keşif görüşmesi: projenin modundaki karar noktalarını seçenek, bedel ve öneriyle sunar;
// cevaplar `docs/decisions.md` karar günlüğüne "kim karar verdi" bilgisiyle yazılır.
//   node scripts/keel.mjs discover [--root <proje>] [--json]               açık karar noktaları (bir turda en çok 4)
//   node scripts/keel.mjs discover --answers <cevap.json>                   cevapları günlüğe yazar
// Cevap dosyası: { "decidedBy": "user" | "agent", "answers": { "<soru id>": "<seçenek değeri>" | { "value", "note" } } }
// "user": kullanıcı seçti (soru aracı ya da numaralı liste). "agent": ajan kendisi seçti; kapsam kararıysa
// kullanıcıya sonradan sunulmak üzere günlükte işaretli kalır. Algılanabilen bir şey burada sorulmaz.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { resolveMode } from './mode.mjs';
import { isoLocal } from './util.mjs';

export const DECISIONS = 'docs/decisions.md';
export const ROUND_LIMIT = 4;
const HEADER = '# Karar günlüğü\n\nKeşif görüşmesinin ve sonraki ürün kararlarının kaydı (`keel.mjs discover`). Her karar: soru, seçenekler, seçilen, kim seçti.\n';

// Günlükte kayıtlı karar kimlikleri → { value, decidedBy }.
export function readDecisions(root) {
  const file = path.join(root, DECISIONS);
  const out = {};
  if (!existsSync(file)) return out;
  const re = /<!-- decision:([a-z0-9-]+) value:([^\s]+) by:(user|agent) -->/g;
  for (const m of readFileSync(file, 'utf8').matchAll(re)) out[m[1]] = { value: m[2], decidedBy: m[3] };
  return out;
}

export function openQuestions(root, opts = {}) {
  const r = resolveMode(root, opts);
  const done = readDecisions(root);
  const qs = (r.mode?.discovery ?? []).filter((q) => !done[q.id] && (!q.when || Object.entries(q.when).every(([k, v]) => done[k]?.value === v)));
  return { mode: r.id, all: r.mode?.discovery?.length ?? 0, decided: Object.keys(done).length, open: qs, agentDecided: Object.entries(done).filter(([, d]) => d.decidedBy === 'agent').map(([id]) => id) };
}

export function recordDecisions(root, { decidedBy, answers }, opts = {}) {
  if (!['user', 'agent'].includes(decidedBy)) throw new Error('decidedBy "user" ya da "agent" olmalı');
  const r = resolveMode(root, opts);
  const byId = Object.fromEntries((r.mode?.discovery ?? []).map((q) => [q.id, q]));
  const done = readDecisions(root);
  const lines = [];
  const written = [];
  for (const [id, raw] of Object.entries(answers ?? {})) {
    const q = byId[id];
    if (!q) throw new Error(`bilinmeyen soru: ${id} (mod ${r.id})`);
    const value = typeof raw === 'object' ? String(raw.value) : String(raw);
    const note = typeof raw === 'object' && raw.note ? String(raw.note) : '';
    const opt = q.options.find((o) => o.value === value);
    if (!opt) throw new Error(`${id}: geçersiz seçenek ${value} (${q.options.map((o) => o.value).join(', ')})`);
    if (done[id]?.value === value && done[id]?.decidedBy === decidedBy) continue;
    lines.push('', `## ${q.question}`, '', `<!-- decision:${id} value:${value} by:${decidedBy} -->`,
      `- **Tarih:** ${isoLocal()}`, `- **Mod:** ${r.id}`, `- **Seçilen:** ${opt.label}${q.recommended === value ? ' (önerilen)' : ''}`,
      `- **Kim seçti:** ${decidedBy === 'user' ? 'kullanıcı' : 'ajan — kullanıcıya sunulacak'}`,
      '- **Seçenekler:**', ...q.options.map((o) => `  - ${o.label}: ${o.tradeoff ?? ''}`.trimEnd()));
    if (note) lines.push(`- **Gerekçe:** ${note}`);
    written.push(id);
  }
  if (written.length) {
    const file = path.join(root, DECISIONS);
    mkdirSync(path.dirname(file), { recursive: true });
    const prev = existsSync(file) ? readFileSync(file, 'utf8') : HEADER;
    writeFileSync(file, prev.replace(/\s*$/, '\n') + lines.join('\n') + '\n');
  }
  return written;
}

export function runDiscoverCli({ root, answers = '', asJson = false, keelRoot = null, log = console.log, err = console.error }) {
  try {
    if (answers) {
      const data = JSON.parse(readFileSync(path.resolve(answers), 'utf8').replace(/^﻿/, ''));
      const w = recordDecisions(root, data, { keelRoot });
      log(`discover: ${w.length} karar ${DECISIONS} dosyasına yazıldı${w.length ? ` (${w.join(', ')})` : ''}`);
    }
    const st = openQuestions(root, { keelRoot });
    if (asJson) { process.stdout.write(JSON.stringify({ ...st, round: st.open.slice(0, ROUND_LIMIT) }, null, 2) + '\n'); return 0; }
    log(`Keşif: mod ${st.mode} · ${st.all} karar noktası · ${st.decided} karar verildi · ${st.open.length} açık`);
    if (st.agentDecided.length) log(`  Ajanın kendi verdiği kararlar (kullanıcıya sun): ${st.agentDecided.join(', ')}`);
    st.open.slice(0, ROUND_LIMIT).forEach((q, i) => {
      log(`  ${i + 1}. ${q.question}  [${q.id}]`);
      q.options.forEach((o, j) => log(`     ${String.fromCharCode(97 + j)}) ${o.label}${o.value === q.recommended ? ' (önerilen)' : ''} — ${o.tradeoff ?? ''}`));
    });
    if (st.open.length > ROUND_LIMIT) log(`  … ${st.open.length - ROUND_LIMIT} soru sonraki turda`);
    if (!st.open.length) log('  Açık karar noktası yok; plan dilimlere bölünebilir.');
    else log('  Sor: Claude Code\'da yapılandırılmış soru aracıyla, diğer ajanlarda numaralı listeyle. Cevap: keel.mjs discover --answers <dosya>');
    return 0;
  } catch (e) { err(`discover: ${e.message}`); return 2; }
}
