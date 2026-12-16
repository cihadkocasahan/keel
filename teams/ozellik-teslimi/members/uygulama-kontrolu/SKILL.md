---
name: uygulama-kontrolu
description: "Spec'e göre yazılan değişikliği bağımsız denetler: AC kapsaması, test kanıtı, sözleşme ihlali. Kod incelemesi veya 'bu iş bitti mi' sorusunda kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-11-15
---

# Uygulama Kontrolü

> Şablon: `templates/skill.md` · Üretim: `node scripts/kit.mjs new-skill` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Bir dilim "bitti" olarak bildirildiğinde
- Kod incelemesi istendiğinde
- `node scripts/kit.mjs verify` FAIL verdiğinde kök nedeni bulmak için
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `docs/spec.md` ve `docs/prd.md`
- Değişen dosyalar (diff)
- Test/komut çıktısı (kanıt olarak)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. `node scripts/kit.mjs verify` çalıştır; sonucu kendi bulgularından ayrı raporla.
2. Her AC'yi tek tek kanıtla eşleştir; kanıt yoksa `[FAIL]`.
3. Sözleşme ihlali tara: anchor silinmiş mi, placeholder kalmış mı, dil kuralı bozulmuş mu.
4. Yetki sınırı ihlali ara (reviewer kod yazmamalı, builder spec değiştirmemeli).
5. Bulguları `[FAIL]` / `[WARN]` / `[OK]` olarak, dosya + satır kanıtıyla yaz.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Bulgu listesi — her satır: seviye, kanıt (dosya:satır), tek cümlelik düzeltme
- `docs/handoff.md` → 'Yarım kalan' ve 'Sıradaki komut' güncellemesi
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Her bulgu kanıtlı (dosya + satır veya komut çıktısı)
- [ ] Her FAIL için tek cümlelik düzeltme önerisi var
- [ ] Rapor düzeltmeyi kendisi yapmıyor, `builder`'a devrediyor
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Kanıtsız "iyi görünüyor" demek
- Kodu kendisi düzeltmek (düzeltme builder'a döner)
- Üslup tercihini hata olarak raporlamak
<!-- @end -->

## 7. Referanslar
<!-- @id:REFS @required:false -->
- `.agents/personas/reviewer.md`
- `.agents/rules/audit.rules`
- `templates/spec.md`
<!-- @end -->
