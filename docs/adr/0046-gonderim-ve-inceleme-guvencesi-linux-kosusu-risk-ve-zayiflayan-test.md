<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0046 — Gönderim ve inceleme güvencesi: Linux koşusu, risk ve zayıflayan test

- **Tarih:** 2026-12-23
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
v0.49.0 adayında bir hata yalnız Linux CI'da göründü; yerelde testler yalnız Windows'ta koşulmuştu. İncelemenin ne zaman gerektiği yazılı değildi. Bir testi silerek ya da atlayarak yeşile dönmek hiçbir yerde görünmüyordu.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Üç güvence eklenir; hepsi ölçülebilen izden çalışır (`scripts/lib/guvence.mjs`).

- **Linux:** `kit.mjs linux -- "<test>"` commit edilmiş hâli konteynerin içinde klonlayıp koşar. Proje salt okunur bağlanır. Docker isteğe bağlıdır; komut kurmaz ve imaj indirmez. Kitin kendi sürümü bu koşuyu ya da CI'ın Linux sonucunu ister; ürün sürümü istemez.
- **Risk:** belge ve test düşük, kod normal, kapı, yetki, ödeme, veri göçü ve altyapı yüksek sayılır. Checkpoint yüksek riski söyler, sürüm `--kanit "…; inceleme: <kim, ne buldu>"` ister.
- **Zayıflayan test:** silinen, azalan ya da atlanan test uyarı verir ve commit gövdesine `Test loss:` satırı yazılır. Taşınan test sayılmaz.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **Her commit'te Linux koşusu:** dakikalar sürer; sürüm öncesi yeter.
- **Test azalınca durdurmak:** test silmek çoğu zaman haklıdır; durdurmak atlama alışkanlığı doğurur.
- **Her değişikliğe inceleme:** belge ve küçük işte gereksiz token ve zaman.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Olumlu: platform hatası gönderimden önce görülür; test kaybı geçmişte aranabilir.
- Olumsuz: riskli sürüm bir inceleme adımı daha ister.
- Sınır: risk dosya adından tahmin edilir, adı sıradan olan riskli dosya kaçabilir. Test sayımı bilinen yazım biçimlerini tanır; içi boşaltılan testi görmez. İncelemenin gerçekten yapıldığını kod ölçemez.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
- Q-030, ADR-0037, ADR-0041, ADR-0045
<!-- @end -->

## Ek (2026-12-23): inceleme sonrası

- Etiketi olmayan depoda bütün dosyalar yeni sayılır; ilk sürüm de inceleme ister.
- Kitin yazdığı ve projede değişmemiş dosyalar (kilit hash'i) ürünün riskine girmez.
- Linux kanıtını yalnız `.md` ve bağ haritası dışındaki değişiklik eskitir; bilinmeyen commit'in kanıtı geçmez. Hazırlanamayan konteyner kanıt bırakmaz.
