---
name: keel-upgrade
description: "Projeyi kaynak Keel'in güncel sürümüne kayıpsız hizalar: önce plan (upgrade --dry-run), sonra uygulama, elle değişmiş dosyaların arşivden birleştirilmesi, araç tanımları ve doğrulama. Açılış raporu 'Keel hizası' geride ya da 'Keel klasörü bilinmiyor' dediğinde veya kullanıcı Keel yükseltmesi istediğinde kullanılır."
metadata:
  version: 0.5.0
  updated: 2026-12-31
  based_on: keel-akis, ADR 0016, ADR 0018, ADR 0028
---

# Keel Upgrade — Keel'le hizalama

> Orkestratör: `skills/keel-akis/SKILL.md`. Yükseltme proje malına dokunmaz; Keel'in dosyalarını, `AGENTS.md` yönetilen bloğunu (lite) ve araç tanımlarını yeniler.

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- `open` raporunda `Keel hizası: geride` ya da `Keel güncellemesi` satırı varsa
- `Keel hizası: Keel klasörü bilinmiyor` diyorsa (önce kullanıcıya Keel klasörünü sor)
- Kullanıcı "Keel'i güncelle / hizala" dediğinde
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Keel klasörü: künyedeki `sourceKeel`, yoksa `KEEL_HOME` ortam değişkeni
- Temiz çalışma ağacı (`git status --short`); kendi yarım işin varsa önce `checkpoint-commit`
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Keel klasörü bilinmiyorsa kullanıcıya sor; sonra `KEEL_HOME=<Keel>` ile `keel session open` komutunu tekrarla. Kalıcı kayıt için Keel klasöründe `node <Keel>/scripts/keel.mjs install` (araçlarda `keel-kurulum` skill'i).
2. Bağlı proje (`thin`/`attached`; `keel workspaces` listeler) Keel dosyası taşımaz: `keel upgrade <proje>` ya da `keel upgrade --all`, önce `--dry-run`. Sürüm kaydı, `AGENTS.md` bloğu ve hook'lar yenilenir; thin projede değişenleri commit et, 3–5. adımlar gerekmez. `[bağlantı]` satırı, attached projede taşınan `CONTEXT.md`'ye giden kırık bağlantıyı gösterir: `--fix-links` düz metne çevirir (temiz ağaç ister), sonucu commit et. Öbür projede plan: `node scripts/keel.mjs upgrade --dry-run`. Satırlar: `[ekle]`, `[güncelle]`, `[ez+arşiv]` (elle değişmiş Keel dosyası; eski hali arşive), `[kaldır]` (el değmemiş, Keel'den kalkan dosya — arşivlenmeden silinir), `[arşive]` (elle değişmiş, Keel'den kalkan dosya), `[blok]` (AGENTS.md Keel bölümü), `[hizala]` (araç köprüleri, hook'lar, `.gitignore`), `[kirli]` (yazılacak dosyada commit'lenmemiş değişiklik — ADR 0035), `[manual]` (elle çözülecek).
3. Uygula: `node scripts/keel.mjs upgrade`. Kilitsiz eski projede bu komut önce adopt yapar (geriye dönük kilit ve AGENTS.md bloğu). `[kirli]` satırı varsa uygulama dosyaya dokunmadan durur: önce o değişiklikleri commit'le; bilinçli geçiş için `--allow-dirty` ver — her kirli dosyanın yükseltme öncesi hali `<arşiv>/oncesi/<yol>` altına kopyalanır.
4. Yalnız elle değiştirilmiş (`[ez+arşiv]`, `[arşive]`) ve `--allow-dirty` ile kirli olan dosyalar `.agentwork/archive/<zaman>-<eski>-to-<yeni>/` klasörüne alınır (`ARCHIVE.md` listesiyle); el değmemiş kalkan Keel dosyaları (`[kaldır]`) arşivlenmeden doğrudan silinir. Her `[manual]` satırında farkı incele (`git diff --no-index <arşiv>/<dosya> <dosya>`), projeye özel kısmı proje dosyasına (proje bölümü, proje skill'i, `docs/`) taşı; Keel dosyasına geri yazma. `.agentwork/archive/` git dışıdır ve yükseltme sonunda en fazla **son 3 yükseltme arşivi** tutulup daha eskiler otomatik silinir (`[arşiv-temizlik]`).
5. Son satır `Denetim:` yükseltmenin kendi denetimidir: eski `.ps1` komutlarını `node scripts/keel.mjs <komut>` biçimine çevirir (`[onarım]`), `verify` ve `doc-check` koşar (`[denetim]`). `Denetim: TAMAM` değilse (çıkış 3) ya da `[manual]` kaldıysa `upgrade-onarim`'ı uygula. Sonunda `node scripts/keel.mjs verify` 0 FAIL, `node scripts/keel.mjs status` sapma yok.
6. Ayrı commit: `checkpoint-commit` ile `chore: align project with agent Keel` (kendi işinle karıştırma).
7. Sonucu tek satırla raporla: hangi sürümden hangisine, kaç dosya, kalan `[manual]` var mı.
<!-- @profile:full -->
8. Keel kökünden dış projeyi hizalamak: `node scripts/keel.mjs upgrade <proje> --dry-run`, sonra `--dry-run` olmadan; toplu taşıma için `node scripts/keel.mjs sync --external <proje> --dry-run`. Eski, künyesiz proje için `node scripts/keel.mjs align <proje>` (önce rapor, sonra `--apply`).
<!-- @end-profile -->
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Güncel Keel dosyaları ve `.agents/keel.lock.json`; araç köprüleri ve oturum hook'ları
- Ayrı hizalama commit'i
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Önce `--dry-run` okundu
- [ ] `[manual]` satırlarının arşivdeki farkı incelendi, projeye özel kısım taşındı
- [ ] `verify` 0 FAIL, `status` temiz
- [ ] Hizalama ayrı commit'te
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Keel'in dosyasını projede elle düzeltip Keel'i atlamak (düzeltme Keel'de yapılır)
- Keel'in artık taşımadığı eski Keel kopyasını (`[kaldır]`) projede elle geri getirmek; Keel'in hâlâ taşıdığı Windows sarmalayıcıları (`keel.mjs` yanındaki aynı adlı `.ps1`) yükseltmede kalır
- Arşivdeki eski hali okumadan Keel dosyasının üstüne geri kopyalamak (bir sonraki yükseltme yine ezer)
- Yükseltmeyi kendi işinin commit'ine karıştırmak
<!-- @end -->

## 7. Referanslar
<!-- @id:REFS @required:false -->
- `.agents/workflows/orchestration.md` §7 (Keel hizalaması ve commit)
<!-- @end -->
