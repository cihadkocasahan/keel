---
name: audit-triage
description: "`verify` FAIL/WARN çıktısını kök nedene indirir: kural → dosya → düzeltme sırası çıkarır, düzeltmeyi doğru katmanda (Keel kökü ya da proje) yapar ve `verify --strict` 0 olana kadar doğrular; denetim kırmızıyken, CI kırıldığında veya yükseltme sonrası kırmızıda kullanılır."
metadata:
  version: 0.2.0
  updated: 2026-12-12
  based_on: keel-akis, keel-yonetimi
---

# Denetim Triyajı — kırmızıyı kök nedene indirme

> Orkestratör: `skills/keel-akis/SKILL.md`. Komutlar tek dilde: `node scripts/keel.mjs …` (Windows'taki aynı adlı `.ps1` dosyaları yalnız sarmalayıcıdır).

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- `node scripts/keel.mjs verify` FAIL verdiğinde
- WARN biriktiğinde ("hangi uyarı önemli")
- CI kırmızı olduğunda
- Yükseltme (`upgrade`/`adopt`) sonrası denetim kırmızı kaldığında (`upgrade-onarim` buraya yönlendirir)
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `node scripts/keel.mjs verify --strict` çıktısı (kural kimliği + dosya)
- `node scripts/keel.mjs doc-check --strict` çıktısı (doküman yolları ve sapma)
- `.agents/rules/audit.rules` (kuralın tanımı ve argümanları)
- `.gitignore` + `.agents/verify.ignore` (içerik denetimlerinin kapsamı: bu desenlerdeki dizinler links/placeholders/i18n taramasına girmez — vendored klon, derleme çıktısı ve dağıtım/içerik paketi için kullanılır)
- `git status --short` / `git diff --stat` (son değişen dosyalar)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Çıktıyı kurala göre grupla ve her kural için dosya sayısını yaz.
2. İlk düzeltilecek kuralı seç: en çok dosyayı etkileyen kural önce gelir; eşitse küçük numaralı kural.
3. Kök nedeni ayır: içerik hatası mı, kural hatası mı, Keel'den geride kalma mı (`node scripts/keel.mjs status` → Keel dosyası elle değişmiş ya da eski).
4. Düzeltmeyi doğru katmanda yap: Keel dosyasıysa projede yamama, Keel'i yükselt (`keel-upgrade`); proje dosyasıysa projede düzelt.
5. `.ps1` komutu ya da artık olmayan bir yol yüzünden kırmızıysa (ör. R33 yol başvurusu) komutu `node scripts/keel.mjs <komut>` biçimine çevir; yükseltme bunu proje metinlerinde kendisi yapar.
6. `node scripts/keel.mjs verify --strict` 0 FAIL / 0 WARN olana kadar tekrarla; kapanmayan WARN için gerekçe yaz.
7. `node scripts/keel.mjs index` çalıştır ve `node scripts/keel.mjs index --check` 0 döndüğünü doğrula.
<!-- @profile:full -->
8. Keel kökündeysen ve kural yanlışsa kuralı düzelt (`.agents/rules/audit.rules` + `scripts/lib/verify.mjs`), gerekçeyi ADR ve `CHANGELOG.md`'ye yaz.
9. Keel kökündeki düzeltmeyi projelere taşı: `node scripts/keel.mjs sync --dry-run`, sonra `node scripts/keel.mjs sync`; her projede verify çıktısını oku.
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
- [ ] Düzeltme doğru katmanda yapıldı (Keel dosyası projede yamanmadı)
- [ ] `verify --strict` → 0 FAIL / 0 WARN
- [ ] `index --check` → 0
- [ ] Kural değiştiyse ADR/CHANGELOG kaydı var
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Kuralı silerek veya severity'yi düşürerek çıktıyı susturmak
- Keel dosyasını projede düzeltip Keel'i atlamak
- FAIL'i WARN'a çevirip kapatmak
- Kök neden dururken dosya dosya yamamak
<!-- @end -->

## 7. Referanslar
<!-- @id:REFS @required:false -->
- `.agents/rules/audit.rules`
- `skills/keel-upgrade/SKILL.md`
<!-- @profile:full -->
- `scripts/lib/verify.mjs`
- `docs/adr/0007-denetim-sikilastirma.md` — R19/R20 ve dry-run exit kodları
<!-- @end-profile -->
<!-- @end -->
