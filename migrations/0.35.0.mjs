// 0.35.0 — lite projede kit betikleri scripts/ altından .agents/bin/ altına (ADR 0016).
// Dosyaların kendisi yükseltme tablosuyla taşınır: eski yol kilitte olup yükte yok (değişmemişse silinir),
// yeni yol yükte (eklenir). Bu adım proje malı metinlerdeki kit yollarını yeni yere çevirir.
// Tekrar çalıştırılabilir: çevrilecek yol kalmadıysa hiçbir şey yazmaz.
import { rewriteProjectText } from '../scripts/lib/align.mjs';

export const description = 'proje metinlerinde kit yolları scripts/ → .agents/bin/';

export function after({ kitRoot, target, dryRun, has, lock, manifest }) {
  if (lock?.profile && lock.profile !== 'lite') return [];
  // Kit dosyaları tabloyla zaten yenilenir; burada yalnız proje malı metinler.
  const skip = (rel) => manifest?.files?.[rel]?.owner === 'kit';
  return rewriteProjectText(kitRoot, target, { dryRun, has, skip });
}
