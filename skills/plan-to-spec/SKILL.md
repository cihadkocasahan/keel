---
name: plan-to-spec
description: "İş planındaki bir dilimi koddan önce uygulanabilir spec'e çevirir: kapsam sınırı, davranış, arayüz sözleşmesi, AC→test eşlemesi ve geri alma ile `specs/NNN-<slug>/spec.md` üretir; dilim uygulanmaya başlamadan önce kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-11-16
  based_on: spec-yazimi (ekip üyesi), coding-work-plan
---

# Plandan Spec — dilim sözleşmesi

> Şablon: `templates/skill.md` · Üretim: `node scripts/keel.mjs new-skill` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- İş planı hazır (dilim listesi) ve sıradaki dilim uygulanacakken
- Bir dilim kod yazılmadan önce sözleşmeye bağlanacaksa
- Aynı dilim iki ajana paralel verilecekse (arayüz önceden sabitlenmeli)
- Mevcut `docs/spec.md` dilimi kapsamıyorsa
- Davranış değişti ve spec revizyonu gerekiyorsa
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Plan: `CONTEXT.md` → "Sıradaki adım" + dilim tablosu
- Dilim story'si: `docs/stories/STORY-00N.md`
- Varsa üst sözleşme: `docs/prd.md` / `docs/spec.md`
- Repo işaretleri: mevcut fonksiyon/endpoint/DTO imzaları, `.agents/rules/terminology.md`
- Kısıtlar: dilimin doğrulama komutu, geri alma yolu
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Dilimi plandan kopyala: numara, tek cümle hedef, bağımlılık. Planda olmayan davranış ekleme.
2. Kapsam içi ve **kapsam dışı** listelerini yaz; dilim sınırını açıkça çiz.
3. Davranışı girdi → işlem → çıktı olarak yaz; hata yollarını ayrı satırda belirt.
4. Arayüz sözleşmesini yaz: fonksiyon/endpoint imzası, DTO alanları + tipleri, hata kodu → durum kodu, sayfalama/limit sınırı.
5. Veri değişikliğini yaz: tablo/kolon/tip, göç adımı ve geri alma (down); yoksa "veri değişikliği yok" yaz.
6. Her kabul kriterini `AC-NN: ölçülebilir koşul (girdi → beklenen)` biçiminde yaz; en az bir hata durumu kriteri ekle.
7. Her AC'yi tek doğrulama yoluna bağla (test adı + komut); dilimin plan doğrulama komutuyla aynı hatta olduğunu kontrol et.
8. Belirsizliği `[?]` ile işaretle; varsayım yazdıysan "varsayım:" etiketi kullan ve `CONTEXT.md` → Açık sorular'a ekle.
9. Spec'i hattan üret: `node scripts/keel.mjs ask spec` → `node scripts/keel.mjs fill spec --answers .answers/spec-<slug>.json --out specs/NNN-<slug>/spec.md`.
10. Kapı: `node scripts/keel.mjs verify` 0 FAIL ve `@required` bloklar dolu; spec durumunu "kabul edildi" yap, revizyon numarasını yaz.
11. Devret: `CONTEXT.md` → "Sıradaki adım" = "spec hazır: specs/NNN-<slug>/spec.md"; story'ye spec bağlantısı ekle. Bağ haritasındaki kimliği klasör adıdır: `SPEC-NNN-<slug>` (`queue link` ve `@id:REFS` bununla bağlar).
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- `specs/NNN-<slug>/spec.md` — davranış, AC listesi, etkilenen dosyalar, test planı, geri alma
- `.answers/spec-<slug>.json` — revizyon girdisi
- AC → test eşlemesi (test planı bölümünde)
- Güncel açık sorular (`CONTEXT.md`)
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Dilim numarası ve plan bağlantısı yazılı
- [ ] Kapsam dışı listesi var
- [ ] Her AC ölçülebilir; en az bir hata durumu kriteri
- [ ] Arayüz imzaları ve hata kodları yazılı
- [ ] Veri değişikliği + geri alma yazılı (ya da "yok")
- [ ] Her AC tek doğrulama yoluna bağlı
- [ ] `[?]` işaretleri `CONTEXT.md` → Açık sorular'a taşındı
- [ ] `node scripts/keel.mjs verify` → 0 FAIL
- [ ] Spec durumu "kabul edildi" ve revizyon notu var
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Planda olmayan davranış eklemek (kapsam kayması)
- Spec'i koddan sonra yazmak (sonradan gerekçelendirme)
- Ölçüsüz kriter yazmak ("hızlı", "uygun", "çalışmalı")
- Arayüzü belirsiz bırakıp kararı uygulama anına ertelemek
- Test planını AC'lerden kopuk yazmak
- Şablonu atlayıp serbest metin spec üretmek (R1)
- Aynı dilim için ikinci spec dosyası açmak (revizyon yerine yeni dosya)
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
1. Keel'in `spec-yazimi` skill'i (teams/ozellik-teslimi) — PRD→spec akışı; bu skill aynı hattı plan dilimine uygular
2. `templates/spec.md` + `.agents/schemas/spec.json` — zorunlu bölümler ve çıktı yolu
3. github/spec-Keel — https://github.com/github/spec-Keel — spec şablonu ve `[NEEDS CLARIFICATION]` işareti
4. OpenSpec — https://github.com/Fission-AI/OpenSpec — proposal/spec ayrımı ve değişiklik yaşam döngüsü

<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
- `templates/spec.md` · `.agents/schemas/spec.json`
- `skills/coding-work-plan/SKILL.md`
- `templates/story.md`
<!-- @end -->
