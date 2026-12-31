# İş sırası

> Odak ve öncelik kaydı (ADR 0023, `skills/odak-sira/SKILL.md`). Komut: `node scripts/keel.mjs queue`.
> Elle de düzenlenebilir; satır biçimi: `- [P1] iş · eklendi 2026-12-12`. Tek aktif iş; yeni istek sıraya girer, aktif bitmeden ona geçilmez (R9).

<!-- queue:last-id 120 -->

## Aktif

<!-- tek iş; doğrulanıp bitmeden başka konuya geçilmez -->
- [P0] Q-119 Release kapisi agent.config.json, plugin.json ve package.json surum uyumunu denetler (v0.63.1 CI kirmizisi) · eklendi 2026-12-31 · başladı 2026-12-31

## Sırada

<!-- öncelik P0 > P1 > P2; her iş bitince sırayı mevcut duruma göre yeniden düzenle -->
- [P1] Q-118 Fleet geneli keel upgrade: 31 workspace 0.59.1-0.62.0 -> 0.63.x; hook'lar wscript'e gecer, payload senkronu · eklendi 2026-12-31
- [P1] Q-120 Keel'i bastan sona denetle: kurallar, betikler, sablonlar, testler, belgeler, kayitlar · eklendi 2026-12-31

## Değerlendirilecek

<!-- arada söylenenler: zamanı gelince sıraya al ya da gerekçeyle bırak -->

## Bitti

<!-- son 50 -->
- [x] Q-117 Q-116 Windows hook'larda konsol flash yok — wscript+keel-hidden.js birincil sarmalayici (Q-090 devami) · eklendi 2026-12-31 · bitti 2026-12-31
- [x] Q-116 Windows hook'larinda cmd/ps1/exe konsol flasi yok — devin.exe 'cmd /c start' kalibini ve diger hostlarda gorunur pencere uretimini kaldir (Q-090 devami) · eklendi 2026-12-31 · bitti 2026-12-31
