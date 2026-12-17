<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0031 — Release build size standard per stack

- **Tarih:** 2026-12-17
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Kullanıcı (2026-12-17), bir Rust/Tauri projesi için verilen boyut önerilerini (Cargo `[profile.release]`: `lto`, `strip`, `codegen-units = 1`, `opt-level = "s"`, `panic = "abort"`; `cargo bloat`; Tauri NSIS `lzma`) paylaşıp kitin Rust ve diğer stack'ler için böyle bir standardı olup olamayacağını sordu. Kitte dağıtım derlemesi için hiçbir yönlendirme yoktu; her proje ayarı yeniden keşfediyordu. Paylaşılan metin bu ayarların "yan etkisi olmadığını" söylüyordu, oysa `panic = "abort"` geri sarmayı kaldırır (`catch_unwind` çalışmaz, panikte `Drop` koşmaz, Tauri'de komut paniği uygulamayı kapatır), `opt-level = "s"` hızı düşürebilir; benzer bedeller .NET budama, `InvariantGlobalization` (Türkçe kültür), Flutter gizleme ve Delphi RTTI kısmada da vardır.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Dağıtım derlemesi standardı tek bir yetenek skill'inde durur ve iki katmanlıdır.

- **Skill:** `skills/release-boyut` (temel pakette, her projeye gider). Adımlar: önce ölç; stack'in güvenli varsayılanını uygula (Rust `lto`, `codegen-units = 1`, `strip`; Tauri `compression` ve NSIS `lzma`; Go `-trimpath -ldflags="-s -w"`; .NET `PublishSingleFile`; Vite küçültme ve kaynak haritası; Flutter `--split-per-abi`; Delphi Release yapılandırması); neyin yer kapladığını bul (`cargo bloat`, paket analizi); boyut öncelikliyse bedelli ayarları bedeliyle kullanıcıya sun, varsayılan yapma; UPX kullanma; sonra aynı komutla ölç ve release derlemesinde test et.
- **Yönlendirme:** `rust-core`, `go-core`, `typescript-core`, `flutter-core`, `delphi-core` adımlarına tek satırla `release-boyut` eklenir; ayrıntı tek yerde kalır. `kit-akis` durum tablosu "release, boyut" durumunu bu skill'e bağlar.
- **Denetim:** `kit.mjs conform` Rust ikili crate, çalışma alanı ya da Tauri projesinde `[profile.release]` güvenli varsayılanı eksikse `release` bulgusu verir (yalnız eksik anahtarlar). Bedelli ayarlar istenmez. Bulgu `verify`'a girmez; boyut tercihtir, işi kilitlemez. Proje bilinçli olarak istemiyorsa `agent.config.json` → `conformSkip: ["release"]` (genel: her bulgu türü için).
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **Her stack skill'ine ayrıntıyı yazmak:** aynı ilke (önce ölç, bedelli ayarı sor, UPX yok) beş yerde tekrar eder ve sapar.
- **verify kuralı:** boyut ürün kararıdır; eksik profil ayarı yüzünden commit ve sprint kapanışı durmamalı.
- **`panic = "abort"` ve `opt-level = "s"`'i varsayılan yapmak:** davranış ve hız değiştirir; kullanıcının bilinçli seçimi olmalı.
- **Diğer stack'ler için de conform denetimi (Go, .NET, Flutter):** ayar derleme komutunda ya da CI'da durur, dosyadan güvenilir okunamaz; skill yeterli.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Olumlu: her projede dağıtım boyutu aynı yöntemle ele alınır; bedelli ayarlar sessizce açılmaz; Rust projelerinde eksik profil `conform`'da görünür.
- Olumsuz: `lto` ve `codegen-units = 1` release derleme süresini uzatır. Kütüphane crate'i atlanır, ama ikiliyi başka depoda derleyen düzen yanlış pozitif verebilir: `conformSkip` kapatır.
- Geri dönüş: skill paketten çıkarılabilir; `conform` bulgusu `conformSkip` ile kapanır.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
ADR-0022
<!-- @end -->
