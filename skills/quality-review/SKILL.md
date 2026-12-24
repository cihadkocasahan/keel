---
name: quality-review
description: "Üretilen artefaktın türüne (skill, ekip, şablon+şema, spec, alt dilim, PRD, ADR, araştırma, proje/Keel) göre kalite profilini seçer; makine kapılarını çalıştırır ve lens'li bulgu raporuyla geçti/koşullu/red kararı verir; devir öncesi kullanılır."
metadata:
  version: 0.2.0
  updated: 2026-12-12
  based_on: audit-triage, keel-akis
---

# Kalite Kontrol — türe göre denetim

> Orkestratör: `skills/keel-akis/SKILL.md`. Komutlar tek dilde: `node scripts/keel.mjs …`.

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Bir artefakt devredilmeden önce (skill, spec, tasks, şablon, ADR, rapor)
- Ekip kapısında devir kabulü
- Yeni skill/şablon üretildikten sonra
- "Bu iyi mi?" sorusuna kanıtlı cevap gerektiğinde
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Artefakt yolu ve türü (frontmatter, şema, klasör)
- `.agents/rules/audit.rules` (makine kuralları)
- Şablon ve şema (parite ölçütü): projede `.agents/templates/` + `.agents/schemas/`
- Ekip kapıları ve devir sözleşmesi (`teams/<ekip>/TEAM.md` varsa)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Türü belirle (hangisi varsa): `skills/*/SKILL.md` → skill, `teams/*/TEAM.md` → ekip, şablon `.md` + şema `.json` → şablon, `specs/*/spec.md` → spec, `specs/*/tasks.md` → alt dilim, `docs/prd.md` → PRD, `docs/adr/*.md` → ADR, `research/*.md` → araştırma, `agent.config.json` → proje/Keel.
2. Tür profilini seç ve zorunlu alan listesini yaz.
3. Makine kapılarını çalıştır: `node scripts/keel.mjs verify --strict` (0 FAIL/0 WARN), `node scripts/keel.mjs index --check` (0), `node scripts/keel.mjs doc-check --strict` (0).
4. Tür-özel makine kontrolü: skill → frontmatter (`name`, `description` 30–500 karakter) + zorunlu bloklar dolu; şablon → şablon/şema paritesi; ekip → kapı komutları; spec → her AC'de komut; tasks → her AC bir alt dilimde.
5. Ürün davranışı değiştiyse `.agents/workflows/lifecycle.md` içindeki Ürün kabulü ölçütünü uygula. Repo denetimi, derleme ve ürün kabulü kanıtlarını ayrı değerlendir. Çalıştırılmayan zorunlu senaryoyu açık bırak. Proje profili varsa aynı revizyonun Review veya Release kaydını `node scripts/keel.mjs project-workflow verify` ile denetle.
6. Bulguyu biçimde yaz: `[FAIL|WARN|OK] <lens> — <dosya:satır> — tek cümle kanıt`. Lens: eksiksizlik, ölçülebilirlik, çelişki, kapsam, izlenebilirlik. Lens'siz satır geçersiz.
7. Karar ver: geçti (FAIL 0) / koşullu (yalnız WARN, gerekçeli) / red (FAIL var, tek cümle neden).
8. Sonucu devret: bulgular + karar; FAIL varsa `audit-triage`a yönlendir, yoksa devir sözleşmesine yaz.
9. Tekrarlanan sapmada kanıtı ve etkilenen giriş yolunu bul; düzeltmenin kural, skill veya doğrulama adımı olarak nereye ait olduğunu gerekçelendir (gerekiyorsa `skill-uretici`).
<!-- @profile:full -->
10. Keel kökünde, kopya işiyse: `node scripts/keel.mjs sync --dry-run` (0). Hat düzeyinde olgunlaşma: `node scripts/keel.mjs flow-converge --runs 3 --require-green 2` → exit 0 olmadan hat olgun deme; exit 2 (aynı hata tekrarı) ise kaynağı düzelt, tur sayısını artırma.
<!-- @end-profile -->
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Bulgu tablosu (lens + dosya:satır + kanıt)
- Karar: geçti / koşullu / red + tek cümle gerekçe
- Çalıştırılan kapıların çıkış kodları
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Tür doğru belirlendi (yol + frontmatter/şema)
- [ ] Tür profilinin zorunlu alanları kontrol edildi
- [ ] `verify --strict`, `index --check`, `doc-check --strict` çalıştırıldı
- [ ] Her bulgu lens + dosya:satır + kanıt taşıyor
- [ ] Sıfır bulgu geçerli sonuç olarak yazıldı (şişirme yok)
- [ ] Karar tek cümleyle gerekçeli
- [ ] FAIL varsa `audit-triage`a yönlendirildi
- [ ] Olması gerekip hiç olmayan ne var (`yetenek bosluk`, atlanan adım, eksik test)?
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Türe bakmadan tek tip kontrol listesi uygulamak
- Kanıtsız "iyi görünüyor" demek
- Sıfır bulguyu "yetersiz denetim" sayıp bulgu uydurmak
- FAIL varken "koşullu geçti" demek
- Yalnız makine kapılarına bakmak (ölçülemeyen ama kritik eksik: kapsam dışı, geri alma)
<!-- @end -->

## 7. Referanslar
<!-- @id:REFS @required:false -->
- `.agents/rules/audit.rules`
- `skills/audit-triage/SKILL.md`
<!-- @profile:full -->
- `docs/adr/0010-ekip-tasarimi.md` — bulgu biçimi, son durum kanıtı
- `teams/keel-gelistirme/TEAM.md` — kapılar ve devir sözleşmesi
<!-- @end-profile -->
<!-- @end -->
