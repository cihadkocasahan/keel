<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0051 — Hazır araçlar isteğe bağlıdır; Keel önerir, kullanıcı seçer

- **Tarih:** 2026-12-23
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Keel bazı ihtiyaçları kendi koduyla karşılıyor, bazılarını hiç karşılamıyor. Kullanıcı hazır araçların değerlendirilmesini istedi: isteğe bağlı olsunlar, öneriyi Keel sunsun, kararı kullanıcı versin.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
`kit.mjs yetenek arac` dokuz ihtiyaç için Keel'in kendi yolunu, önerilen aracı, alternatifi ve lisansı gösterir. Dayanak: `research/2026-12-23-hazir-araclar.md`.

- Seçim: önerilen araç, kullanıcının kendi aracı, `keel` ya da `yok`. Dış aracı yalnız kullanıcı seçer.
- Keel hiçbirini kurmaz ve seçilmemesi kapı doğurmaz.
- Keel'de kalanlar: iş sırası, bellek, sürüm notu; kapılar bunlara bağlı.
- Hazır araç önerilenler: sır taraması (gitleaks), ölü kod (knip, vulture), bağımlılık açığı (osv-scanner).
- MkDocs önerisi `mkdocs<2` ile sınırlandı: 2.0 mevcut siteleri bozuyor.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **Araçları Keel'e bağımlılık yapmak:** tek bağımlılık Node kuralını (ADR 0015) bozar.
- **Her birini kendimiz yazmak:** sır ve açık taraması güncel veri ister, bakımı bize kalır.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Olumlu: öneri gerekçesi ve lisansıyla tek yerde.
- Olumsuz: tablo elle yenilenir; tarihini kendi yazar.
- Sınır: araçlar kurulup karşılaştırmalı denenmedi. Token kazancı iddiaları ölçülmedi.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
- Q-023, ADR-0015, ADR-0040, ADR-0048
<!-- @end -->
