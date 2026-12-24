// 0.44.0 — bağ haritası (ADR 0029): iş sırası kimlikleri (Q-NNN), `refs` bağları, `keel.mjs graph`, R35 denetimi.
// - Lite `.agents/rules/audit.rules` tohum dosyasıdır; yükseltme yazmaz. R35 satırı burada eklenir, R33 bilinen
//   yollarına `.agents/graph.json` girer (skill metinleri haritaya yol olarak anabilir, dosya henüz yokken FAIL olmasın).
// - Kuyruk satırlarına kimlik bir sonraki `queue` komutunda kendiliğinden verilir; burada dokunulmaz.
// - `.agents/graph.json` oluşturulmaz: proje ancak `keel.mjs graph` çalıştırınca yazılır.
// - Tekrar çalıştırılabilir: satırlar zaten varsa hiçbir şey yapmaz.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { addMissingRules } from './0.35.0.mjs';

export const description = 'bağ haritası: lite audit.rules R35 (kopuk refs) alır, R33 bilinen yollarına .agents/graph.json eklenir';

export function after(ctx) {
  const { target, dryRun, keelRoot, lock } = ctx;
  if (lock?.profile && lock.profile !== 'lite') return [];
  const changed = [];
  if (addMissingRules(keelRoot, target, { dryRun }).length) changed.push('.agents/rules/audit.rules (R35 bağ haritası)');
  changed.push(...extendKnownPaths({ target, dryRun }));
  return changed;
}

const KNOWN = ['.agents/graph.json'];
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
  return ['.agents/rules/audit.rules (R33 bilinen yol: .agents/graph.json)'];
}
