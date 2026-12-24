---
name: rust-core
description: "Idiyomatik Rust yazar ve inceler: tip-önce tasarım, ownership/borrow disiplini, tipli hata yönetimi ve clippy kapısı. Rust kodu yazılırken, incelenirken veya refactor edilirken kullanılır."
metadata:
  version: 0.1.1
  updated: 2026-12-17
  based_on: "(kök skill)"
---

# Rust Core — idiyomatik yazım ve inceleme

<!-- @profile:full -->
> Şablon: `templates/skill.md` · Üretim: `node scripts/keel.mjs new-skill` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)
<!-- @end-profile -->

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Borrow checker veya clippy hatası çözülürken
- Yeni modül/crate yazılırken
- Rust PR'ı incelenirken
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Hedef crate/modül ve mevcut tipler
- `cargo test` + `cargo clippy -- -D warnings` çıktısı
- Varsa API sözleşmesi (public fn imzaları)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Veri modelini tip olarak yaz; geçersiz durumu temsil edilemez kıl (enum + newtype).
2. Ownership kararını ver: ödünç (`&T`), paylaşımlı sahiplik (`Arc<T>`) veya sahiplik transferi. `clone()` son çare.
3. Hata tipini seç: kütüphanede `thiserror` ile tipli hata, uygulamada `anyhow` ile bağlam.
4. `cargo clippy -- -D warnings` ve `cargo fmt --check` temiz olana kadar düzelt.
5. Davranış değiştiyse test ekle; `cargo test` yeşil olsun.
6. Public API değiştiyse rustdoc yorumunu güncelle (`///` + `# Errors`).
7. Dağıtım derlemesinde `[profile.release]` ayarı ve boyut: `release-boyut` skill'i (güvenli varsayılan `lto`, `codegen-units = 1`, `strip`; `panic = "abort"` ve `opt-level` bedelli).
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Değişen `.rs` dosyaları
- Temiz `clippy` ve `fmt` çıktısı
- Kısa karar notu (hangi tip/ownership tercihi, neden)
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Üretim yolunda `unwrap()`/`expect()` yok (ya da gerekçeli)
- [ ] Hatalar tipli ve `?` ile akıyor
- [ ] Gereksiz `clone()` yok
- [ ] `clippy -D warnings` + `fmt --check` temiz
- [ ] Yeni davranış testli
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Borrow checker'ı `clone()` ile susturmak
- `unsafe` bloğunu gerekçesiz kullanmak
- `String` yerine `&str` alınabilecek yerde `String` almak
- Hata mesajını kullanıcıya sızdırmak
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
1. Newmcpe/rust-coding-skill — https://github.com/Newmcpe/rust-coding-skill — tip-önce tasarım, borrow disiplini, clippy temizliği
2. leonardomso/rust-skills — https://github.com/leonardomso/rust-skills — 26 kategoride 265 kural (sınıflandırma)
3. github/awesome-copilot rust.instructions — https://github.com/github/awesome-copilot/blob/main/instructions/rust.instructions.md — okunabilirlik/güvenlik önceliği
4. clippy lint listesi — https://rust-lang.github.io/rust-clippy/master/ — deny/warn eşikleri
5. Rust API Guidelines — https://rust-lang.github.io/api-guidelines/ — adlandırma ve tipli hata kuralları
<!-- @end -->
<!-- @profile:full -->
## 8. Referanslar
<!-- @id:REFS @required:false -->
- `templates/skill.md`
- `.agents/personas/builder.md`
<!-- @end -->
<!-- @end-profile -->
