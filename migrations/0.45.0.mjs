// 0.45.0 — kodlama bütünlüğü (ADR 0030): verify R36 UTF-8 olmayan, U+FFFD taşıyan, çift kodlanmış ve BOM'suz
// ASCII dışı .ps1 dosyalarını yakalar.
// - Lite `.agents/rules/audit.rules` tohum dosyasıdır; R36 satırı ve R33 bilinen yolu burada eklenir.
// - Projede bugün var olan bozulma yükseltmeden sonra commit'i durdurmasın diye bir kez temel çizgi yazılır
//   (`.agents/encoding-baseline.json`): aynı içerikle duran dosya sayılmaz, dosya değişince yeniden denetlenir.
//   Bozulma yoksa dosya yazılmaz. Temel çizgi zaten varsa dokunulmaz (proje borcu kendisi yönetir).
// - Tekrar çalıştırılabilir.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { addMissingRules } from './0.35.0.mjs';
import { BASELINE_PATH, blocking, scanEncoding, writeBaseline } from '../scripts/lib/encoding.mjs';

export const description = 'kodlama bütünlüğü: lite audit.rules R36 alır; var olan bozulma bir kez temel çizgiye (eski borç) yazılır';

export function after(ctx) {
  const { target, dryRun, keelRoot, lock } = ctx;
  const changed = [];
  if (!lock?.profile || lock.profile === 'lite') {
    if (addMissingRules(keelRoot, target, { dryRun }).length) changed.push('.agents/rules/audit.rules (R36 kodlama bütünlüğü)');
    changed.push(...extendKnownPaths({ target, dryRun }));
  }
  if (!existsSync(path.join(target, BASELINE_PATH))) {
    const open = blocking(scanEncoding(target).findings);
    if (open.length) {
      const files = new Set(open.map((f) => f.path)).size;
      if (!dryRun) writeBaseline(target);
      changed.push(`${BASELINE_PATH} (${files} dosyada eski kodlama borcu; R36 yalnız yeni bozulmayı durdurur — keel.mjs encoding)`);
    }
  }
  return changed;
}

const KNOWN = ['.agents/encoding-baseline.json'];
export function extendKnownPaths({ target, dryRun = false }) {
  const file = path.join(target, '.agents/rules/audit.rules');
  if (!existsSync(file)) return [];
  const text = readFileSync(file, 'utf8');
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  let hit = false;
  const lines = text.split(/\r?\n/).map((l) => {
    const c = l.split('\t');
    if (c[0] !== 'R33' || c[2] !== 'path-refs' || c.length < 5) return l;
    const have = c[4].split(',').map((x) => x.trim()).filter(Boolean);
    const add = KNOWN.filter((x) => !have.includes(x));
    if (!add.length) return l;
    hit = true;
    c[4] = [...have, ...add].join(',');
    return c.join('\t');
  });
  if (!hit) return [];
  if (!dryRun) writeFileSync(file, lines.join(eol));
  return ['.agents/rules/audit.rules (R33 bilinen yol: .agents/encoding-baseline.json)'];
}
