---
name: local-skill-scout
description: "Bu makinedeki AI editör/ajan mağazalarını (codex, codebuddy, kiro, trae, gemini, qoder, workbuddy, mimocode, antigravity, zcode…) tespit eder, SKILL.md envanterini ölçer ve bu repodaki skilleri ölçülebilir boşluklarla iyileştirmeyi önerir; 'bu PC'de ne var', 'skilleri tara', 'skillerimizi iyileştir' dendiğinde kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-11-16
  based_on: skill-creator (Anthropic, yerel mağaza), kit-yonetimi
---

# Yerel Skill Keşfedicisi — mağaza taraması ve iyileştirme

> Şablon: `templates/skill.md` · Üretim: `node scripts/kit.mjs new-skill` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- "Bu PC'de hangi AI editörleri/ajanları kurulu" dendiğinde
- Yerel skill mağazaları taranacaksa (envanter, kalite ölçümü)
- Bu repodaki skillerin iyileştirilmesi istendiğinde
- Yeni skill fikri aranırken (mevcut mağazalardan desen çıkarma)
- Bir mağazadaki skill bizim şablonla karşılaştırılacaksa
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `$env:USERPROFILE` ve bilinen mağaza yolları (`.codex`, `.codebuddy`, `.kiro`, `.trae`, `.gemini`, `.qoder`, `.grok`, `.workbuddy-ai`, `.local/share/mimocode`, `.comate`, `.antigravity`, `.zcode`, `.agents`, `AppData\Roaming\*`)
- Bizim `templates/skill.md` + `.agents/schemas/skill.json` (8 bölümlü ölçüt)
- Mevcut `skills/*/SKILL.md` ve `teams/*/members/*/SKILL.md`
- `.agents/rules/terminology.md` (resmî terimler)
- Kapsam sınırı: kullanıcı profili, derinlik ≤ 7
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Mağaza kaydını doğrula: bilinen klasörleri `Test-Path` ile işaretle; bulunmayanı "yok" yaz, uydurma.
2. Envanter: her mağazada `SKILL.md` dosyalarını topla (derinlik ≤ 7; `node_modules`, `Temp`, `site-packages`, `.cargo\registry` hariç); mağaza bazında sayı çıkar.
3. Frontmatter ölç: `name` + `description` var mı, description uzunluğu 30–500 aralığında mı, tetikleyici ifade ("kullanılır" / "Use when") taşıyor mu.
4. Yapı ölç: bölümler (Ne zaman, Girdiler, Adımlar, Çıktılar, Kontrol, Yapma, Kaynaklar) bizim 8 bölümlü şablonla eşleşiyor mu; mağaza bazında yüzdeleri yaz.
5. Kopya tespiti: aynı `name` birden çok mağazada mı (plugin kopyaları); bizim kit skilleriyle aynı adlı olan var mı.
6. Katkı adayları: bizde olmayan desenleri taşıyan 5–10 skill seç (ör. `references/` ile ilerlemeli açılım, `scripts/` ile deterministik adım); her biri için "ne alınır" tek cümle yaz.
7. Bizim skiller için boşluk analizi: her `skills/*/SKILL.md` için eksik bölüm, ölçüsüz adım, zayıf description, tekrar eden içerik.
8. İyileştirmeyi hattan uygula: brief güncelle → `new-skills -Force`; yeni skill → `new-skills`. Elle düzenleme yok (R1).
9. Rapor yaz: `research/YYYY-MM-DD-local-skill-envanteri.md` — sayılar, adaylar, öneriler; `CONTEXT.md`'ye tek satır.
10. Doğrula: `node scripts/kit.mjs verify` 0 FAIL; skill sayısı ve kimlik kartı güncel.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Envanter tablosu: mağaza, skill sayısı, name+desc oranı, bölüm disiplini
- Katkı adayları: yol — ne alınır (tek cümle)
- Bizim skiller için boşluk tablosu (ölçülebilir)
- `research/YYYY-MM-DD-local-skill-envanteri.md`
- Gerekiyorsa güncellenmiş brief + `--force` ile yeniden üretilmiş skill
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Mağaza kaydı doğrulandı (var/yok), uydurma yol yok
- [ ] Derinlik ve hariç tutulan klasörler yazılı
- [ ] Her mağaza için sayı + name/desc oranı
- [ ] En az 5 katkı adayı, her biri gerekçeli
- [ ] Bizim skiller için ölçülebilir boşluk listesi
- [ ] Uygulama hattan yapıldı (R1), elle düzenleme yok
- [ ] Rapor yazıldı; `node scripts/kit.mjs verify` → 0 FAIL
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Tüm diski taramak (süre + gürültü) — profil + derinlik sınırı
- Mağaza içeriğini kopyalamak (lisans riski) — yalnız desen/ilke alınır
- Sayı raporlayıp karar vermemek
- Bizim şablona uymayan skill'i olduğu gibi içeri almak
- Kullanıcı onayı olmadan mevcut kit skillerini `--force` ile ezmek
- `references/` eklerken R12'yi unutmak (giriş dosyası dışındaki md frontmatter istemez)
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
1. Anthropic skill-creator (yerel: `.codex/skills/.system/skill-creator/SKILL.md`) — ilerlemeli açılım (name/desc → gövde → references), "ajan zaten yetenekli" ilkesi, description disiplini
2. `templates/skill.md` + `.agents/schemas/skill.json` — bizim 8 bölümlü ölçüt
3. agents.md — https://agents.md/ — araç bağımsız sözleşme
4. SKILL.md standardı — https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview
5. Yerel mağaza taraması (2026-11-16) — 1.202 `SKILL.md`, 12 mağaza; ölçümler `research/2026-11-16-local-skill-envanteri.md`
<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
- `research/2026-11-16-local-skill-envanteri.md`
- `templates/skill.md` · `.agents/schemas/skill.json`
- `skills/kit-yonetimi/SKILL.md`
<!-- @end -->
