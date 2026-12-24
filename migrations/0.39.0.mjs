// 0.39.0 — iş sırası ve araç disiplini (ADR 0023).
// - Eski kuyruk: .agents/user-profile.md → "Bekleyen Kuyruk" bölümündeki gerçek işler .agents/queue.md dosyasına
//   taşınır, bölüm işaret satırına çevrilir (kayıpsız). Şablondaki "Daldan dala atlama yok" satırı değişmemişse yenisi yazılır.
// - Lite .agents/rules/audit.rules (seed) R33 satırı yeni çalışma yollarını (.agents/queue.md, .agents/toolbox.json)
//   bilinen yollara alır; yoksa skill metni bu dosyaları andığı için temiz projede yol hatası düşerdi.
// Tekrar çalıştırılabilir: taşınacak iş, değişecek satır yoksa hiçbir şey yazmaz.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { importLegacy } from '../scripts/lib/queue.mjs';

export const description = 'eski Bekleyen Kuyruk .agents/queue.md dosyasına taşınır; lite R33 yeni çalışma yollarını tanır';

const OLD_RED_LINE = '- Daldan dala atlama yok: farklı konuda yeni istek gelirse elindeki işi bitirmeden geçme; `Bekleyen Kuyruk` altına öncelik sırasıyla not et, elindekini bitirip sonra geç.';
export const NEW_RED_LINE = '- Daldan dala atlama yok: farklı konuda yeni istek gelirse elindeki işi bitirmeden geçme; `keel.mjs queue add` ile sıraya al (ADR 0023), elindekini bitirip sırayı yeniden düzenle, sonra geç.\n- Aynı ihtiyaç için tekrar tekrar betik yazma: önce MCP, keel komutu ve kayıtlı araç (`keel.mjs toolbox`); ikinci kez gelen iş kalıcı araca çevrilir.';
const RUNTIME = ['.agents/queue.md', '.agents/toolbox.json'];

export function after({ target, dryRun, lock }) {
  const changed = [];
  const profile = path.join(target, '.agents/user-profile.md');
  if (existsSync(profile)) {
    const text = readFileSync(profile, 'utf8');
    if (text.includes(OLD_RED_LINE)) {
      if (!dryRun) writeFileSync(profile, text.replace(OLD_RED_LINE, NEW_RED_LINE.replace(/\n/g, text.includes('\r\n') ? '\r\n' : '\n')));
      changed.push('.agents/user-profile.md');
    }
  }
  for (const f of importLegacy(target, { dryRun }).files) if (!changed.includes(f)) changed.push(f);
  if (!lock?.profile || lock.profile === 'lite') changed.push(...extendR33(target, { dryRun }));
  return changed;
}

export function extendR33(target, { dryRun = false, paths = RUNTIME } = {}) {
  const file = path.join(target, '.agents/rules/audit.rules');
  if (!existsSync(file)) return [];
  const text = readFileSync(file, 'utf8');
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  let hit = false;
  const lines = text.split(/\r?\n/).map((l) => {
    const c = l.split('\t');
    if (c[0] !== 'R33' || c[2] !== 'path-refs' || c.length < 5) return l;
    const have = c[4].split(',').map((s) => s.trim());
    const add = paths.filter((p) => !have.includes(p));
    if (!add.length) return l;
    hit = true;
    c[4] = [...have.filter(Boolean), ...add].join(',');
    return c.join('\t');
  });
  if (!hit) return [];
  if (!dryRun) writeFileSync(file, lines.join(eol));
  return ['.agents/rules/audit.rules'];
}
