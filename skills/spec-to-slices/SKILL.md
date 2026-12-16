---
name: spec-to-slices
description: "Kabul edilmiş bir spec'i, her biri tek doğrulama komutuyla test edilebilen alt dilimlere böler; AC→alt dilim eşlemesini ve sırayı `specs/NNN-<slug>/tasks.md` olarak üretir, kod yazılmadan önce kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-11-16
  based_on: plan-to-spec, coding-work-plan
---

# Spec'ten Alt Dilim — uygulama kırılımı

> Şablon: `templates/skill.md` · Üretim: `node scripts/kit.mjs new-skill` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Spec kabul edildi ve kod yazılmaya başlanacakken
- Spec tek oturuma sığmıyor, sıra ve kırılım gerekiyorsa
- İki ajan aynı dilimde paralel çalışacaksa
- Tahmin veya ilerleme ölçümü isteniyorsa
- Bir AC'nin hangi dosyada karşılandığı belirsizse
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `specs/NNN-<slug>/spec.md` (kabul edilmiş spec: AC listesi, etkilenen dosyalar, test planı)
- `docs/stories/STORY-00N.md` (dilim bağlamı)
- Repo haritası: mevcut modül/dosya düzeni, derleme durumu
- `.agents/rules/terminology.md` (alt dilim tanımı)
- Doğrulama komutları: test, `node scripts/kit.mjs verify`, derleme
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Spec'i aç; AC listesini ve etkilenen dosyaları çıkar. Spec'te olmayan davranışı kırılıma ekleme.
2. Her AC'yi en az bir alt dilime bağla; bağlanmayan AC varsa kırılım eksiktir, spec'e dön.
3. Alt dilimleri dosya/davranış sınırına göre kes: her alt dilim tek doğrulama komutuyla test edilebilsin.
4. Her alt dilim için yaz: no, dosyalar, değişiklik (tek cümle), doğrulama komutu, boyut (S ≤ yarım gün, M ≤ 2 gün, L = bölünecek), bağımlılık.
5. Sırayı derleme yeşil kalacak şekilde kur: önce tip/model, sonra davranış, sonra uç; kırıcı değişiklik varsa tek alt dilimde topla.
6. Riskleri işaretle (veri göçü, dış servis, eşzamanlılık) ve her risk için geri alma adımını yaz.
7. Kapıları yaz: her alt dilim sonunda `node scripts/kit.mjs verify` + test + commit; kırmızıysa sonraki alt dilime geçilmez.
8. Şablondan üret: `node scripts/kit.mjs ask tasks` → `node scripts/kit.mjs fill tasks --answers .answers/tasks-<slug>.json --out specs/NNN-<slug>/tasks.md`.
9. Kapı: `node scripts/kit.mjs verify` 0 FAIL; AC→alt dilim eşlemesi tam (her AC en az bir satırda).
10. Devret: `CONTEXT.md` → "Sıradaki adım" = ilk alt dilim + komutu; spec ve story'ye tasks bağlantısı ekle.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- `specs/NNN-<slug>/tasks.md` — alt dilim tablosu, sıra/bağımlılık, AC eşlemesi, risk+geri alma
- `.answers/tasks-<slug>.json` — revizyon girdisi
- `CONTEXT.md` → "Sıradaki adım": ilk alt dilim ve doğrulama komutu
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Her AC en az bir alt dilimde karşılanıyor
- [ ] Her alt dilimin tek doğrulama komutu var
- [ ] Her alt dilimde dosya + değişiklik + boyut (S/M/L) yazılı
- [ ] Sıra derlemeyi yeşil tutuyor (kırıcı değişiklik tek alt dilimde)
- [ ] L boyutlu alt dilim yok (ya da bölünememe gerekçesi)
- [ ] Risk + geri alma yazılı
- [ ] `specs/NNN-<slug>/tasks.md` şablondan üretildi (R1)
- [ ] `node scripts/kit.mjs verify` → 0 FAIL
- [ ] `CONTEXT.md` sıradaki adım güncel
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Spec dışına çıkıp yeni davranış eklemek
- AC'siz alt dilim yazmak (izlenemez iş)
- "Test sonra" demek; her alt dilim kendi doğrulamasını taşır
- L alt dilimini bölmeden bırakmak
- Sırayı dosya sırasına göre kurmak (derleme kırılır)
- `tasks.md`'yi elle yazmak (R1 ihlali)
- Aynı AC'yi hiçbir alt dilime bağlamamak
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
1. `templates/tasks.md` + `.agents/schemas/tasks.json` — bu skill için üretilen şablon (5 blok, 4 satır içi)
2. github/spec-kit — https://github.com/github/spec-kit — bağımlılık sıralı iş şablonu
3. OpenSpec — https://github.com/Fission-AI/OpenSpec — tasks/proposal ayrımı
4. Shape Up (Basecamp) — https://basecamp.com/shapeup — küçük partiler, kapsam budama
5. Kitin `plan-to-spec` ve `coding-work-plan` skilleri — dilim → spec → alt dilim zinciri
6. SkillHub kataloğu (yerel) — `spec-kit`, `agent-team-orchestration` — kırılım pratikleri (2026-11-16)
<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
- `templates/tasks.md` · `.agents/schemas/tasks.json`
- `skills/plan-to-spec/SKILL.md`
- `templates/spec.md`
<!-- @end -->
