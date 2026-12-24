# İş sırası

> Odak ve öncelik kaydı (ADR 0023, `skills/odak-sira/SKILL.md`). Komut: `node scripts/keel.mjs queue`.
> Elle de düzenlenebilir; satır biçimi: `- [P1] iş · eklendi 2026-12-12`. Tek aktif iş; yeni istek sıraya girer, aktif bitmeden ona geçilmez (R9).

<!-- queue:last-id 56 -->

## Aktif

<!-- tek iş; doğrulanıp bitmeden başka konuya geçilmez -->
- [P1] Q-055 Keel→keel markalaşma: iç tanım 'Keel' kalır, major sürümde alias'lı geçiş (keel.mjs, keel.lock.json, payload metinleri) · eklendi 2026-12-24 · başladı 2026-12-24

## Sırada

<!-- öncelik P0 > P1 > P2; her iş bitince sırayı mevcut duruma göre yeniden düzenle -->

## Değerlendirilecek

<!-- arada söylenenler: zamanı gelince sıraya al ya da gerekçeyle bırak -->

## Bitti

<!-- son 50 -->
- [x] Q-047 Testler Keel'in kendi komut izine (.agentwork/bag.json) yazıyor · eklendi 2026-12-24 · bitti 2026-12-24 · not: KEEL_BAG_IC=1 testlerde; commit 3e80f2c
- [x] Q-050 Büyük deponun alt klasöründeki projede git hook'ları bağlı değil · eklendi 2026-12-24 · bitti 2026-12-24 · not: setupGitHooks: ic ice depoda ust repo'ya hooksPath yazilmaz, uyari; --git kendi reposunu acar; init.test 10/10
- [x] Q-056 Keel README'sine karar matrisi ekle: topoloji + iş akışı + komut/karar matrisi (keel'e özel, zorunlu) · eklendi 2026-12-24 · bitti 2026-12-24 · not: README.md + README.en.md Karar Matrisi eklendi; commit 405509c
- [x] Q-054 README standardı: readme şablonu+şema, lite.files, init adımı, audit kuralı · eklendi 2026-12-24 · bitti 2026-12-24
- [x] Q-053 README'yi iki eksende kur: hiyerarşik topoloji ve işlem akışı · eklendi 2026-12-24 · bitti 2026-12-24 · not: README iki eksenli
- [x] Q-052 v0.51.0 sürümünü çıkar · eklendi 2026-12-24 · bitti 2026-12-24 · not: v0.51.0, f6d4f73
