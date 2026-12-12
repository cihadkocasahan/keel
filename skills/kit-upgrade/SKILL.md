---
name: kit-upgrade
description: "Projeyi kaynak kitin güncel sürümüne kayıpsız hizalar: önce plan (upgrade --dry-run), sonra uygulama, elle değişmiş dosyalarda .kit-new birleştirme, araç tanımları ve doğrulama. Açılış raporu 'Kit hizası' geride ya da 'kit klasörü bilinmiyor' dediğinde veya kullanıcı kit yükseltmesi istediğinde kullanılır."
version: 0.2.0
updated: 2026-12-12
based_on: kit-akis, ADR 0016, ADR 0018
---

# Kit Upgrade — kitle hizalama

> Orkestratör: `skills/kit-akis/SKILL.md`. Yükseltme proje malına dokunmaz; kitin dosyalarını, `AGENTS.md` yönetilen bloğunu (lite) ve araç tanımlarını yeniler.

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- `open` raporunda `Kit hizası: geride` ya da `Kit güncellemesi` satırı varsa
- `Kit hizası: kit klasörü bilinmiyor` diyorsa (önce kullanıcıya kit klasörünü sor)
- Kullanıcı "kiti güncelle / hizala" dediğinde
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Kit klasörü: künyedeki `sourceKit`, yoksa `AGENT_KIT_DIR` ortam değişkeni
- Temiz çalışma ağacı (`git status --short`); kendi yarım işin varsa önce `checkpoint-commit`
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Kit klasörü bilinmiyorsa kullanıcıya sor; sonra `AGENT_KIT_DIR=<kit>` ile `node scripts/kit.mjs open` komutunu tekrarla. Kalıcı kayıt için kit klasöründe `node <kit>/scripts/kit.mjs install` (araçlarda `kit-kurulum` skill'i).
2. Plan: `node scripts/kit.mjs upgrade --dry-run`. Satırlar: `[ekle]`, `[güncelle]`, `[kaldır]`, `[blok]` (AGENTS.md kit bölümü), `[hizala]` (araç köprüleri, hook'lar, `.gitignore`), `[manual]` (elle çözülecek).
3. Uygula: `node scripts/kit.mjs upgrade`. Kilitsiz eski projede bu komut önce adopt yapar (geriye dönük kilit ve AGENTS.md bloğu).
4. Her `[manual]` satırını çöz: `<dosya>.kit-new` kitin yeni sürümüdür; farkı projedeki dosyayla birleştir, sonra `.kit-new` dosyasını sil. Proje bölümündeki kuralları silme.
5. Son satır `Denetim:` yükseltmenin kendi denetimidir: eski `.ps1` komutlarını `node scripts/kit.mjs <komut>` biçimine çevirir (`[onarım]`), `verify` ve `doc-check` koşar (`[denetim]`). `Denetim: TAMAM` değilse (çıkış 3) ya da `[manual]` kaldıysa `upgrade-onarim`'ı uygula. Sonunda `node scripts/kit.mjs verify` 0 FAIL, `node scripts/kit.mjs status` sapma yok.
6. Ayrı commit: `checkpoint-commit` ile `chore: align project with agent kit` (kendi işinle karıştırma).
7. Sonucu tek satırla raporla: hangi sürümden hangisine, kaç dosya, kalan `[manual]` var mı.
<!-- @profile:full -->
8. Kit kökünden dış projeyi hizalamak: `node scripts/kit.mjs upgrade <proje> --dry-run`, sonra `--dry-run` olmadan; toplu taşıma için `node scripts/kit.mjs sync --external <proje> --dry-run`. Eski, künyesiz proje için `node scripts/kit.mjs align <proje>` (önce rapor, sonra `--apply`).
<!-- @end-profile -->
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Güncel kit dosyaları ve `.agents/kit.lock.json`; araç köprüleri ve oturum hook'ları
- Ayrı hizalama commit'i
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Önce `--dry-run` okundu
- [ ] `[manual]` kalmadı, `.kit-new` dosyası kalmadı
- [ ] `verify` 0 FAIL, `status` temiz
- [ ] Hizalama ayrı commit'te
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Kitin dosyasını projede elle düzeltip kiti atlamak (düzeltme kitte yapılır)
- Kitin artık taşımadığı eski kit kopyasını (`[kaldır]`) projede elle geri getirmek; kitin hâlâ taşıdığı Windows sarmalayıcıları (`kit.mjs` yanındaki aynı adlı `.ps1`) yükseltmede kalır
- `.kit-new` dosyasını okumadan silmek ya da projedeki dosyanın üstüne kopyalamak
- Yükseltmeyi kendi işinin commit'ine karıştırmak
<!-- @end -->

## 7. Referanslar
<!-- @id:REFS @required:false -->
- `.agents/workflows/orchestration.md` §7 (kit hizalaması ve commit)
<!-- @end -->
