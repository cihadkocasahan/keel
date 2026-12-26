// 0.55.0 — Türkçe veri dosya ve klasör adlarını İngilizceye taşır:
//   .agents/talimatlar.md   → .agents/instructions.md
//   .agents/dersler.md      → .agents/lessons.md
//   .agents/ekosistem.json  → .agents/ecosystem.json
//   .agents/skill-tetik.json → .agents/skill-triggers.json
//   .agents/arsiv/          → .agents/archive/ (talimatlar.md → instructions.md, isler.md → items.md, surumsuz → unreleased)
//   docs/sohbet/            → docs/chats/
//   .agentwork/sohbet/      → .agentwork/chats/
// Ayrıca .agents/rules/audit.rules R33 bilinen yollarına docs/chats/ ekler.
// Hedef zaten varsa mevcut veriye dokunulmaz (idempotent).
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const description = 'Türkçe veri yolları İngilizceye taşınır (instructions, lessons, archive, ecosystem, skill-triggers, chats)';

function movePath(root, fromRel, toRel, dryRun, changed) {
  const src = path.join(root, fromRel);
  const dst = path.join(root, toRel);
  if (!existsSync(src) || existsSync(dst)) return;
  changed.push(`${fromRel} → ${toRel}`);
  if (dryRun) return;
  mkdirSync(path.dirname(dst), { recursive: true });
  try {
    renameSync(src, dst);
  } catch {
    cpSync(src, dst, { recursive: true });
    rmSync(src, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
  }
}

export function before({ target, dryRun }) {
  const changed = [];
  const pairs = [
    ['.agents/talimatlar.md', '.agents/instructions.md'],
    ['.agents/dersler.md', '.agents/lessons.md'],
    ['.agents/ekosistem.json', '.agents/ecosystem.json'],
    ['.agents/skill-tetik.json', '.agents/skill-triggers.json'],
    ['.agents/arsiv', '.agents/archive'],
    ['docs/sohbet', 'docs/chats'],
    ['.agentwork/sohbet', '.agentwork/chats'],
  ];
  for (const [fromRel, toRel] of pairs) movePath(target, fromRel, toRel, dryRun, changed);

  const archiveBase = existsSync(path.join(target, '.agents/archive'))
    ? '.agents/archive'
    : (dryRun && existsSync(path.join(target, '.agents/arsiv')) ? '.agents/arsiv' : null);
  if (archiveBase) {
    const absArchive = path.join(target, archiveBase);
    for (const entry of readdirSync(absArchive, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const sub = `${archiveBase}/${entry.name}`;
      movePath(target, `${sub}/talimatlar.md`, `${sub}/instructions.md`, dryRun, changed);
      movePath(target, `${sub}/isler.md`, `${sub}/items.md`, dryRun, changed);
    }
    movePath(target, `${archiveBase}/surumsuz`, `${archiveBase}/unreleased`, dryRun, changed);
  }
  return changed;
}

export function after({ target, dryRun }) {
  const changed = [];
  const rulesFile = path.join(target, '.agents/rules/audit.rules');
  if (existsSync(rulesFile)) {
    const text = readFileSync(rulesFile, 'utf8');
    const eol = text.includes('\r\n') ? '\r\n' : '\n';
    let hit = false;
    const lines = text.split(/\r?\n/).map((l) => {
      const c = l.split('\t');
      if (c[0] !== 'R33' || c[2] !== 'path-refs' || c.length < 5) return l;
      const have = c[4].split(',').map((x) => x.trim()).filter(Boolean);
      if (have.includes('docs/chats/')) return l;
      hit = true;
      c[4] = [...have, 'docs/chats/'].join(',');
      return c.join('\t');
    });
    if (hit) {
      if (!dryRun) writeFileSync(rulesFile, lines.join(eol));
      changed.push('.agents/rules/audit.rules (R33 bilinen yollar: docs/chats/)');
    }
  }
  return changed;
}
