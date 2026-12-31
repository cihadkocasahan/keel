# İş sırası

> Odak ve öncelik kaydı (ADR 0023, `skills/odak-sira/SKILL.md`). Komut: `node scripts/keel.mjs queue`.
> Elle de düzenlenebilir; satır biçimi: `- [P1] iş · eklendi 2026-12-12`. Tek aktif iş; yeni istek sıraya girer, aktif bitmeden ona geçilmez (R9).

<!-- queue:last-id 129 -->

## Aktif

<!-- tek iş; doğrulanıp bitmeden başka konuya geçilmez -->

## Sırada

<!-- öncelik P0 > P1 > P2; her iş bitince sırayı mevcut duruma göre yeniden düzenle -->
- [P2] Q-127 Atlanan 15 bagli projeyi calisma agaci temizlenince yukselt: keel upgrade --all --dry-run, sonra proje proje · eklendi 2026-12-31

## Değerlendirilecek

<!-- arada söylenenler: zamanı gelince sıraya al ya da gerekçeyle bırak -->

## Bitti

<!-- son 50 -->
- [x] Q-129 Bagli proje hook'u keel'i PATH'te bulamazsa bilinen kurulum yerlerine de baksin; bugun uyari yazip denetimsiz geciyor · eklendi 2026-12-31 · bitti 2026-12-31 · not: tests/harness.test.mjs; tam Linux kosusu
- [x] Q-128 keel update sonrasi eski surumle bagli proje varsa keel upgrade --all oner; attached gecisi tasinan CONTEXT.md'ye verilen baglantilari kirik birakiyor · eklendi 2026-12-31 · bitti 2026-12-31 · not: tests/harness.test.mjs, tests/update.test.mjs; 4 projede onarıldı
- [x] Q-118 Fleet geneli keel upgrade: 31 workspace 0.59.1-0.62.0 -> 0.63.x; hook'lar wscript'e gecer, payload senkronu · eklendi 2026-12-31 · bitti 2026-12-31 · not: 16 temiz proje 0.63.1; 15 proje kirli agac, acik oturum ya da bozuk git kaydi nedeniyle atlandi
- [x] Q-126 Notlar, dersler ve acik sorular tek tek dogrulansin; karar ve kapi sistemlerinin her biri gercek projede kirmizi/yesil denensin · eklendi 2026-12-31 · bitti 2026-12-31 · not: 40 kapi durumu denendi; ajan onayi acigi kapandi; notlar ve sorular guncel
- [x] Q-125 Test paketi yavas (Windows ~40 dk, Docker 7-10 dk): en yavas dosyalari olc, kapsam dusmeden hizlandir · eklendi 2026-12-31 · bitti 2026-12-31 · not: Docker 508 -> 364 sn; git surecleri azaldi, kurulum dosya basina bir
- [x] Q-124 Taninmayan secenek cogu komutta sessizce yutuluyor (heartbeat --scope ve checkpoint -m bu yuzden fark edilmedi): uyari mi, durdurma mi karari · eklendi 2026-12-31 · bitti 2026-12-31 · not: help guvenli, yutulan secenek kalmadi (ADR 0055)
- [x] Q-120 Keel'i bastan sona denetle: kurallar, betikler, sablonlar, testler, belgeler, kayitlar · eklendi 2026-12-31 · bitti 2026-12-31 · not: abd6cb4
- [x] Q-123 Trivial istisnasi: 23 Aralik'tan beri 315 commit'in 143'u, 31'i kod; sinir ve kullanim kosulu gozden gecirilsin · eklendi 2026-12-31 · bitti 2026-12-31
- [x] Q-122 Oturum kapsami sonradan genisletilemiyor (heartbeat --scope yok sayilir); oturum kapatip acmak gerekiyor · eklendi 2026-12-31 · bitti 2026-12-31
- [x] Q-121 Kapi celiskisi: belge kapisi CHANGELOG ister, acik oturumlu checkpoint CHANGELOG'u reddeder; oturumlu commit fiilen kullanilmiyor · eklendi 2026-12-31 · bitti 2026-12-31
- [x] Q-119 Release kapisi agent.config.json, plugin.json ve package.json surum uyumunu denetler (v0.63.1 CI kirmizisi) · eklendi 2026-12-31 · bitti 2026-12-31
- [x] Q-117 Q-116 Windows hook'larda konsol flash yok — wscript+keel-hidden.js birincil sarmalayici (Q-090 devami) · eklendi 2026-12-31 · bitti 2026-12-31
- [x] Q-116 Windows hook'larinda cmd/ps1/exe konsol flasi yok — devin.exe 'cmd /c start' kalibini ve diger hostlarda gorunur pencere uretimini kaldir (Q-090 devami) · eklendi 2026-12-31 · bitti 2026-12-31
