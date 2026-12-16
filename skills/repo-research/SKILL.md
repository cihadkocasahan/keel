---
name: repo-research
description: "Bir soruyu önce yerel kaynaklarda (repo `research/`, `docs/adr`, git log, SkillHub API, kurulu mağazalar) tarar, yetmezse web'e çıkar ve `research/<tarih>-<konu>.md` raporunu `LOCAL` bölümüyle üretir; karar öncesi araştırma gerektiğinde kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-11-16
  based_on: kit-yonetimi, local-skill-scout
---

# Repo Araştırması — önce yerel, sonra web

> Şablon: `templates/skill.md` · Üretim: `node scripts/kit.mjs new-skill` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Karar öncesi araştırma gerektiğinde ("araştır", "bakalım var mı")
- Yeni özellik/skill fikri geldiğinde
- Dış emsal veya alternatif karşılaştırılacağında
- Bir iddia kanıtlanmadan plana girmek üzereyse
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Araştırma sorusu + hangi kararı etkileyeceği
- Repo: `research/`, `docs/adr`, `CONTEXT.md`, `git log --oneline -20`
- SkillHub (opsiyonel): `$env:SKILLHUB_URL/api/items?q=...`
- Yerel mağazalar: `local-skill-scout` envanteri
- `templates/research.md` + `.agents/schemas/research.json`
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Soruyu tek cümleye indir ve hangi kararı etkilediğini yaz.
2. Yerel tarama 1: repo (`research/`, `docs/adr`, `git log`, `CONTEXT.md`); bulunanı tek satır özetle.
3. Yerel tarama 2: SkillHub (`/api/items?q=...&all=1&size=10`); `has=content` ile tam metinli olanları ayır.
4. Yerel tarama 3: kurulu mağazalar (`local-skill-scout`); sayı + aday listesi.
5. Yerelde yoksa web: önce resmî doküman, sonra topluluk; her iddiaya URL.
6. Çelişkileri yaz: iki taraf + kaynak; veri yoksa "veri yok".
7. Raporu hattan üret: `node scripts/kit.mjs ask research` → `node scripts/kit.mjs fill research --out research/<tarih>-<konu>.md`; `LOCAL` bölümünü doldur.
8. `node scripts/kit.mjs verify` 0 FAIL + `node scripts/kit.mjs index` çalıştır; karar önerisini `CONTEXT.md` → Açık sorular'a bağla.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- `research/<tarih>-<konu>.md` (kaynaklar, bulgular, LOCAL, çelişkiler, karar önerisi)
- Taranan katman listesi (repo / SkillHub / mağaza / web)
- Karar önerisi (tek paragraf) + açık sorular
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Yerel üç katman da tarandı ve raporda yazılı
- [ ] Her iddia kaynaklı (URL veya dosya yolu)
- [ ] Çelişkiler bölümü dolu (yoksa "çelişki yok")
- [ ] Karar önerisi tek paragraf
- [ ] `node scripts/kit.mjs verify` → 0 FAIL, `node scripts/kit.mjs index --check` → 0
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Doğrudan web'e çıkmak (yerel tarama atlanır)
- Kaynaksız iddia yazmak
- Mağaza metnini kopyalamak (lisans riski)
- Karar önerisi olmayan "bilgi toplama" raporu
- Raporda hangi katmanın tarandığını yazmamak
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
1. `templates/research.md` — `@id:SOURCES` + `@id:LOCAL` yapısı
2. `skills/local-skill-scout/SKILL.md` — 1.202 skill / 12 mağaza envanteri
3. SkillHub API (opsiyonel yerel sunucu) — `$env:SKILLHUB_URL/api/openapi.json` — FTS5 + semantik arama
4. github/spec-kit — https://github.com/github/spec-kit — araştırma/plan ayrımı
<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
- `templates/research.md`
- `skills/local-skill-scout/SKILL.md`
- `research/2026-11-16-local-skill-envanteri.md`
<!-- @end -->
