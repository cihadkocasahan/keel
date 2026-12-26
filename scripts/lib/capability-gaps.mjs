// bosluk.mjs — eksik denetimi (ADR 0044): her yetenek alanı için Keel’in gerçekten ne sunduğu.
//
//   node <bin>/keel.mjs capability gap [--json]     bilinen boşluklar; satırsız ya da eksik hücreli alan 2 döner
//
// Karar tablosu (capability list) "bu projede var mı" der; bu tablo "Keel bunu üretiyor, denetliyor, deniyor, taşıyor
// ve hangi araçta destekliyor mu" der. Hücre ya dayanağını yazar (`komut` ya da `dosya`) ya da "yok: <neden>".
// Tablo Keel’de durur, ürün miras alır. Ürünün kendi alanı (ekAlanlar) satırını capabilities.json → destek içine yazar.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { areasOf } from './capability.mjs';

export const SUTUNLAR = { uret: 'üretici', denet: 'denetim', dene: 'deneme', tasi: 'ürüne taşınma', arac: 'araç desteği' };
const kayit = '`keel.mjs capability` karar ister; yeni kanıt çıkınca yeniden sorar';
const urune = 'yok: ürünün kendi ihtiyacı; keel yalnız kararı sorar';
const LLM = 'yok: yalnız LLM kullanan üründe anlamlı; keel LLM çağırmaz';

export const DESTEK = {
  skill: { uret: '`keel.mjs new-skill`, `keel.mjs extend-skill`', denet: '`keel.mjs verify` (R12, R20, R24)', dene: '`keel.mjs capability try skill`: soruları hazırlar, yeni ajanın cevabını ölçer', tasi: '`payload/payload.json` ve `keel.mjs packs`', arac: 'beş araç, `scripts/lib/tools.mjs` köprüleri' },
  plugin: { uret: 'yok: her aracın eklenti biçimi farklı', denet: '`keel.mjs capability` kayıtsız eklentiyi bulur (yalnız Claude Code)', dene: 'yok: aracın içinde denenir', tasi: urune, arac: 'yalnız Claude Code ayarı okunur' },
  mcp: { uret: 'yok: sunucu yazmak ürün işidir; hazır iskelet yok', denet: '`keel.mjs capability` kayıtsız sunucuyu bulur; dış kaynakta onay, sürüm, lisans', dene: '`keel.mjs capability try mcp`: stdio sunucuyu başlatır, araç listesini ister', tasi: urune, arac: 'altı aracın yapılandırması okunur' },
  ekip: { uret: '`keel.mjs new-team`', denet: '`keel.mjs verify` (R13, R23)', dene: '`keel.mjs team` kapıları koşar', tasi: '`payload/lite/team.md.tpl`', arac: 'araçtan bağımsız dosya' },
  persona: { uret: 'yok: dört genel rol yetiyor; üretici ihtiyacı görülmedi', denet: 'yok: içerik kuralı tanımlı değil', dene: 'yok: ölçütü yok', tasi: 'yalnız full profil', arac: 'araçtan bağımsız dosya' },
  altajan: { uret: '`keel.mjs agent`', denet: '`keel.mjs capability` kayıtsız tanımı bulur', dene: 'yok: araç içinde denenir', tasi: urune, arac: 'dosyayı yalnız Claude Code için yazar; diğerlerinde kayıt' },
  hook: { uret: 'yok: keel kendi hook\'larını kurar; projeye özel hook kod çalıştırır, elle ve kullanıcı onayıyla yazılır', denet: '`keel.mjs capability` kayıtsız hook\'u bulur', dene: '`tests/tools.test.mjs` (Keel’in hook\'ları)', tasi: '`scripts/lib/tools.mjs`', arac: 'Claude Code ve Codex; diğerleri adaptörde' },
  talimat: { uret: '`keel.mjs init`', denet: '`keel.mjs verify` (R01, R05, R27)', dene: '`keel.mjs alignment-test`', tasi: '`payload/lite/agents-block.md.tpl`', arac: 'beş adaptör, `.agents/adapters/README.md`' },
  komut: { uret: 'yok: skill aynı işi görüyor; ayrı biçim ihtiyacı görülmedi', denet: kayit, dene: 'yok: üretilmiyor', tasi: urune, arac: 'yok: üretilmiyor' },
  bellek: { uret: '`keel.mjs memory-sink`', denet: 'açılış raporu hangi belleğin bulunduğunu yazar', dene: '`tests/memory-sink.test.mjs`', tasi: '`payload/payload.json`', arac: 'yerel dosya her araçta; mem0 isteğe bağlı' },
  bilgi: { uret: urune, denet: kayit, dene: urune, tasi: urune, arac: urune },
  model: { uret: urune, denet: kayit, dene: LLM, tasi: urune, arac: urune },
  izin: { uret: 'yok: izin dosyasını ajan yazmaz, kullanıcı verir', denet: kayit, dene: 'yok: araç kendisi uygular', tasi: 'yok: izin makineye ve kişiye özeldir', arac: 'yok: her aracın izin biçimi farklı' },
  zamanli: { uret: urune, denet: kayit, dene: urune, tasi: urune, arac: urune },
  ci: { uret: 'yok: ürünün CI dosyasını keel yazmaz', denet: kayit, dene: '`.github/workflows/verify.yml` (Keel’in kendisi)', tasi: urune, arac: 'araçtan bağımsız' },
  eval: { uret: LLM, denet: kayit, dene: LLM, tasi: urune, arac: urune },
  butce: { uret: '`keel.mjs load` ölçer', denet: '`keel.mjs verify` (R26, R27) ve açılış satırı', dene: '`tests/load.test.mjs`', tasi: '`payload/payload.json`', arac: 'araçtan bağımsız' },
  gozlem: { uret: LLM, denet: kayit, dene: LLM, tasi: urune, arac: urune },
  a2a: { uret: '`keel.mjs session` posta kutusu ve devir', denet: '`keel.mjs session-retro`', dene: '`tests/session.test.mjs`', tasi: '`payload/payload.json`', arac: 'araçtan bağımsız dosya' },
  tedarik: { uret: 'yok: inceleme insan ya da ajan işidir', denet: '`keel.mjs capability` dış kaynakta onay, sabit sürüm ve lisans ister', dene: '`keel.mjs capability scan`: dış skill içeriğinde şüpheli kalıp', tasi: '`payload/payload.json`', arac: 'araçtan bağımsız' },
};

const local = (root) => { try { return JSON.parse(readFileSync(path.join(root, '.agents/capabilities.json'), 'utf8').replace(/^\uFEFF/, '')).destek ?? {}; } catch { return {}; } };

// Döner: { alan, sutun, durum: 'var' | 'yok' | 'eksik', not }. eksik: ne dayanak ne gerekçe yazılmış.
export function gapRows(root) {
  const own = local(root);
  const rows = [];
  for (const alan of Object.keys(areasOf(root))) {
    const satir = { ...DESTEK[alan], ...own[alan] };
    for (const sutun of Object.keys(SUTUNLAR)) {
      const v = String(satir[sutun] ?? '').trim();
      rows.push({ alan, sutun, durum: !v || /^yok:?\s*$/.test(v) ? 'eksik' : /^yok:/.test(v) ? 'yok' : 'var', not: v.replace(/^yok:\s*/, '') });
    }
  }
  return rows;
}

export function runBosluk({ root, json = false, log = console.log }) {
  const rows = gapRows(root);
  const missing = rows.filter((r) => r.durum === 'eksik');
  if (json) { log(JSON.stringify(rows, null, 2)); return missing.length ? 2 : 0; }
  const by = {};
  for (const r of rows.filter((x) => x.durum !== 'var')) ((by[r.alan] ??= {})[r.durum === 'eksik' ? 'GEREKÇE YAZILMAMIŞ' : r.not] ??= []).push(SUTUNLAR[r.sutun]);
  for (const [alan, g] of Object.entries(by)) log(`  ${alan}: ${Object.entries(g).map(([n, s]) => `${s.join(', ')} yok (${n})`).join('; ')}`);
  log(`capability gap: ${rows.filter((r) => r.durum === 'var').length} dayanaklı, ${rows.filter((r) => r.durum === 'yok').length} gerekçeli boşluk, ${missing.length} yazılmamış`);
  return missing.length ? 2 : 0;
}
