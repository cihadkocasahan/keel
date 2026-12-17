# İş sırası

> Odak ve öncelik kaydı (ADR 0023, `skills/odak-sira/SKILL.md`). Komut: `node scripts/kit.mjs queue`.
> Elle de düzenlenebilir; satır biçimi: `- [P1] iş · eklendi 2026-12-12`. Tek aktif iş; yeni istek sıraya girer, aktif bitmeden ona geçilmez (R9).

<!-- queue:last-id 3 -->

## Aktif

<!-- tek iş; doğrulanıp bitmeden başka konuya geçilmez -->

## Sırada

<!-- öncelik P0 > P1 > P2; her iş bitince sırayı mevcut duruma göre yeniden düzenle -->
- [P1] Q-003 Kodlama butunlugu denetimi: gecersiz UTF-8, U+FFFD, cift kodlanmis Turkce (Ã§/Ä±), BOM kurali; verify kurali + pre-commit + lite gocu · eklendi 2026-12-17

## Değerlendirilecek

<!-- arada söylenenler: zamanı gelince sıraya al ya da gerekçeyle bırak -->

## Bitti

<!-- son 20 -->
- [x] Q-002 Bag haritasi: kimlik+refs, kit.mjs graph (json/toon), verify kopuk bag kontrolu (ADR 0029) · eklendi 2026-12-17 · bitti 2026-12-17 · refs ADR-0029 · not: kit 0.44.0: graph.mjs, queue Q-NNN+refs, REFS bloklari, verify R35, 0.44.0 gocu; 0.43.0 projesi upgrade ile 0 manual + verify yesil; testler 201/203 (queue testi duzeltildi, self-upgrade:65 eski ortam hatasi)
- [x] Q-001 adopt/upgrade: agent-conventions biçimli AGENTS.md tanima + eski scripts/*.ps1 normalizasyonu · eklendi 2026-12-12 · bitti 2026-12-13 · not: convertAgents agent-conventions basliklarini tanir, numarali cekirdek bolumleri dosya sonuna (proje sahipl) tasir, kit-lite bolumleri blok metnine cevrilir; eski .ps1 kopyalari satir-sonu/kucuk-fark normalize edilerek taninir, gercekten farkli olanlar korunup kullanimlari listelenir. 167/167 test yesil
