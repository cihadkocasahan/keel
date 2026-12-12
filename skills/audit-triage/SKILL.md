---
name: audit-triage
description: "`verify.ps1` FAIL/WARN çıktısını kök nedene indirir: kural → dosya → düzeltme sırası çıkarır, düzeltmeyi önce kit kökünde yapıp `sync-kit` ile yayar ve `-Strict` 0 olana kadar doğrular; denetim kırmızıyken veya CI kırıldığında kullanılır."
version: 0.1.0
updated: 2026-11-16
based_on: kit-yonetimi
---

# Denetim Triyajı — kırmızıyı kök nedene indirme

> Şablon: `templates/skill.md` · Üretim: `scripts/new-skill.ps1` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- `verify.ps1` FAIL verdiğinde
- WARN biriktiğinde ("hangi uyarı önemli")
- CI kırmızı olduğunda
- Yeni kural eklendikten sonra kopyalar kırmızıya döndüğünde
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `verify.ps1` çıktısı (kural kimliği + dosya)
- `.agents/rules/audit.rules` (kuralın tanımı ve argümanları)
- `git status` / `git diff --stat` (son değişen dosyalar)
- Kopya kartları (`agent.config.json` sürümleri)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Çıktıyı kurala göre grupla (R01–R22) ve her kural için dosya sayısını yaz.
2. İlk düzeltilecek kuralı seç: en çok dosyayı etkileyen kural, en erken kuraldan önce gelir.
3. Kök nedeni ayır: içerik hatası mı, kural hatası mı, kopya geriliği mi (kit kökü vs kopya).
4. Düzeltmeyi **kit kökünde** yap; kopyada tek tek düzeltme yapma.
5. Kural yanlışsa kuralı düzelt (`.agents/rules/audit.rules` + `scripts/verify.ps1`) ve gerekçeyi ADR/CHANGELOG'a yaz.
6. `scripts/sync-kit.ps1` ile yay; her kopyada verify çıktısını oku.
7. `verify.ps1 -Strict` 0 FAIL / 0 WARN olana kadar tekrarla; kapanmayan WARN için gerekçe yaz.
8. `scripts/index.ps1` çalıştır ve `-Check` 0 olduğunu doğrula.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Triyaj tablosu: kural → dosya sayısı → kök neden → düzeltme
- Yeşil `verify -Strict` çıktısı
- Gerekçeli WARN listesi (kaldıysa)
- Güncel `INDEX.md`
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Her FAIL bir kök nedene bağlandı
- [ ] Düzeltme kit kökünde yapıldı
- [ ] Kopyalar `sync-kit` ile tazelendi
- [ ] `verify -Strict` → 0 FAIL / 0 WARN
- [ ] `index.ps1 -Check` → 0
- [ ] Kural değiştiyse ADR/CHANGELOG kaydı var
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Kuralı silerek veya severity'yi düşürerek çıktıyı susturmak
- Kopyada düzeltip kiti atlamak
- FAIL'i WARN'a çevirip kapatmak
- Kök neden dururken dosya dosya yamamak
- Yeni kural ekleyip kopyaları sync etmemek
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
1. `.agents/rules/audit.rules` + `scripts/verify.ps1` — kural motoru
2. `docs/adr/0007-denetim-sikilastirma.md` — R19/R20 ve dry-run exit kodları
3. cruft — https://cruft.github.io/cruft/ — "geride kaldın" için exit kodu disiplini
4. github/spec-kit — https://github.com/github/spec-kit — zorunlu bölüm denetimi yaklaşımı
<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
- `.agents/rules/audit.rules`
- `scripts/verify.ps1`
- `scripts/sync-kit.ps1`
<!-- @end -->
