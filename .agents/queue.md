# İş sırası

> Odak ve öncelik kaydı (ADR 0023, `skills/odak-sira/SKILL.md`). Komut: `node scripts/kit.mjs queue`.
> Elle de düzenlenebilir; satır biçimi: `- [P1] iş · eklendi 2026-12-12`. Tek aktif iş; yeni istek sıraya girer, aktif bitmeden ona geçilmez (R9).

## Aktif

<!-- tek iş; doğrulanıp bitmeden başka konuya geçilmez -->

## Sırada

<!-- öncelik P0 > P1 > P2; her iş bitince sırayı mevcut duruma göre yeniden düzenle -->
- [P1] adopt/upgrade: agent-conventions biçimli AGENTS.md (başlık '## 1. Oturum Açılışı (sıralı oku)', 'Evrensel Çekirdek') tanınmıyor → [manual]. Bu biçimi algıla, eski çekirdek bölümleri proje bölümüne taşıyıp kit:begin/kit:end bloğunu otomatik yerleştir. Örnek: proje-e 0.34→0.42 (2026-12-13) · eklendi 2026-12-12
- [P2] adopt: eski scripts/*.ps1 kit kopyaları (verify/session/checkpoint/index/_lib/link-skills) 'kitin hiçbir sürümüyle aynı değil' diye korunuyor; yalnız satır sonu/küçük fark varsa normalize ederek tanı, değilse projede kullananları (test-all.ps1 gibi) listeleyip .agents/bin karşılığını öner. Örnek: proje-e · eklendi 2026-12-12

## Değerlendirilecek

<!-- arada söylenenler: zamanı gelince sıraya al ya da gerekçeyle bırak -->

## Bitti

<!-- son 20 -->
