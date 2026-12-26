// araclar.mjs — isteğe bağlı hazır araçlar (ADR 0051). Keel önerir, kullanıcı seçer; hiçbiri kurulmaz.
//   node <bin>/keel.mjs capability tool                                   ihtiyaç, Keel’in kendi yolu, öneri, seçim
//   node <bin>/keel.mjs capability tool <ihtiyaç> --value <ad | keel | yok> --why "<neden>" --by user
// "keel" ya da "yok" seçilince Keel eksiksiz çalışır. Bilgi elle yenilenir: lisans ve bakım durumu BAKILDI tarihindendir.
import { spawnSync } from 'node:child_process';
import { loadCapabilities, saveCapabilities } from './capabilities.mjs';
import { today } from './util.mjs';

export const BAKILDI = '2026-12-23';
const a = (ad, lisans, komut, not = '') => ({ ad, lisans, komut, not });
export const IHTIYAC = {
  'cikti-kisaltma': { ne: 'komut çıktısının token yükü', keel: 'keel komutları yeşilde kısa yazar (keel.mjs load)', oneri: a('rtk', 'Apache-2.0', 'rtk', 'uzun derleme ve test çıktısında yarar; komutu araya girip değiştirir, "%60-90" oranı kendi iddiası'), diger: [] },
  'depo-haritasi': { ne: 'büyük depoyu ajana tanıtma', keel: 'açılış raporu, INDEX.md, bağ haritası', oneri: a('repomix', 'MIT', 'repomix', 'tek seferlik döküm; büyük depoda token harcar'), diger: [a('ast-grep', 'MIT', 'ast-grep', 'yapısal arama')] },
  bellek: { ne: 'oturumlar arası hatırlama', keel: 'talimat, karar ve ders defteri, sohbet özeti (depoda)', oneri: null, diger: [a('mem0', 'Apache-2.0', '', 'projeler arası bilgi; bağlıysa Keel kullanır')] },
  'sir-tarama': { ne: 'commit\'e sır girmesi', keel: 'pre-commit bilinen anahtar biçimlerini durdurur; düz parolayı tanımaz', oneri: a('gitleaks', 'MIT', 'gitleaks', 'çok daha geniş kalıp ve geçmiş taraması'), diger: [] },
  'olu-kod': { ne: 'kullanılmayan kod ve bağımlılık', keel: 'yok', oneri: a('knip', 'ISC', 'knip', 'JS ve TS'), diger: [a('vulture', 'MIT', 'vulture', 'Python')] },
  'acik-tarama': { ne: 'bağımlılıklarda bilinen güvenlik açığı', keel: 'yok', oneri: a('osv-scanner', 'Apache-2.0', 'osv-scanner', 'çok dilli'), diger: [] },
  'belge-sitesi': { ne: 'belge sitesi', keel: 'keel.mjs docs-site iskeleti yazar; siteyi MkDocs üretir', oneri: a('mkdocs', 'BSD-2-Clause', 'mkdocs', '"mkdocs<2" kur: 2.0 mevcut mkdocs.yml ve eklentilerle uyumsuz; Material desteği 2027-05-05\'te bitiyor'), diger: [a('zensical', 'MIT', 'zensical', 'Material ekibinin yenisi; mkdocs.yml okur, 1.0 değil')] },
  'is-sirasi': { ne: 'iş sırası', keel: 'keel.mjs queue; kapılar buna bağlı', oneri: null, diger: [a('Backlog.md', 'MIT', 'backlog', 'ikisi birlikte iki ayrı sıra doğurur'), a('beads', 'MIT', 'bd', 'ikisi birlikte iki ayrı sıra doğurur')] },
  'surum-notu': { ne: 'sürüm notu', keel: 'CHANGELOG elle, sürüme geçişi sprint close', oneri: null, diger: [a('git-cliff', 'Apache-2.0', 'git-cliff', 'commit mesajından üretir; kullanıcı diline çevirmez')] },
};
const installed = (komut) => !!komut && spawnSync(process.platform === 'win32' ? 'where' : 'which', [komut], { stdio: 'ignore' }).status === 0;

export function toolRows(root, { has = installed } = {}) {
  const sec = loadCapabilities(root).araclar ?? {};
  return Object.entries(IHTIYAC).map(([id, x]) => ({ id, ...x, secim: sec[id] ?? null, kurulu: [x.oneri, ...x.diger].filter((t) => t && has(t.komut)).map((t) => t.ad) }));
}
export function chooseTool(root, id, { deger = '', why = '', by = '' } = {}) {
  if (!IHTIYAC[id]) return `bilinmeyen ihtiyaç: ${id} (${Object.keys(IHTIYAC).join(', ')})`;
  if (!deger || !why) return '--value "<araç adı | keel | yok>" --why "<neden>" zorunlu';
  // Dış araç ajanın kararı değildir; Keel’in kendi yolunda kalmak serbesttir.
  if (by !== 'user' && !/^(keel|yok)$/i.test(deger)) return 'dış aracı kullanıcı seçer (--by user); önce öneriyi ve nedenini söyle';
  const cap = loadCapabilities(root);
  cap.araclar = { ...(cap.araclar ?? {}), [id]: { deger, why, by: by || 'agent', at: today() } };
  saveCapabilities(root, cap);
  return '';
}
export function runArac({ root, id = '', json = false, log = console.log, err = console.error, ...o }) {
  if (id) {
    const bad = chooseTool(root, id, o);
    if (bad) { err(`capability tool: ${bad}`); return 2; }
    log(`capability tool: ${id} = ${o.deger}`);
    return 0;
  }
  const rows = toolRows(root);
  if (json) { log(JSON.stringify({ bakildi: BAKILDI, ihtiyaclar: rows }, null, 2)); return 0; }
  const show = (t) => `${t.ad} (${t.lisans}${t.not ? `; ${t.not}` : ''})`;
  for (const r of rows) {
    log(`${r.id}: ${r.ne}`);
    log(`  Keel : ${r.keel}`);
    log(`  öneri: ${r.oneri ? show(r.oneri) : 'Keel\'in kendi yolu yeter'}`);
    if (r.diger.length) log(`  diğer: ${r.diger.map(show).join(' · ')}`);
    if (r.kurulu.length) log(`  bu makinede kurulu: ${r.kurulu.join(', ')}`);
    if (r.secim) log(`  seçim: ${r.secim.deger} — ${r.secim.why} (${r.secim.by === 'user' ? 'kullanıcı' : 'ajan'}, ${r.secim.at})`);
  }
  log(`Hepsi isteğe bağlı; Keel kurmaz, seçilmezse kendi yoluyla çalışır. Lisans ve bakım ${BAKILDI} tarihinde kontrol edildi.`);
  return 0;
}
