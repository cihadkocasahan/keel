// yuk.mjs — oturum başı yük (ADR 0048): ajanın işe başlamadan okuduğu metin ölçülür, sınırı aşan açılışta söylenir.
//   node <bin>/keel.mjs load [--json]      0 sınır içinde, 2 aşıldı
// Bayt ölçülür: kesin ve araçtan bağımsızdır. Türkçe metinde yaklaşık 3 bayt bir token eder (tahmin, sayaç değil).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { skillDescription } from './util.mjs';

export const LIMITS = { 'AGENTS.md': 16384, 'CONTEXT.md': 16384, 'skill açıklamaları': 24576 };
const FIX = {
  'AGENTS.md': 'ayrıntıyı ilgili skill dosyasına taşı',
  'CONTEXT.md': 'biten işin kaydını docs/handoffs altına taşı; yalnız bugünü ve sıradaki adımı bırak',
  'skill açıklamaları': 'kullanılmayan paketi çıkar (keel.mjs packs) ya da açıklamayı kısalt',
};
const read = (f) => { try { return readFileSync(f, 'utf8'); } catch { return ''; } };

export function startLoad(root) {
  const seen = new Map();
  for (const dir of ['skills', '.agents/skills', '.claude/skills']) {
    const abs = path.join(root, dir);
    if (!existsSync(abs)) continue;
    for (const n of readdirSync(abs)) {
      if (seen.has(n)) continue; // köprü aynı skill'i gösterir, bir kez sayılır
      const d = skillDescription(read(path.join(abs, n, 'SKILL.md')));
      if (d) seen.set(n, Buffer.byteLength(`${n}: ${d}`));
    }
  }
  const rows = [
    ['AGENTS.md', Buffer.byteLength(read(path.join(root, 'AGENTS.md')))],
    ['CONTEXT.md', Buffer.byteLength(read(path.join(root, 'CONTEXT.md')))],
    ['skill açıklamaları', [...seen.values()].reduce((a, b) => a + b, 0)],
  ].map(([ad, bayt]) => ({ ad, bayt, sinir: LIMITS[ad], asan: bayt > LIMITS[ad], cozum: FIX[ad] }));
  return { rows, toplam: rows.reduce((a, r) => a + r.bayt, 0), asan: rows.filter((r) => r.asan) };
}
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
// Sorun yoksa boş: açılışta satır harcanmaz.
export const loadLine = (l) => (l.asan.length ? `Başlangıç yükü: ${l.asan.map((r) => `${r.ad} ${kb(r.bayt)} (sınır ${kb(r.sinir)}) — ${r.cozum}`).join('; ')}` : '');

export function runYukCli({ root, json = false, log = console.log } = {}) {
  const l = startLoad(root);
  if (json) log(JSON.stringify(l, null, 2));
  else {
    for (const r of l.rows) log(`  ${r.asan ? '[AŞTI]' : '[tamam]'} ${r.ad}: ${kb(r.bayt)} / ${kb(r.sinir)}${r.asan ? ` — ${r.cozum}` : ''}`);
    log(`load: ${kb(l.toplam)}, yaklaşık ${Math.round(l.toplam / 3000)} bin token (tahmin)`);
  }
  return l.asan.length ? 2 : 0;
}
