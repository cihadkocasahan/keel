---
name: rust-testing
description: "Rust test katmanını kurar: birim, entegrasyon, özellik tabanlı testler ve DB fixture'ları. Yeni davranış test edilirken veya kapsam düşükken kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-11-15
  based_on: rust-core
---

# Rust Testing — test piramidi ve fixture'lar

<!-- @profile:full -->
> Şablon: `templates/skill.md` · Üretim: `node scripts/kit.mjs new-skill` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)
<!-- @end-profile -->

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Yeni davranış/AC test edilirken
- Testler yavaş veya kırılgan olduğunda
- DB'li kod için fixture gerektiğinde
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Varsa `docs/spec.md` AC listesi
- Mevcut test düzeni (`tests/`, `#[cfg(test)]`)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Her AC için tek test yaz; test adı AC numarasını içersin (`ac_02_rejects_negative_qty`).
2. Saf mantık için birim testi; DB/HTTP sınırı için `tests/` altında entegrasyon testi.
3. DB testlerinde `sqlx::test` ile izole şema kullan; testler arası paylaşılan durum bırakma.
4. Sınır durumlarını `proptest` ile tara (sayı aralığı, boş liste, unicode).
5. Hata yollarını da test et: beklenen hata tipi ve mesajı.
6. `cargo test` süresini ölç; 30 sn üstü testi işaretle.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Test dosyaları (`tests/`, modül içi testler)
- Fixture/helper modülü
- Kapsam notu: hangi AC hangi testte
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Her AC'nin testi var
- [ ] Hata yolları test edildi
- [ ] DB testleri izole
- [ ] Test süresi < 30 sn (veya gerekçeli)
- [ ] Flaky test yok
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- AC'siz test yazmak (kapsam ölçülemez)
- Testte üretim verisine dokunmak
- Rastgele sıralı testlere bağımlı olmak
- `sleep` ile bekleyen test
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
1. morganlinton/BeautifulRust — https://github.com/morganlinton/BeautifulRust — test edilmiş clippy yapılandırması ve inceleme skill'i
2. leonardomso/rust-skills — https://github.com/leonardomso/rust-skills — test kategorisi kuralları
3. sqlx docs — https://docs.rs/sqlx — `#[sqlx::test]` fixture'ları
<!-- @end -->
<!-- @profile:full -->
## 8. Referanslar
<!-- @id:REFS @required:false -->
- `templates/spec.md`
- `.agents/personas/reviewer.md`
<!-- @end -->
<!-- @end-profile -->
