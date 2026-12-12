# ADR 0007 — Zorunlu blok ve kopya farkı denetiminin sıkılaştırılması

- **Tarih:** 2026-11-16
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Dış tarama (research/2026-11-16-uretim-motorlari.md) iki denetim boşluğu gösterdi. (1) `@required:true` anchor bloğunun gövdesi boş kalsa bile verify FAIL vermiyordu: kural yalnız `{{ANS:` ve doldurulacak metnini arıyor, cevap `""` geldiğinde fill bloğu boş bırakıyor ve doküman 'dolu' görünüyordu. (2) `sync-kit -DryRun` fark olsa da exit 0 dönüyordu; bu yüzden CI'da 'kopyalar geride mi' kapısı olarak kullanılamıyordu. Emsal araçlar bunu tam tersi yapıyor: cruft `check` geride projede exit 1, copier `check-update` güncelleme varsa exit 2 veriyor.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
İki denetim sıkılaştırılır. (a) Yeni kural R19 `required-blocks`: `docs/`, `specs/` ve kök `CONTEXT.md` içindeki `@required:true` blokların gövdesi boşsa FAIL. Tarama kod span'lerini atlar, böylece kural metnindeki örnek anchor yanlış pozitif üretmez. (b) `sync-kit -DryRun` artık CI kapısıdır: `0` kopyalar güncel, `2` fark var, `1` kök verify kırmızı. Gerçek taşıma (`-DryRun` olmadan) davranışı değişmez.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
1) Boş cevabı `ask.ps1` içinde reddetmek: yalnız soru-cevap anını korur; elle düzenlenen `.answers/*.json` veya `-NonInteractive` tohum dosyası boş değerle gelebilir, üretilmiş doküman denetimsiz kalır. 2) `verify -Strict` ile WARN'a bağlamak: boş zorunlu blok 'uyarı' değil sözleşme ihlalidir; CI'da -Strict unutulursa sessiz geçer. 3) Ayrı bir `check` komutu yazmak: ikinci bir doğrulama yolu drift üretir; mevcut `verify` zaten tek kapı. 4) Dry-run için ayrı `-Check` anahtarı: aynı işi iki anahtara bölmek yerine `-DryRun`'ın kendisi kapı yapıldı.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
Olumlu: boş zorunlu blok artık üretimde yakalanıyor (test: boş `DONE` bloğu → `[FAIL] R19`); CI'da `sync-kit -DryRun` tek satırla drift kapısı oldu (fark varken exit 2, güncelken 0 ölçüldü). Olumsuz: `@required:true` bloğu bilinçli boş bırakmak isteyen şablon yazarı artık `@required:false` kullanmak zorunda; `-DryRun` çağıran mevcut scriptler exit kodunu kontrol etmiyorsa davranış değişikliği görmez, kontrol ediyorsa 2'yi 'hata' sayabilir. Geri dönüş maliyeti düşük: R19 satırı audit.rules'tan silinir, dry-run bloğu eski hâline alınır.
<!-- @end -->
