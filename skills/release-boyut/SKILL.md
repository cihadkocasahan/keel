---
name: release-boyut
description: "Dağıtılacak derlemenin (exe, kurulum paketi, web paketi, APK) boyutunu stack'e uygun güvenli ayarlarla küçültür ve önce/sonra ölçer: Rust [profile.release], cargo bloat, Tauri NSIS, Go ldflags, .NET publish, Vite/web paketi, Flutter release, Delphi Release yapılandırması. Release ayarı, exe/paket boyutu, 'neden bu kadar büyük' sorusu ve sürüm hazırlığında kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-12-17
  based_on: (kök skill)
---

# Release Boyut — dağıtım derlemesini küçültme ve ölçme

> Şablon: `templates/skill.md` · Üretim: `scripts/kit.mjs new-skill` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Proje ilk kez dağıtıma hazırlanırken (release derlemesi, kurulum paketi, mağaza paketi)
- Kullanıcı exe/paket boyutunu sorduğunda ya da küçültmek istediğinde
- `kit.mjs conform` `release` bulgusu verdiğinde
- Yeni bağımlılık eklendikten sonra boyut belirgin arttığında
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Stack ve derleme dosyası: `Cargo.toml`, `src-tauri/tauri.conf.json`, `go.mod`, `*.csproj`, `package.json` + `vite.config.*`, `pubspec.yaml`, `*.dproj`
- Bugünkü release çıktısının yolu ve boyutu (ölçülmediyse önce ölç)
- Ürün kısıtı: hız mı boyut mu öncelikli, panik/çökme davranışı, yansıma (reflection) kullanımı, Türkçe kültür ihtiyacı
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. **Önce ölç.** Release çıktısını üret ve boyutunu yaz (`ls -l`, Windows'ta `(Get-Item <dosya>).Length`). Ölçmeden ayar değiştirme; sonuç önce/sonra farkıyla raporlanır.
2. **Güvenli varsayılanı uygula** (davranışı değiştirmez, yalnız derleme süresini uzatabilir):
   - **Rust:** `Cargo.toml` (çalışma alanı kökünde; Tauri'de `src-tauri/Cargo.toml`) → `[profile.release]` altında `lto = true`, `codegen-units = 1`, `strip = true`.
   - **Tauri:** arayüz dosyaları `tauri` crate'inin `compression` özelliğiyle (varsayılan açık) brotli ile gömülür; kapatma. NSIS paketinde `bundle.windows.nsis.compression` `"lzma"` olsun (Tauri 2 varsayılanı); `"none"` yazma.
   - **Go:** `go build -trimpath -ldflags="-s -w"` (sembol ve DWARF tablosu atılır).
   - **.NET:** `dotnet publish -c Release -r <rid> -p:PublishSingleFile=true`; `--self-contained` yalnız hedefte çalışma zamanı yoksa.
   - **Web (Vite):** `vite build` (küçültme varsayılan açık); üretimde kaynak haritasını kapat ya da `hidden` yap; büyük modülü `import()` ile ayır.
   - **Flutter:** `flutter build apk --release --split-per-abi` (mağaza için `appbundle`); ikon ağacı budaması release'te varsayılan açık.
   - **Delphi:** Release yapılandırması: Debug information, Assertions, TD32 ve harita dosyası kapalı; runtime paketleriyle bağlama kararını bilinçli ver.
3. **Neyin yer kapladığını bul.** Rust: `cargo install cargo-bloat` → `cargo bloat --release --crates`; büyük crate'te gereksiz özellikleri kapat (`default-features = false` + yalnız gereken `features`). Web: `npx vite-bundle-visualizer`. Go: `go version -m <exe>` ile modül listesi. Kullanılmayan bağımlılığı kaldır (Rust `cargo machete`, JS/TS `knip`/`depcheck`).
4. **Boyut öncelikliyse, bedeliyle seçilen ayarlar** (her birini kullanıcıya bedeliyle söyle, varsayılan yapma):
   - Rust `opt-level = "s"` ya da `"z"`: küçültür, çalışma hızı düşebilir — ölç.
   - Rust `panic = "abort"`: geri sarma kodu kalkar; `catch_unwind` çalışmaz, panikte `Drop` koşmaz, Tauri'de bir komutun paniği tüm uygulamayı kapatır.
   - .NET `PublishTrimmed=true`: yansıma kullanan kod (serileştirici, DI, WinForms/WPF) kırılabilir; budanmış derlemeyi test et. `InvariantGlobalization=true` Türkçe büyük/küçük harf ve sıralamayı bozar — Türkçe arayüzde kullanma.
   - Flutter `--obfuscate --split-debug-info=<klasör>`: sembol klasörünü sakla, yoksa çökme raporu okunmaz.
   - Delphi RTTI kısma (`{$WEAKLINKRTTI ON}`, `{$RTTI EXPLICIT ...}`): RTTI'ye dayanan kod (LiveBindings, JSON eşleme) kırılır.
5. **UPX ve benzeri exe sıkıştırıcıları kullanma**: antivirüs yanlış alarmı ve açılış gecikmesi getirir. Küçültmeyi kurulum paketi sıkıştırması (NSIS lzma, MSIX) ile yap.
6. **Sonra ölç ve doğrula**: aynı komutla yeniden ölç, testleri release derlemesinde koş (özellikle `panic = "abort"`, budama), önce/sonra boyutunu CHANGELOG ya da PR'a yaz.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Değişen derleme ayarı (`Cargo.toml`, `tauri.conf.json`, `*.csproj`, `vite.config.*`, derleme betiği)
- Önce/sonra boyut ölçümü ve seçilen bedelli ayarların listesi (CHANGELOG ya da PR açıklaması)
- Release derlemesinde yeşil test çıktısı
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Önce ve sonra boyut aynı komutla ölçüldü
- [ ] Stack'in güvenli varsayılanı uygulandı (Rust: `lto`, `codegen-units = 1`, `strip`)
- [ ] Bedelli ayarlar (opt-level, panic abort, budama, gizleme) kullanıcıya bedeliyle söylendi, sessizce açılmadı
- [ ] Testler release derlemesinde koştu
- [ ] UPX kullanılmadı; kurulum paketi sıkıştırması açık
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- "Yan etkisi yok" diye `panic = "abort"` ya da `opt-level = "z"` eklemek
- Ölçmeden ayar değiştirip "küçüldü" demek
- Debug derlemesinin boyutunu release ile karşılaştırmak
- Türkçe arayüzlü .NET uygulamasında `InvariantGlobalization`
- Flutter gizleme sembollerini saklamadan yayımlamak
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
- The Cargo Book — Profiles (lto, codegen-units, strip, opt-level, panic)
- cargo-bloat (crates.io)
- Tauri 2 yapılandırma başvurusu — bundle.windows.nsis.compression
- Go cmd/link (-s, -w), go build -trimpath
- .NET: single-file deployment, trimming, globalization invariant mode
- Vite build seçenekleri; Flutter build modes ve obfuscation
<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
- `kit.mjs conform` → `release` bulgusu (Rust `[profile.release]`)
- Stack skill'leri: `rust-core`, `go-core`, `typescript-core`, `flutter-core`, `delphi-core`
<!-- @end -->
