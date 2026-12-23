<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0050 — Kapanan kayıtlar sürüme göre arşivlenir

- **Tarih:** 2026-12-23
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Talimat defteri ve iş sırası her oturumda okunuyor ve kapanan kayıtlarla büyüyor. Biten işler listesi yalnız son 20 işi tutuyor, eskileri sessizce düşüyordu. Kullanıcı kayıtların sürüme göre klasörlenmesini önerdi.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Sürüm çıkarken (`sprint close`) kapanmış talimatlar ve biten işler `.agents/arsiv/<sürüm>/` altına taşınır; açık olanlar yerinde kalır.

- Kimlik değişmez ve yeniden kullanılmaz. Defteri okuyan kapılar ve bağ haritası arşivi de okur.
- Arşivdeki talimat yeniden açılırsa canlı deftere döner; kapanınca yeni sürümün arşivine girer.
- Önce arşive yazılır, sonra canlı dosyadan çıkarılır: yarıda kesilen işlem kayıt kaybetmez.
- Taşıma, kapanış commit'ine girer. Elle: `kit.mjs arsiv <sürüm> --dry-run`.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **Her kaydı baştan sürüm klasörüne yazmak:** açık iş sürümler arasında kalır, aynı iş iki yerde aranır.
- **Sprint planları ve ADR'ler:** taşınmadı; zaten numaralı tek dosyalardır ve bağlantıları kırılırdı.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Olumlu: canlı dosyalar küçük kalır, biten iş kaybolmaz.
- Olumsuz: eski kaydı arayan sürüm klasörüne bakar (`talimat show <T-…>` ikisini de bulur).
- Sınır: sürüm çıkarmayan projede arşiv kendiliğinden oluşmaz.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
- Q-025, ADR-0029, ADR-0041, ADR-0048
<!-- @end -->

## Ek (2026-12-23): inceleme sonrası

- Aynı kimlik iki ayrı kayıttaysa (iki dal aynı numarayı üretmişse) arşiv durur; sürüm sürer, kayıt canlı defterde kalır.
- Sürüm beklerken elli işi aşan bitenler `.agents/arsiv/surumsuz/` altına geçer.
- Commit kapısı arşivdeki kapalı kaydı da kapalı sayar.
