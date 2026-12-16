---
name: template-designer
description: "Yeni doküman tipini designer brifiyle tasarlar: `designer/briefs/<id>.json` yazar, `node scripts/kit.mjs new-template` ile `templates/<id>.md` + `.agents/schemas/<id>.json` üretir ve R14 paritesini doğrular; yeni doküman tipi veya şema değişikliği gerektiğinde kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-11-16
  based_on: kit-yonetimi, designer/DESIGNER.md
---

# Şablon Tasarımcısı — brif → şablon + şema

> Şablon: `templates/skill.md` · Üretim: `node scripts/kit.mjs new-skill` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Yeni bir doküman tipi gerektiğinde ("bana X şablonu lazım")
- Mevcut şablon bir bölümü karşılamıyorsa
- Şablon ile şema ayrıştığında (R14 uyarısı)
- Mevcut brifi güncelleyip `--force` ile yeniden üretmek gerektiğinde
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `designer/DESIGNER.md` (7 tasarım kuralı + brif formatı)
- Mevcut `templates/` + `.agents/schemas/` (çakışma kontrolü)
- Hedef dokümanın gerçek bir örneği veya alan listesi
- `.agents/rules/terminology.md` (bölüm adları resmî terim olsun)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. İhtiyacı tek cümleye indir ve doküman sahibini yaz (kim doldurur, kim okur).
2. Bölümleri 5–9 arasında tut; her bölüm tek soruya karşılık gelsin, aynı bilgiyi iki bölümde sorma.
3. `required` yalnız doğrulanabilir bölümlerde `true` olsun; "iyi yazılmış olsun" doğrulanamaz.
4. Anchor adlarını BÜYÜK_HARF ve kısa tut; meta alanları satır içi (`{{ANS:...}}`) planla.
5. Brifi `designer/briefs/<id>.json` olarak yaz (id kebab-case, output `docs/` altında).
6. `node scripts/kit.mjs new-template designer/briefs/<id>.json` çalıştır; tasarım kapısı reddederse brifi düzelt (id/anchor/bölüm sayısı).
7. Pariteyi doğrula: `node scripts/kit.mjs verify` → 0 FAIL; şemasız zorunlu blok kalmamalı (R14).
8. `designer/DESIGNER.md` §5 tablosuna yeni satır ekle.
9. Örnek üretim yap: `node scripts/kit.mjs ask <id> --non-interactive` + `node scripts/kit.mjs fill <id> --out docs/_smoke.md` + `node scripts/kit.mjs verify`; sonra `docs/_smoke.md` sil.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- `templates/<id>.md` + `.agents/schemas/<id>.json`
- `designer/briefs/<id>.json` (yeniden üretimin kaynağı)
- `DESIGNER.md` §5 tablo satırı
- Doğrulama çıktısı (R14 + örnek üretim)
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Bölüm sayısı 5–9 arasında
- [ ] Her `required` bölüm makineyle doğrulanabilir
- [ ] Anchor adları tekil ve BÜYÜK_HARF
- [ ] Çıktı yolu `docs/` altında
- [ ] `node scripts/kit.mjs verify` → 0 FAIL (R14 parite)
- [ ] Örnek üretim temiz, deneme dosyası silindi
- [ ] DESIGNER.md tablosu güncel
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- 12 bölümden fazla şablon yazmak (doldurulmaz)
- `required:true` verip doğrulanamaz bölüm istemek
- Şablonu ve şemayı elle yazmak (brif hattını atlamak)
- Şablonu güncelleyip şemayı atlamak (R14 yakalar)
- DESIGNER.md tablosunu güncellemeyi unutmak
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
1. `designer/DESIGNER.md` — 7 tasarım kuralı ve brif formatı
2. `docs/adr/0003-designer-katmani.md` — designer katmanının gerekçesi
3. github/spec-kit — https://github.com/github/spec-kit — şablon seti yaklaşımı
4. Anthropic skill-creator — ilerlemeli açılım ve "gereksiz içerik ekleme" ilkesi
<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
- `designer/DESIGNER.md`
- `templates/skill.md`
- `node scripts/kit.mjs new-template`
<!-- @end -->
