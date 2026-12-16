---
name: spec-yazimi
description: "PRD'deki bir maddeyi uygulanabilir teknik spec'e çevirir; kabul kriterleri ve test planı üretir. Bir FR uygulanmaya hazırlanırken veya 'spec yaz' denildiğinde kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-11-15
---

# Spec Yazımı

> Şablon: `templates/skill.md` · Üretim: `node scripts/kit.mjs new-skill` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Kullanıcı "şu FR için spec yaz" dediğinde
- Bir PRD maddesi uygulanmaya hazırlanırken
- `docs/prd.md` güncellendiğinde ve kabul kriterleri eksikse
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `docs/prd.md` (zorunlu) — ilgili `FR-NN` ve bağlı `NFR-NN`
- Mevcut kod işaretleri: hangi dosya/sınıf dokunulacak
- Varsa önceki `docs/spec.md` (üzerine yazılır; arşiv için `specs/NNN-slug/`)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. PRD'den ilgili FR'yi ve bağlı NFR'leri çıkar; PRD'de olmayan hiçbir şeyi ekleme.
2. Davranışı girdi → işlem → çıktı olarak yaz; her adım tek fiil.
3. Her FR için en az bir `AC-NN` üret; her AC tek cümle ve ölçülebilir olsun.
4. Her AC'ye tek doğrulama yolu bağla (test, komut çıktısı veya örnek).
5. `node scripts/kit.mjs ask spec` ile cevapla, `node scripts/kit.mjs fill spec` ile üret.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- `docs/spec.md` — davranış, AC listesi, test planı, geri alma
- `.answers/spec.json` — sonraki revizyonların girdisi
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Her FR en az bir AC'ye bağlı
- [ ] Her AC'nin tek bir doğrulama yolu var
- [ ] Spec'te PRD dışı gereksinim yok
- [ ] `node scripts/kit.mjs verify` → 0 FAIL
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- PRD'de olmayan davranış eklemek (kapsam kayması)
- "Hızlı olsun", "uygun şekilde" gibi ölçüsüz kriter yazmak
- Şablonu atlayıp serbest metin spec üretmek (AGENTS.md R1 ihlali)
<!-- @end -->

## 7. Referanslar
<!-- @id:REFS @required:false -->
- `templates/spec.md`
- `.agents/schemas/spec.json`
- `.agents/personas/analyst.md`
<!-- @end -->
