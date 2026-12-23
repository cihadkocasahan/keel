// kimlik.mjs — burası neresi, şu an ne yapılıyor (ADR 0044)
//
//   node <bin>/kit.mjs kimlik [--json]     kimlik, köken, durum ve zaman çizgisi
//
// Kimlik yalnız künyedeki `kind` alanından okunur: kit ya da ürün (project). Klasör adından, README'den ya da
// miras dosyalardan tahmin edilmez; miras dosya Keel'i anlatsa da ürün Keel değildir. Kimlik miras alınmaz, köken
// künyenin `parent` alanında durur. Durum o an yapılan işin türüdür (sözlük: Durum); ölçülür, elle yazılmaz.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { isoLocal } from './util.mjs';

const read = (p) => { try { return readFileSync(p, 'utf8').replace(/^\uFEFF/, ''); } catch { return ''; } };
const json = (p) => { try { return JSON.parse(read(p)); } catch { return null; } };
const cardOf = (root) => json(path.join(root, 'agent.config.json'));

// Yeni ürünün ya da türeyen kitin künyesine yazılan köken.
export function parentOf(kitRoot) {
  const c = cardOf(kitRoot);
  return c?.name ? { name: String(c.name), kitVersion: String(c.kitVersion ?? '') } : undefined;
}

export function identity(root) {
  const c = cardOf(root);
  const tur = c?.kind === 'kit' ? 'kit' : c?.kind === 'project' ? 'ürün' : 'yok';
  return { tur, ad: String(c?.name ?? ''), surum: String(c?.kitVersion ?? ''), koken: c?.parent?.name ? { ad: String(c.parent.name), surum: String(c.parent.kitVersion ?? '') } : null };
}

// Altı durum. kural: o durumda en kolay karıştırılan şey; açılış raporu yazar.
export const DURUMLAR = {
  gelistirme: { ad: 'kiti geliştirme', kural: 'burada değişen kural ürünlere gider; ürüne özel istek buraya yazılmaz' },
  turetme: { ad: 'yeni kit türetme', kural: 'dosyalar kaynak kitten geldi; bu kitin kimliği ve kararları kendine aittir' },
  sifirdan: { ad: 'sıfırdan ürün', kural: 'önce proje tarifi ve seçimler; kit dosyaları mirastır, elle değiştirilmez' },
  gunluk: { ad: 'üründe günlük iş', kural: 'kit dosyaları mirastır, elle değiştirilmez; uyarlama projenin kendi bölümüne yazılır' },
  yukseltme: { ad: 'ürünü yükseltme', kural: 'önce hizalamayı bitir (verify, ayrı commit); günlük işle karıştırma' },
  ekleme: { ad: 'projeye Keel ekleme', kural: 'var olan dosya ve kurallar korunur; önce --dry-run' },
};

export function situation(root) {
  const c = cardOf(root);
  if (!c?.kind) return 'ekleme';
  const last = Array.isArray(c.history) ? c.history.filter(Boolean).at(-1) : null;
  if (c.kind === 'kit') return c.parent && last?.action === 'new-kit' ? 'turetme' : 'gelistirme';
  // Yükseltme yazılmış ama commit edilmemişse iş sürüyordur.
  if (last?.action === 'upgrade') {
    const r = spawnSync('git', ['-C', root, 'status', '--porcelain', '--', 'agent.config.json'], { encoding: 'utf8' });
    if (r.status === 0 && r.stdout.trim()) return last.from ? 'yukseltme' : 'ekleme';
  }
  const tarif = c.brief || c.answers || /^## Proje tarifi/m.test(read(path.join(root, 'CONTEXT.md')));
  return tarif ? 'gunluk' : 'sifirdan';
}

// Ayrı dosyalarda duran anlar tek sırada: kurulum ve yükseltmeler, kapıların başladığı anlar, kilidin sürümü.
export function timeline(root) {
  const c = cardOf(root) ?? {};
  const out = (Array.isArray(c.history) ? c.history : []).filter((h) => h?.at).map((h) => ({ at: String(h.at), ne: `${h.action}${h.from ? ` ${h.from} →` : ''} ${h.kitVersion ?? ''}`.trim() }));
  if (c.sdlc?.since) out.push({ at: String(c.sdlc.since), ne: 'adım kapıları başladı' });
  if (c.sdlc?.isBirimi) out.push({ at: String(c.sdlc.isBirimi), ne: 'iş birimi ve sürüm denetimi başladı' });
  if (c.sdlc?.ders) out.push({ at: String(c.sdlc.ders), ne: 'ders denetimi başladı' });
  return out.sort((a, b) => new Date(a.at) - new Date(b.at));
}

export const describeIdentity = (k) => (k.tur === 'yok' ? 'Keel kurulu değil'
  : k.tur === 'kit' ? `kit "${k.ad}" ${k.surum}${k.koken ? ` (kökeni ${k.koken.ad} ${k.koken.surum}; o kit değildir)` : ''}`
    : `ürün "${k.ad}" (${k.koken?.ad ?? 'Keel'} ${k.surum} ile yönetilir; ${k.koken?.ad ?? 'Keel'} değildir)`);

export function identityLine(root) {
  const d = DURUMLAR[situation(root)];
  return `Kimlik: ${describeIdentity(identity(root))} · Durum: ${d.ad} — ${d.kural}`;
}

export function runKimlikCli({ root, json: asJson = false, log = console.log } = {}) {
  const k = identity(root), d = situation(root), z = timeline(root);
  if (asJson) { log(JSON.stringify({ kimlik: k, durum: d, zaman: z }, null, 2)); return 0; }
  log(identityLine(root));
  const lock = json(path.join(root, '.agents/kit.lock.json'))?.kit?.version;
  if (lock) log(`Kit kilidi: ${lock}`);
  for (const x of z.slice(-12)) log(`  ${isoLocal(new Date(x.at)).slice(0, 16)}  ${x.ne}`);
  return 0;
}
