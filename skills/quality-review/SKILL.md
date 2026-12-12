---
name: quality-review
description: "Üretilen artefaktın türüne (skill, ekip, şablon+şema, spec, alt dilim, PRD, ADR, araştırma, proje/kit) göre kalite profilini seçer; makine kapılarını çalıştırır ve lens'li bulgu raporuyla geçti/koşullu/red kararı verir; devir öncesi kullanılır."
version: 0.1.1
updated: 2026-12-05
based_on: audit-triage, kit-yonetimi
---

# Kalite Kontrol — türe göre denetim

> Şablon: `templates/skill.md` · Üretim: `scripts/new-skill.ps1` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Bir artefakt devredilmeden önce (skill, spec, tasks, şablon, ADR, rapor)
- Ekip kapısı 4'te (devir kabulü)
- Yeni skill/şablon üretildikten sonra
- "Bu iyi mi?" sorusuna kanıtlı cevap gerektiğinde
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Artefakt yolu ve türü (frontmatter, şema, klasör)
- `.agents/rules/audit.rules` (R01–R24) + `.agents/rules/skills.rules` (tür)
- `templates/` + `.agents/schemas/` (parite ölçütü)
- `TEAM.md` kapıları ve altı alanlı devir sözleşmesi
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Türü belirle: `skills/*/SKILL.md` → skill, `teams/*/TEAM.md` → ekip, `templates/*.md` → şablon, `specs/*/spec.md` → spec, `specs/*/tasks.md` → alt dilim, `docs/prd.md` → PRD, `docs/adr/*.md` → ADR, `research/*.md` → araştırma, `agent.config.json` → proje/kit.
2. Tür profilini seç (aşağıdaki tablo) ve zorunlu alan listesini yaz.
3. Makine kapılarını çalıştır: `scripts/verify.ps1 -Strict` (0 FAIL/0 WARN), `scripts/index.ps1 -Check` (0); kopya işiyse `scripts/sync-kit.ps1 -DryRun` (0).
4. Tür-özel makine kontrolü: skill → R20 + R24 + 8 blok dolu; şablon → R14 parite; ekip → R23 kapı komutları; spec → her AC'de komut; tasks → her AC bir alt dilimde.
5. Ürün davranışı değiştiyse `.agents/workflows/lifecycle.md` içindeki Ürün kabulü ölçütünü uygula. Repo denetimi, derleme ve ürün kabulü kanıtlarını ayrı değerlendir. Çalıştırılmayan zorunlu senaryoyu açık bırak. Proje profili varsa aynı revizyonun Review veya Release kaydını `scripts/project-workflow.ps1` ile denetle. Bulguları eksiksizlik, ölçülebilirlik, çelişki, kapsam ve izlenebilirlik açısından incele.
6. Bulguyu biçimde yaz: `[FAIL|WARN|OK] <lens> — <dosya:satır> — tek cümle kanıt`. Lens'siz satır geçersiz.
7. Karar ver: geçti (FAIL 0) / koşullu (yalnız WARN, gerekçeli) / red (FAIL var, tek cümle neden).
8. Sonucu devret: bulgular + karar; FAIL varsa `audit-triage`a yönlendir, yoksa devir sözleşmesine yaz.
9. Tekrarlanan sapmada kanıtı ve etkilenen normal giriş yolunu bul. Mevcut kabul kriterine bağla veya eksikse yeni bir kriter öner. Düzeltmenin kural, skill veya doğrulama adımı olarak nereye ait olduğunu gerekçelendir.
10. Hat düzeyinde olgunlaşma: `scripts/flow-converge.ps1 -Runs 3 -RequireGreen 2` → exit 0 olmadan hat olgun deme; exit 2 (aynı hata tekrarı) ise kaynağı düzelt, tur sayısını artırma.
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
- [ ] `verify -Strict`, `index -Check`, gerekiyorsa `sync -DryRun` çalıştırıldı
- [ ] Her bulgu lens + dosya:satır + kanıt taşıyor
- [ ] Sıfır bulgu geçerli sonuç olarak yazıldı (şişirme yok)
- [ ] Karar tek cümleyle gerekçeli
- [ ] FAIL varsa `audit-triage`a yönlendirildi
- [ ] Hat düzeyinde `flow-converge` exit 0 (2 ardışık yeşil)
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Türe bakmadan tek tip kontrol listesi uygulamak
- Kanıtsız "iyi görünüyor" demek
- Sıfır bulguyu "yetersiz denetim" sayıp bulgu uydurmak
- FAIL varken "koşullu geçti" demek
- Yalnız makine kapılarına bakmak (ölçülemeyen ama kritik eksik: kapsam dışı, geri alma)
- Bulguyu lens'siz yazmak
- Tek yeşil turu olgun saymak; `flow-converge` iki ardışık yeşil ister
- Aynı hata tekrar ederken tur sayısını artırmak (exit 2: kaynağı düzelt)
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
1. BMAD `bmad-code-review` — lens'li inceleme, "sıfır bulgu geçerli sonuçtur"
2. github/spec-kit — sabit sözlüklü karar (`verified|partial|failed`)
3. `docs/adr/0007-denetim-sikilastirma.md` — R19/R20 ve kapı disiplini
4. `docs/adr/0010-ekip-tasarimi.md` — K5 bulgu biçimi, K8 son durum kanıtı
5. `teams/kit-gelistirme/TEAM.md` — kapılar ve devir sözleşmesi
<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
- `.agents/rules/audit.rules`
- `skills/audit-triage/SKILL.md`
- `teams/kit-gelistirme/TEAM.md`
<!-- @end -->
