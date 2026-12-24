---
name: test-gudumlu-gelistirme
description: "Herhangi bir mantık yazarken, hata düzeltirken veya davranış değiştirirken kullanılır; kırmızı-yeşil-düzenle döngüsüyle önce başarısız testi yazar, sonra kodu değiştirir."
metadata:
  version: 1.0.0
  updated: 2026-12-21
  based_on: addyosmani/agent-skills test-driven-development (MIT)
---

# Test Güdümlü Geliştirme

> Şablon: `templates/skill.md` · Kaynak: addyosmani/agent-skills `test-driven-development` (MIT, Addy Osmani) — Türkçeye uyarlanmış ve Keel formatına dökülmüş sürüm.

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Yeni mantık/davranış implemente ederken
- Herhangi bir hatayı düzeltirken (Kanıtlama Deseni)
- Mevcut işlevselliği değiştirirken, edge-case eklerken, davranışı bozabilecek her değişiklikte
- "Testleri şunu ekle", "şu fonksiyondaki hatayı düzelt" denildiğinde — istek testten bahsetmese ve cevap kodu okuyunca bariz görünse bile
- Kullanılmadığı durum: saf yapılandırma, dokümantasyon veya davranış etkisi olmayan statik içerik değişiklikleri
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Değişecek davranışın tanımı (istek, hata raporu, spec maddesi)
- Reponun test altyapısı: `package.json`, `Cargo.toml`, `pyproject.toml`, `go.mod`, `pom.xml`, `Makefile` — ve README/CI'daki gerçek komutlar
- Mevcut test konvansiyonları: testler nerede, nasıl adlandırılıyor, komşu testler hangi deseni izliyor
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
**0. Önce stack'i keşfet:** TDD döngüsü evrensel, komutlar değil. İlk testten önce bu reponun nasıl test ettiğini bul: dil/build sistemi, repo-içi sarmalayıcılar (`./gradlew`, `make test` — global araç yerine), test framework'ü ve tek odaklı test vs tüm paket komutu, CI'ın merge'i kapatan komutları. Döngüde odaklı testi, bitirmeden önce tam paketi reponun kendi komutuyla koş. `npm test` varsayma.

**Döngü — KIRMIZI → YEŞİL → DÜZENLE:**

1. **KIRMIZI:** Davranışı kanıtlayan testi ÖNCE yaz. Hemen geçmemeli — ilk koşuda geçen test hiçbir şey kanıtlamaz.
2. **YEŞİL:** Testi geçiren EN AZ kodu yaz. Abartma, tek değişken.
3. **DÜZENLE:** Testler yeşilken davranışı bozmadan iyileştir (ortak mantık çıkar, adlandır, tekrar kaldır); her adımda testi tekrar koş.

**Hata düzeltme — Kanıtlama Deseni:**
1. Hata raporu gelir → düzeltmeye kalkma; hatayı gösteren testi yaz.
2. Test KIRMIZI yanar (hata teyit) → düzeltmeyi uygula → test YEŞİL yanar → tam paketi koş (regresyon yok).

**İyi test kuralları:**
- **Durumu test et, etkileşimi değil:** çıktıyı/sonucu doğrula; hangi metodun çağrıldığını değil. İç yapıya bağlı testler refactor'da kırılır.
- **Testte DRY değil DAMP:** her test kendi başına okunabilir bir hikâye olsun; tekrar kabul edilebilir.
- **Mock yerine gerçek:** tercih sırası gerçek implementasyon > fake (bellek içi) > stub > mock. Mock yalnız gerçek bağımlılık yavaş/non-deterministik yan etkilüyse (harici API, e-posta). Çökme/rollback davranışında gerçek sınırı kullan.
- **Arrange-Act-Assert:** senaryo → eylem → sonuç.
- **Kavram başına tek iddia;** test adı spesifikasyon gibi okunsun ("boş başlığı reddeder", "tamamlanınca completedAt yazar" — "works", "test 3" değil).

**Test piramidi:** ~%80 birim (hızlı, izole), ~%15 entegrasyon (sınırlar), ~%5 E2E (kritik akışlar). Boyut: küçük = tek süreç, I/O yok, milisaniye; orta = localhost, saniye; büyük = harici servis, dakika. Karar: yan etkisiz saf mantık → birim; sınır geçiyor mu (API/DB/dosya) → entegrasyon; uçtan uca kritik akış → E2E (az tut).
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Her yeni davranış için karşılık gelen test (davranışın kanıtı)
- Hata düzeltmelerinde önce KIRMIZI yanan yeniden-üretim testi
- Tam paket koşusunun temiz çıktısı (reponun kendi komutuyla)
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Her yeni davranışın testi var ve adı davranışı anlatıyor
- [ ] Tam paket reponun kendi komutuyla koşuldu ve geçti
- [ ] Hata düzeltmesinde yeniden-üretim testi düzeltmeden önce KIRMIZI yandı
- [ ] Atlama/disabled test yok; kapsam azalmadı (izleniyorsa)
- [ ] Testler davranışı doğruluyor, implementasyon detayını değil
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- "Önce kodu yazıp sonra test ederim" — sonra yazılan test implementasyonu test eder, davranışı değil
- "Çok basit, test gerekmez" — basit kod karmaşıklaşır; test beklenen davranışı belgeler
- Framework'ün kendi davranışını test etmek (zaman kaybı)
- Snapshot'ları denetimsiz şişirmek
- Test izolasyonu olmadan: tek tek geçip birlikte kırılan testler
- Aynı test komutunu arada kod değişikliği olmadan tekrar koşmak
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
1. addyosmani/agent-skills `test-driven-development` (MIT) — döngü, Kanıtlama Deseni, piramit, DAMP/mock kuralları, rasyonalizasyon tablosu
2. Keel `systematik-hata-ayiklama` — hata tarafında Faz 4'ün test adımı buraya bağlanır
3. Stack skill'leri (`rust-testing`, `python-core` vb.) — dile özgü test komutları ve araçlar
<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
- `skills/sistematik-hata-ayiklama/SKILL.md`
- Kaynak depo: https://github.com/addyosmani/agent-skills (MIT)
<!-- @end -->
