<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0047 — Yeni Keel sürümü uyarısı: açılış günde bir kez etiketlere bakar

- **Tarih:** 2026-12-23
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Keel'i kullanan kişi yeni sürüm çıktığını ancak kendisi bakarsa öğreniyordu. Açılış raporu yalnız bilgisayardaki kit klasörünün sürümünü görüyordu.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Açılış, kit klasörünün uzak depolarındaki sürüm etiketlerini `git ls-remote --tags` ile okur; daha yeni sürüm varsa tek satır yazar.

- Günde en çok bir kez, depo başına en çok 3 saniye. Başarısız bakış da sayılır.
- Yalnız etiket listesi okunur: proje bilgisi gitmez, bir şey inmez, kendiliğinden güncellenmez.
- İnternet ya da yetki yoksa sessizdir; parola penceresi açmaz. `KEEL_SURUM_KONTROL=0` kapatır; CI ve testlerde kapalıdır.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **Kendiliğinden güncelleme:** ürünün kuralları kullanıcı görmeden değişirdi.
- **Sürüm sunucusu ya da npm:** yeni bağımlılık ve kullanım izi doğururdu.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Olumlu: güncel olmayan kit açılışta görülür.
- Olumsuz: günün ilk açılışı birkaç saniye uzayabilir.
- Sınır: uzak deposu olmayan kit klasöründe uyarı çıkmaz.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
- Q-024, ADR-0021, ADR-0032
<!-- @end -->
