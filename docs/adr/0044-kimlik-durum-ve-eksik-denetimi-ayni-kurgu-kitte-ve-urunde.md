<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0044 — Kimlik, durum ve eksik denetimi: aynı kurgu kitte ve üründe

- **Tarih:** 2026-12-23
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Kurgu özyinelidir: Keel kendini, ürünler de kendini aynı kurallarla yönetir; Keel'den yeni kit, ondan ürün türeyebilir. Miras dosyalar Keel'i anlattığı için ajan üründe kendini Keel, Keel'de ürün sanabilir. Neyin yapıldığı (günlük iş, yükseltme, ekleme) ölçülmüyordu, kurulum ve yükseltme anları ayrı dosyalardaydı. Keel'in hangi yetenek alanında neyi eksik bıraktığı da ancak konuşulunca ortaya çıkıyordu.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Kimlik, durum ve eksik tek yerden ölçülür; aynı kod kitte ve üründe çalışır.

- **Kimlik** yalnız künyedeki `kind` alanından okunur (`kit` ya da `project`); klasör adından ya da miras dosyadan tahmin edilmez. Miras alınmaz. Köken `parent` alanında durur; kurulum, yükseltme ve `new-kit` yazar.
- **Durum** altı değerden biridir ve künye ile git'ten ölçülür. Açılış raporu kimliği, durumu ve o durumda en kolay karıştırılan kuralı tek satırda yazar. Oturum kaydı durumu ve Keel sürümünü taşır.
- **Zaman çizgisi:** `kit.mjs kimlik` kurulum, yükseltme ve kapıların başladığı anları sıralar. Geçmiş denetimi her kuralın kendi başlangıç anını kullanmayı sürdürür.
- **Eksik denetimi:** her yetenek alanı için üretici, denetim, deneme, taşınma ve araç desteği hücresi ya gerçek bir komutu ya da dosyayı gösterir ya da `yok: <neden>` yazar. Boş hücre ve olmayan dayanak testte kırmızıdır. Ürün tabloyu miras alır, kendi alanının satırını ekler.
- **Gevşetilemeyen üç kural:** sır, commit kimliği ve kullanıcı onayı. Türeyen kit ve ürün bunların kapılarını devralır; üçüncü kuşak testi bunu dener.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **`kind: keel`:** özel ad tür anlatmaz, türeyen kit kendini Keel sanar.
- **Açılışı kit ve ürün için iki komuta ayırmak:** ajan yanlış olanı seçebilir; tek komut nerede olduğunu kendisi yazar.
- **Durumu ajana yazdırmak:** ölçülebilen bilgi beyan edilirse bayatlar.
- **Boşlukların hepsini hemen kapatmak:** çoğu ürünün kendi ihtiyacı; gereksiz üretici kiti ağırlaştırır.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Olumlu: ajan nerede olduğunu ilk satırda görür; yeni alan gerekçesiz boşlukla eklenemez.
- Olumsuz: açılış raporuna bir satır eklendi; tablo elle yazılır.
- Sınır: test dayanağın var olduğunu ölçer, yeterli olduğunu ölçmez. Eski ürünlerde köken ilk yükseltmede yazılır. Gevşetilemez kurallar `--no-verify` ya da ayar dosyası elle değiştirilerek atlanabilir; atlanan commit kapanışta yakalanır.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
- Q-020, ADR-0016, ADR-0040, ADR-0043
<!-- @end -->
