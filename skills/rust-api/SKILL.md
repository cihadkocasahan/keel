---
name: rust-api
description: "axum + tower ile HTTP katmanı kurar: DTO ayrımı, hata→durum kodu eşlemesi, tracing ve sayfalama. Yeni endpoint eklenirken veya API sözleşmesi değişirken kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-11-15
  based_on: rust-core
---

# Rust API — axum/tower servis katmanı

<!-- @profile:full -->
> Şablon: `templates/skill.md` · Üretim: `node scripts/kit.mjs new-skill` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)
<!-- @end-profile -->

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Yeni endpoint/route eklenirken
- API hata gövdesi standartlaştırılırken
- Sayfalama/filtreleme tasarlanırken
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Varsa `docs/spec.md` (endpoint sözleşmesi + AC listesi)
- Mevcut router ve `AppState`
- Hata tipi (`AppError`)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Sözleşmeyi yaz: yol, metot, istek/yanıt DTO, durum kodları, hata gövdeleri.
2. DTO'ları domain tipinden ayır (`serde` + `#[serde(rename_all)]`); domain tipini doğrudan serialize etme.
3. Handler'ı ince tut: doğrulama → servis çağrısı → DTO dönüşümü.
4. `AppError` → `IntoResponse` eşlemesi yaz; 4xx/5xx ayrımını tek yerde tut.
5. `tracing` ile istek kimliği + süre kaydı ekle; kişisel veri loglama.
6. Sayfalama için imleç (cursor) tercih et; `limit` üst sınırı koy.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Router + handler + DTO dosyaları
- `AppError` eşlemesi
- Endpoint sözleşmesi (varsa `docs/spec.md` güncel)
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Bilinmeyen alanlar reddediliyor (`deny_unknown_fields`)
- [ ] Hata gövdesi tek şemada (`code`, `message`, `request_id`)
- [ ] `limit` üst sınırı var
- [ ] PII loglanmıyor
- [ ] AC'ler testli
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Domain tipini doğrudan JSON'a açmak
- Handler içinde iş kuralı yazmak
- 200 ile hata dönmek
- Sınırsız `limit` kabul etmek
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
1. github/awesome-copilot rust.instructions — https://github.com/github/awesome-copilot/blob/main/instructions/rust.instructions.md — modül/hata düzeni
2. Rust API Guidelines — https://rust-lang.github.io/api-guidelines/ — public API ve dokümantasyon kuralları
3. Newmcpe/rust-coding-skill — https://github.com/Newmcpe/rust-coding-skill — tipli hata ve clippy disiplini
<!-- @end -->
<!-- @profile:full -->
## 8. Referanslar
<!-- @id:REFS @required:false -->
- `templates/spec.md`
- `teams/ozellik-teslimi/TEAM.md`
<!-- @end -->
<!-- @end-profile -->
