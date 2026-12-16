---
name: audit-triage
description: "`verify` FAIL/WARN çıktısını kök nedene indirir: kural → dosya → düzeltme sırası çıkarır, düzeltmeyi doğru katmanda (kit kökü ya da proje) yapar ve `verify --strict` 0 olana kadar doğrular; denetim kırmızıyken, CI kırıldığında veya yükseltme sonrası kırmızıda kullanılır."
metadata:
  version: 0.2.0
  updated: 2026-12-12
  based_on: kit-akis, kit-yonetimi
---

# Denetim Triyajı — kırmızıyı kök nedene indirme

> Orkestratör: `skills/kit-akis/SKILL.md`. Komutlar tek dilde: `node scripts/kit.mjs …` (Windows'taki aynı adlı `.ps1` dosyaları yalnız sarmalayıcıdır).

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- `node scripts/kit.mjs verify` FAIL verdiğinde
- WARN biriktiğinde ("hangi uyarı önemli")
- CI kırmızı olduğunda
- Yükseltme (`upgrade`/`adopt`) sonrası denetim kırmızı kaldığında (`upgrade-onarim` buraya yönlendirir)
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `node scripts/kit.mjs verify --strict` çıktısı (kural kimliği + dosya)
- `node scripts/kit.mjs doc-check --strict` çıktısı (doküman yolları ve sapma)
- `.agents/rules/audit.rules` (kuralın tanımı ve argümanları)
- `git status --short` / `git diff --stat` (son değişen dosyalar)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Çıktıyı kurala göre grupla ve her kural için dosya sayısını yaz.
2. İlk düzeltilecek kuralı seç: en çok dosyayı etkileyen kural önce gelir; eşitse küçük numaralı kural.
3. Kök nedeni ayır: içerik hatası mı, kural hatası mı, kitten geride kalma mı (`node scripts/kit.mjs status` → kit dosyası elle değişmiş ya da eski).
4. Düzeltmeyi doğru katmanda yap: kit dosyasıysa projede yamama, kiti yükselt (`kit-upgrade`); proje dosyasıysa projede düzelt.
5. `.ps1` komutu ya da artık olmayan bir yol yüzünden kırmızıysa (ör. R33 yol başvurusu) komutu `node scripts/kit.mjs <komut>` biçimine çevir; yükseltme bunu proje metinlerinde kendisi yapar.
6. `node scripts/kit.mjs verify --strict` 0 FAIL / 0 WARN olana kadar tekrarla; kapanmayan WARN için gerekçe yaz.
7. `node scripts/kit.mjs index` çalıştır ve `node scripts/kit.mjs index --check` 0 döndüğünü doğrula.
<!-- @profile:full -->
8. Kit kökündeysen ve kural yanlışsa kuralı düzelt (`.agents/rules/audit.rules` + `scripts/lib/verify.mjs`), gerekçeyi ADR ve `CHANGELOG.md`'ye yaz.
9. Kit kökündeki düzeltmeyi projelere taşı: `node scripts/kit.mjs sync --dry-run`, sonra `node scripts/kit.mjs sync`; her projede verify çıktısını oku.
<!-- @end-profile -->
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Triyaj tablosu: kural → dosya sayısı → kök neden → düzeltme
- Yeşil `verify --strict` çıktısı
- Gerekçeli WARN listesi (kaldıysa)
- Güncel `INDEX.md`
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Her FAIL bir kök nedene bağlandı
- [ ] Düzeltme doğru katmanda yapıldı (kit dosyası projede yamanmadı)
- [ ] `verify --strict` → 0 FAIL / 0 WARN
- [ ] `index --check` → 0
- [ ] Kural değiştiyse ADR/CHANGELOG kaydı var
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Kuralı silerek veya severity'yi düşürerek çıktıyı susturmak
- Kit dosyasını projede düzeltip kiti atlamak
- FAIL'i WARN'a çevirip kapatmak
- Kök neden dururken dosya dosya yamamak
<!-- @end -->

## 7. Referanslar
<!-- @id:REFS @required:false -->
- `.agents/rules/audit.rules`
- `skills/kit-upgrade/SKILL.md`
<!-- @profile:full -->
- `scripts/lib/verify.mjs`
- `docs/adr/0007-denetim-sikilastirma.md` — R19/R20 ve dry-run exit kodları
<!-- @end-profile -->
<!-- @end -->
