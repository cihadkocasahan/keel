---
name: kit-kurulum
description: "Kiti bir bilgisayara kurar ya da kaldırır: kit klasörünü kullanıcı düzeyinde kaydeder (KEEL_KIT_DIR ve yapılandırma dosyası), seçilen ajan araçlarına (Claude Code, Codex, Kiro, Antigravity) global skill'leri ve kit komutunu kurar. Boş bilgisayarda ilk kurulumda, 'kit klasörü bilinmiyor' uyarısında ya da yeni araç eklenince kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-12-12
  based_on: project-bootstrap, kit-akis, ADR 0021
---

# Kit Kurulum — makine düzeyi

> Orkestratör: `skills/kit-akis/SKILL.md`. Bu skill bilgisayarı hazırlar; proje kurmak `project-bootstrap`, projeyi kitle hizalamak `kit-upgrade` işidir.

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Kit yeni bir bilgisayara çekildi ya da indirildi, ajan araçları kiti tanımıyor
- `open` raporu `Kit hizası: kit klasörü bilinmiyor` diyor
- Yeni bir ajan aracı kuruldu (ör. Codex sonradan geldi) ya da kit başka klasöre taşındı
- Kullanıcı kurulumu kaldırmak istiyor
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Kit klasörü (git klonu ya da npm paketi); Node 18 ve üstü
- Kullanıcının seçtiği araçlar; seçmediyse makinede bulunanlar
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Kurulu olanı gör: `node scripts/kit.mjs install --list`. Sonra planı göster: `node scripts/kit.mjs install --dry-run` (araç seçimi: `--claude --codex --kiro --antigravity`, hepsi için `--all`; bayrak yoksa makinede bulunan araçlar).
2. Kullanıcı ortam değişkenine ya da kabuk profiline yazılmasını istemiyorsa `--no-env`, kit komutu istemiyorsa `--no-shim` ekle.
3. Uygula: `node scripts/kit.mjs install` aynı bayraklarla. Tekrar çalıştırmak güvenlidir: aynı olanı `güncel` diye geçer.
4. Doğrula: yeni bir terminalde `keel help` çalışır (kurulum `PATH üzerinde değil` dediyse klasörü PATH'e kullanıcı ekler) ve `KEEL_KIT_DIR` kit klasörünü gösterir; bir projede `open` artık `Kit hizası: kit klasörü bilinmiyor` demez.
5. Kit klasörü taşındıysa yeni yerinden `install` çalıştır; yapılandırma yeni yolu yazar.
6. Kaldırmak: `node scripts/kit.mjs uninstall --dry-run`, sonra `uninstall`. Kit klasörü silinmez.
7. Kullanıcıya iki satırda raporla: kit nerede kayıtlı, hangi araçlara ne kuruldu.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Yapılandırma dosyası (Windows `%APPDATA%\keel\config.json`, diğerleri `~/.config/keel/config.json`)
- `KEEL_KIT_DIR` ve geriye uyum için eski `AGENT_KIT_DIR` (Windows kullanıcı ortamı; Linux/macOS `~/.profile` içinde işaretli blok)
- Araçların global skill klasöründe `project-bootstrap` ve `kit-kurulum`; `~/.local/bin` altında `keel` ve `kit` komutu (Windows'ta `.cmd` dosyasıyla birlikte)
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Önce `--dry-run` gösterildi
- [ ] Araç seçimi kullanıcının istediğiyle aynı
- [ ] Yeni terminalde `KEEL_KIT_DIR` doğru
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Kabuk profiline ya da kullanıcı ortamına elle satır eklemek (tekrar kurulumda çift kayıt olur)
- PowerShell'de boşluksuz `&`, `|`, `<`, `>` ya da `%` içeren metni `keel` ile vermek: `.cmd` dosyası bunları komut sayar. Böyle metinde `node <proje kiti>/kit.mjs` kullan
- Sır, token ya da parola yazmak; kurulum hiçbirine ihtiyaç duymaz
- Kullanıcının istemediği araca skill kurmak
<!-- @end -->

## 7. Referanslar
<!-- @id:REFS @required:false -->
- `skills/project-bootstrap/SKILL.md`, `BOOTSTRAP.md`
<!-- @end -->
