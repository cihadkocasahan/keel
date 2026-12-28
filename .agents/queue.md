# İş sırası

> Odak ve öncelik kaydı (ADR 0023, `skills/odak-sira/SKILL.md`). Komut: `node scripts/keel.mjs queue`.
> Elle de düzenlenebilir; satır biçimi: `- [P1] iş · eklendi 2026-12-12`. Tek aktif iş; yeni istek sıraya girer, aktif bitmeden ona geçilmez (R9).

<!-- queue:last-id 87 -->

## Aktif

<!-- tek iş; doğrulanıp bitmeden başka konuya geçilmez -->
- [P2] Q-087 Mod->rol eslemesi: orchestration.md'ye asama->onerirol tablosu + recon'a rol onerisi (Q-086 takip isi) · eklendi 2026-12-28 · başladı 2026-12-28 · not: agent new --role altyapisi hazir (v0.60.0 adayi); modplan 'spec yaz' deyince spec-writer rolunu onermek icin esleme tablosu ve recon taramasi gerekir

## Sırada

<!-- öncelik P0 > P1 > P2; her iş bitince sırayı mevcut duruma göre yeniden düzenle -->

## Değerlendirilecek

<!-- arada söylenenler: zamanı gelince sıraya al ya da gerekçeyle bırak -->

## Bitti

<!-- son 50 -->
- [x] Q-086 Rol bazli alt ajan hareket tarzilari (workflow-runner, spec-yazari, planlayici vb.) + agent new'a rol destegi + coklu runtime ajan dosyasi (claude-code disinda) + birlesik is takip gorunumu · eklendi 2026-12-28 · bitti 2026-12-28 · not: commit 0020bba; roles+agent new --role+coklu runtime+board+version; verify 0 FAIL; hedefli suitler yesil; tam suit CI'da
