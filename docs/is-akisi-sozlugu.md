# İş akışı sözlüğü

Ajana kısa ve net iş vermek için kullanılan sözler. "Böyle isteyin" sütunu doğrudan yazılabilir.

## Geriye bakma

| Terim | Ne yapar | Böyle isteyin |
|---|---|---|
| Retrospektif | Yapılan işte eksiği, çelişkiyi, dersi bulur | "Son iki günün retrospektifini yap" |
| Post-mortem | Bir arızanın nedenini ve tekrarını önleyecek işi yazar | "Dünkü kesinti için post-mortem yaz" |
| Kök neden analizi | Belirtiyi değil nedeni bulur | "Düzeltmeden önce kök nedenini bul" |
| Denetim (audit) | Bir kurala uyumu baştan sona kontrol eder | "Bütün ekranları erişilebilirlik için denetle" |
| Fark analizi (gap analysis) | Hedef ile bugünkü durumu karşılaştırır | "Plan ile mockup arasında fark analizi yap" |

## İleriye bakma

| Terim | Ne yapar | Böyle isteyin |
|---|---|---|
| Pre-mortem | "Bu iş başarısız oldu" deyip nedenlerini baştan arar | "Yayından önce pre-mortem yap" |
| Deneme (spike) | Kısa süreli, atılacak kodla bir soruyu cevaplar | "Bunun için bir spike yap, ürüne ekleme" |
| Kavram kanıtı (PoC) | Fikrin yapılabildiğini gösterir | "Önce tek istemcide PoC" |
| İnce dikey dilim | Ekrandan veriye küçük ama çalışan bir parça kurar | "Tek akışı uçtan uca ince dilim olarak yap" |
| Etki analizi | Değişikliğin nerelere dokunacağını çıkarır | "Değiştirmeden önce etki analizi" |

## Var olanı değiştirme

| Terim | Ne yapar | Böyle isteyin |
|---|---|---|
| Retrofit | Var olana sonradan alınan kararı ekler | "Yeni kuralı eski ekranlara retrofit et" |
| Backfill | Eski kayıtları yeni alana göre doldurur | "Eski cihazlar için ortam kaydını backfill et" |
| Refactor | Davranışı değiştirmeden kodu düzenler | "Davranış aynı kalsın, refactor et" |
| Geçiş (migration) | Veriyi ya da sistemi yeni yapıya taşır | "Geri dönüşü olan bir geçiş planla" |
| Eşitleme (parity) | İki yüzeyi aynı duruma getirir | "Mobil ile masaüstünü eşitle" |
| Kullanımdan kaldırma (deprecation) | Eskiyi haber vererek, süreyle kaldırır | "Eski ucu deprecate et, hemen silme" |

## Yayına alma

| Terim | Ne yapar | Böyle isteyin |
|---|---|---|
| Kuru çalıştırma (dry run) | Ne olacağını gösterir, değiştirmez | "Önce dry run göster" |
| Duman testi (smoke test) | Ana yolların çalıştığına hızlıca bakar | "Kurunca smoke test yap" |
| Gerileme testi (regression) | Eskiden çalışanın bozulmadığını doğrular | "Regression testini de çalıştır" |
| Özellik anahtarı (feature flag) | Özelliği kapalı yayınlar, sonra açar | "Beta anahtarının arkasına koy" |
| Kademeli yayın (canary) | Önce az kişiye açar | "Önce yüzde 5'e aç" |
| Geri alma (rollback) | Önceki sürüme döner | "Rollback adımını da yaz" |

## Sınır koyma

| Terim | Ne yapar | Böyle isteyin |
|---|---|---|
| Kabul ölçütü | İşin ne zaman bitmiş sayılacağını söyler | "Önce kabul ölçütlerini yaz" |
| Kapsam dışı | Dokunulmayacak yeri belirler | "Ödeme kapsam dışı" |
| Kapsam dondurma (freeze) | Yeni istek almadan elde olanı bitirir | "Kapsamı dondur, kalanları bitir" |
| Sıra temizliği (backlog grooming) | Kuyruğu birleştirir, eskiyeni atar, sıralar | "Kuyruğu temizle, ilk beşi öner" |
| Tek kaynak (single source of truth) | Bir bilginin tek yerden gelmesini sağlar | "Bunu tek kaynağa bağla" |
