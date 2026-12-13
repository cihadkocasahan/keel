# İş sırası

> Odak ve öncelik kaydı (ADR 0023, `skills/odak-sira/SKILL.md`). Komut: `node scripts/kit.mjs queue`.
> Elle de düzenlenebilir; satır biçimi: `- [P1] iş · eklendi 2026-12-12`. Tek aktif iş; yeni istek sıraya girer, aktif bitmeden ona geçilmez (R9).

## Aktif

<!-- tek iş; doğrulanıp bitmeden başka konuya geçilmez -->

## Sırada

<!-- öncelik P0 > P1 > P2; her iş bitince sırayı mevcut duruma göre yeniden düzenle -->

## Değerlendirilecek

<!-- arada söylenenler: zamanı gelince sıraya al ya da gerekçeyle bırak -->

## Bitti

<!-- son 20 -->
- [x] adopt/upgrade: agent-conventions biçimli AGENTS.md tanima + eski scripts/*.ps1 normalizasyonu · eklendi 2026-12-12 · bitti 2026-12-13 · not: convertAgents agent-conventions basliklarini tanir, numarali cekirdek bolumleri dosya sonuna (proje sahipl) tasir, kit-lite bolumleri blok metnine cevrilir; eski .ps1 kopyalari satir-sonu/kucuk-fark normalize edilerek taninir, gercekten farkli olanlar korunup kullanimlari listelenir. 167/167 test yesil
