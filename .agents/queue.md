# İş sırası

> Odak ve öncelik kaydı (ADR 0023, `skills/odak-sira/SKILL.md`). Komut: `node scripts/keel.mjs queue`.
> Elle de düzenlenebilir; satır biçimi: `- [P1] iş · eklendi 2026-12-12`. Tek aktif iş; yeni istek sıraya girer, aktif bitmeden ona geçilmez (R9).

<!-- queue:last-id 86 -->

## Aktif

<!-- tek iş; doğrulanıp bitmeden başka konuya geçilmez -->

## Sırada

<!-- öncelik P0 > P1 > P2; her iş bitince sırayı mevcut duruma göre yeniden düzenle -->
- [P1] Q-086 Rol bazli alt ajan hareket tarzilari (workflow-runner, spec-yazari, planlayici vb.) + agent new'a rol destegi + coklu runtime ajan dosyasi (claude-code disinda) + birlesik is takip gorunumu · eklendi 2026-12-28 · not: mevcut: mail.jsonl, handoff, workflow.mjs inspect/follow, modplan, agent new (yalniz claude-code); eksik: rol stili sozlesmesi ve runtime eslemesi

## Değerlendirilecek

<!-- arada söylenenler: zamanı gelince sıraya al ya da gerekçeyle bırak -->

## Bitti

<!-- son 50 -->
- [x] Q-085 findBlock attribute'lu keel:begin isaretini tanimiyor; adopt/upgrade kirik (harici thin projede bulgu) · eklendi 2026-12-28 · bitti 2026-12-28 · not: block.mjs regex isaret tanima + conform.mjs; tests/block.test.mjs
- [x] Q-084 step apply mod kapilarini thin profil icin state'e isleyemiyor (harici thin projede bulgu) · eklendi 2026-12-28 · bitti 2026-12-28 · not: mode.mjs: ENGINE_ROOT fallback; step apply thin state'e isler
- [x] Q-083 capability decide her cagride onceki karari eziyor (harici thin projede bulgu) · eklendi 2026-12-28 · bitti 2026-12-28 · not: capability.mjs: kullanici onayli karar korunur, test eklendi
- [x] Q-082 step check thin profil destegi (ADR 0053): profil kontrolu lite|full disinda thin/attached'i tanisin · eklendi 2026-12-28 · bitti 2026-12-28 · not: thin/attached card+state resolvers; step check accepts thin|attached; 419 tests green
