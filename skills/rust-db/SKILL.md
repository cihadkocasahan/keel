---
name: rust-db
description: "sqlx ile PostgreSQL erişimini kurar: migration, transaction sınırı, bağlantı havuzu, N+1 önleme. Veritabanı işi yazılırken veya yavaş sorgu incelenirken kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-11-15
  based_on: rust-core
---

# Rust DB — sqlx/PostgreSQL erişim katmanı

<!-- @profile:full -->
> Şablon: `templates/skill.md` · Üretim: `node scripts/kit.mjs new-skill` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)
<!-- @end-profile -->

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Yeni tablo/sorgu/migration eklenirken
- Transaction sınırı tasarlanırken
- Yavaş sorgu veya N+1 şüphesi olduğunda
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Şema (`migrations/`)
- Sorgu ihtiyacı + beklenen hacim
- `DATABASE_URL` (sır olarak env'de)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Migration'ı yaz (`sqlx migrate add`); geri alma yolu yoksa gerekçesini not et.
2. Sorguyu `sqlx::query!` / `query_as!` ile derleme zamanında doğrula (offline mode CI'da).
3. Transaction sınırını iş kuralına göre çiz: tek iş = tek transaction; dış servis çağrısını transaction içine alma.
4. Havuz ayarını yaz (`max_connections`, `acquire_timeout`); uzun süren işi havuzdan ayır.
5. N+1 tara: döngü içinde sorgu varsa JOIN veya `WHERE id = ANY($1)` ile topla.
6. İndeks ihtiyacını `EXPLAIN ANALYZE` ile kanıtla, tahminle ekleme.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- `migrations/*.sql`
- Repository fonksiyonları (tipli satır struct'ları)
- `EXPLAIN ANALYZE` çıktısı (kanıt)
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Sorgular derleme zamanında doğrulanıyor
- [ ] Transaction sınırı tek iş kuralına uyuyor
- [ ] Havuz `max_connections` + `acquire_timeout` ayarlı
- [ ] N+1 yok (döngü içinde sorgu yok)
- [ ] Sırlar env'de, kodda değil
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Döngü içinde sorgu (N+1)
- Transaction içinde HTTP çağrısı
- `SELECT *` ile gereksiz kolon çekmek
- Migration'ı üretimde elle düzeltmek
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
1. leonardomso/rust-skills — https://github.com/leonardomso/rust-skills — async/DB kategorileri
2. Newmcpe/rust-coding-skill — https://github.com/Newmcpe/rust-coding-skill — async'te bloklama yasağı
3. sqlx docs — https://docs.rs/sqlx — `query!`, pool ve offline mode
4. clippy lint listesi — https://rust-lang.github.io/rust-clippy/master/ — `await_holding_lock`, `blocking` lintleri
<!-- @end -->
<!-- @profile:full -->
## 8. Referanslar
<!-- @id:REFS @required:false -->
- `templates/spec.md`
- `.agents/rules/terminology.md`
<!-- @end -->
<!-- @end-profile -->
