---
name: rust-backend
description: "Rust servisini uçtan uca kurar: çekirdek yazım, HTTP katmanı, veritabanı erişimi ve test. Yeni endpoint veya migration işi geldiğinde çağrılır."
version: 0.1.0
updated: 2026-11-15
---

# Rust Backend Ekibi

> Şablon: `templates/team.md` · Üretim: `node scripts/kit.mjs new-team` · Üyeler: `node scripts/kit.mjs new-skill --team <bu-team>`

## 1. Misyon
<!-- @id:MISSION @required:true -->
Tek bir Rust servisini üretime hazır hale getirir: veri modeli → repository/migration → HTTP katmanı → testler.
Her adımın çıktısı bir sonrakinin girdisidir; bu yüzden tek skill yerine ekip kullanılır.
<!-- @end -->

## 2. Ne zaman çağrılır
<!-- @id:WHEN @required:true -->
- Yeni endpoint ve sorgu aynı dilimde geliyorsa
- Migration ile API değişikliği birlikte yapılacaksa
- Bir PR hem DB hem HTTP katmanına dokunuyorsa
<!-- @end -->

## 3. Üyeler

| Üye | Skill yolu | Çıktısı |
|---|---|---|
<!-- @id:MEMBERS @required:true -->
| rust-core | `skills/rust-core/SKILL.md` | Veri modeli + tipli hata + clippy temizliği |
| rust-db | `skills/rust-db/SKILL.md` | `migrations/*.sql` + repository fonksiyonları |
| rust-api | `skills/rust-api/SKILL.md` | Router + handler + DTO + hata eşlemesi |
| rust-testing | `skills/rust-testing/SKILL.md` | AC→test eşlemesi + fixture'lar |
<!-- @end -->

## 4. Devir teslim (handoff)
<!-- @id:HANDOFF @required:true -->
1. **rust-core → rust-db:** tipler + hata tipi (`AppError`) hazır olmadan repository yazılmaz.
2. **rust-db → rust-api:** migration ve repository imzaları devredilir; şema değişikliği yoksa API başlamaz.
3. **rust-api → rust-testing:** endpoint sözleşmesi + AC listesi devredilir (AC'siz endpoint devredilmez).
4. **rust-testing → kullanıcı:** AC→test eşlemesi ve `cargo test` çıktısı.
<!-- @end -->

## 5. Kalite kapıları
<!-- @id:GATES @required:true -->
- Kapı 1 (çekirdek): `cargo clippy -- -D warnings` → temiz
- Kapı 2 (DB): `sqlx migrate run` → migration uygulandı; `EXPLAIN ANALYZE` → plan çıktısı kayıtlı
- Kapı 3 (test): `cargo test` → yeşil, her AC'nin testi var
- Kapı 4 (kit): `node scripts/kit.mjs verify` → 0 FAIL
<!-- @end -->

## 6. Eskalasyon
<!-- @id:ESCALATION @required:false -->
- Şema değişikliği geri alınamaz (kolon silme, tip daraltma) → önce kullanıcıya sor
- Kapsam değişikliği: PRD'de olmayan endpoint
- Yalnızca kullanıcının bilebileceği bilgi (veri hacmi, SLA)
<!-- @end -->
