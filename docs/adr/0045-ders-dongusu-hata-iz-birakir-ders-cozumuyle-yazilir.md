<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0045 — Ders döngüsü: hata iz bırakır, ders çözümüyle yazılır

- **Tarih:** 2026-12-23
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Bir günde beş hata yaşandı: eski özet, yabancı commit kimliği, aynı saniyede atılan commit, yanlış klasörde çalışan betik, geçici kit yolu. Çözümleri yazıldı ama ders kendiliğinden çıkmadı; çoğunu kullanıcı ya da CI fark etti. Hatadan ders çıkar cümlesi tek başına ajanı bağlamaz.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Ders, çözümüyle birlikte tek deftere yazılır: `.agents/dersler.md` (`kit.mjs ders`).

- **Dört soru:** ne oldu, neden yakalanmadı, ne değişti, kanıtı ne. Çözüm düzeyi sırası otomatik, kapı, uyarı, yazılı kural. Kanıtsız ders kabul edilmez.
- **İz:** kodun görebildiği hata belirtisi ders ister: düzeltilen ya da yeniden açılan talimat, geri alınan commit. Cevap ders ya da gerekçeli `ders yok` olur; cevapsız iz kapanışı ve sürümü durdurur. Denetim `sdlc.ders` anından başlar.
- **Tekrar:** aynı komut üst üste üçüncü kez başarısız olursa uyarı çıkar.
- **Genel ders:** ürün `--keel` ile öneri yazar, kit `ders al` ile ürün izi olmadan alır, kurala dönüşmesini yalnız kullanıcı onaylar.
- **Soru:** commit, kapanış ve inceleme skill'lerinin kontrol listesinde "neyi atladım" satırı vardır; komut bağı bunu ajanın önüne getirir.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **Yalnız skill'e madde yazmak:** ajan atlayabilir.
- **Her hataya kapı koymak:** çok kapı işi yavaşlatır, atlamayı özendirir; bu yüzden düzey seçilir.
- **Ürünün Keel deposuna doğrudan yazması:** proje bilgisi herkese açık depoya sızabilir.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Olumlu: düzeltme ve geri alma cevapsız kalmaz; her kuralın arkasında yaşanmış bir neden durur.
- Olumsuz: kapanışa bir soru daha eklendi.
- Sınır: düzeltme satırı yalnız gün taşır, başlangıç gününde yazılanlar sorulmaz. Kimsenin fark etmediği hatayı kod göremez. Dersin doğru olduğunu kod ölçemez.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
- Q-029, ADR-0036, ADR-0037, ADR-0043
<!-- @end -->
