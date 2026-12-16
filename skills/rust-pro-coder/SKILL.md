---
name: rust-pro-coder
description: "Rust'un tüm yüzeyini (ownership/lifetime, trait sistemi, async, unsafe/FFI, makrolar, performans, API/semver, araç zinciri) kapsayan kıdemli seviye yazma ve inceleme yeteneği; sıfırdan crate yazarken, karmaşık derleyici hatası çözerken veya Rust PR'ı incelerken kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-11-16
  based_on: rust-core, rust-api, rust-db, rust-testing (üst küme)
---

# Rust Pro Coder — kıdemli Rust mühendisi

<!-- @profile:full -->
> Şablon: `templates/skill.md` · Üretim: `node scripts/kit.mjs new-skill` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)
<!-- @end-profile -->

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Yeni bir Rust crate/modül sıfırdan yazılırken
- Karmaşık borrow/lifetime/trait çözünürlüğü hatası çözülürken
- `unsafe`, FFI, `no_std` veya makro yazılırken
- Async/concurrency sınırı (Send/Sync, iptal, kanal) tasarlanırken
- Performans (allocation, hot path, benchmark) iyileştirilirken
- Public API, semver, feature ve MSRV kararı verilirken
- Rust PR'ı kıdemli gözüyle incelenirken
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Hedef crate/modül, mevcut tipler ve public imzalar
- `Cargo.toml`: edition, MSRV (`rust-version`), feature'lar, bağımlılıklar
- `cargo check` / `clippy` / `test` / `doc` çıktısı
- Varsa tasarım notu/ADR ve API sözleşmesi
- Performans hedefi (p95, bellek tavanı); yoksa "ölçülmedi" diye not et
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Domain'i tip olarak modelle: geçersiz durumu temsil edilemez kıl (enum, newtype, `PhantomData`); `bool`/`String` taşıyan parametrelerden kaçın.
2. Sahiplik kararını yaz: `&T`, `&mut T`, sahiplik transferi, `Cow`, `Rc`/`Arc`, interior mutability (`RefCell`/`Mutex`/`OnceLock`); her `clone()` için tek cümlelik gerekçe.
3. Lifetime'ı en dar yerde tut: elision yetiyorsa açık lifetime yazma; struct ödünç alıyorsa nedenini not et; gerekirse HRTB/GAT kullan.
4. Trait sınırını seç: `impl Trait` (parametre), generic (monomorphization), `dyn Trait` (heterojen koleksiyon); object safety ve coherence'ı kontrol et.
5. Hata modelini kur: kütüphanede tipli `thiserror`, uygulamada `anyhow` + bağlam; `unwrap`/`expect` yalnız invariant kanıtıysa; `From` dönüşümleri ve `#[must_use]`.
6. Async sınırını çiz: `Send`/`Sync` gereksinimini yaz; async içinde bloklama yasak (`spawn_blocking`); `select!` ile iptal; kanal kapasitesi sınırlı (backpressure).
7. `unsafe` gerekiyorsa invariant'ı `// SAFETY:` ile yaz, bloğu en küçük tut, `Miri` ile doğrula; güvenli alternatif varsa unsafe'e girme.
8. Public API'yi şekillendir: `#[non_exhaustive]`, sealed trait, builder, `# Errors`/`# Panics`/`# Safety` dokümantasyonu, semver etkisini yaz.
9. Araç kapılarını çalıştır: `cargo fmt --check`, `clippy -D warnings`, `test`, `doc`; unsafe varsa `miri`; public API değiştiyse `cargo semver-checks`; bağımlılık için `cargo deny`/`audit`.
10. Dil yüzeyini tara: `match` exhaustiveness (yeni varyant `_ =>` ile yutulmasın), iterator + closure zinciri (manuel index döngüsü yerine), smart pointer seçimi (`Box`/`Rc`/`Arc`/`Cow`/`Weak`), makro yerine jenerik, `serde` sınırı (DTO ayrımı, `rename_all`), edition idiomları (`let-else`, `?` + `From`, `impl Trait`).
11. Ölç ve kapat: hot path'i `criterion` ile ölç, allocation sayısını raporla; kararı ADR/commit mesajına yaz.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Değişen `.rs` dosyaları + `Cargo.toml` (edition, MSRV, feature'lar)
- Temiz `fmt` / `clippy` / `test` / `doc` çıktısı
- `SAFETY` gerekçeleri ve Miri sonucu (unsafe varsa)
- API değişiklik notu (semver etkisi: major/minor/patch)
- Benchmark sonucu (performans iddiası varsa)
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Geçersiz durum tip düzeyinde imkânsız
- [ ] `match` exhaustive; `_ =>` ile varyant gizlenmedi
- [ ] Manuel index döngüsü yerine iterator/closure zinciri
- [ ] Smart pointer seçimi gerekçeli (`Box`/`Rc`/`Arc`/`Cow`/`Weak`)
- [ ] Makro yalnız sözdizimi tekrarı için; iş mantığı fonksiyonda
- [ ] Üretim yolunda `unwrap`/`expect` yok (ya da invariant gerekçeli)
- [ ] Gereksiz `clone`/`collect` yok; `&str`/`&[T]` tercih edildi
- [ ] `Send`/`Sync` sınırı yazılı; async'te bloklayan çağrı yok
- [ ] `unsafe` varsa `// SAFETY:` + Miri temiz
- [ ] Public item'da `# Errors`/`# Panics`/`# Safety` var
- [ ] `fmt --check`, `clippy -D warnings`, `test`, `doc` temiz
- [ ] MSRV ve edition `Cargo.toml`'da sabit; feature'lar additive
- [ ] Davranış değişikliği testli; benchmark iddiası ölçülü
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Borrow checker'ı `clone()` veya `Arc<Mutex<_>>` ile susturmak
- Async fonksiyonda bloklayan çağrı (`std::thread::sleep`, senkron IO)
- Kütüphanede `unwrap`/`panic!` ile hata yönetmek
- Gerekçesiz `unsafe`, `transmute` ile tip atlatmak
- Her yerde stringly-typed hata (`Box<dyn Error>`) ve kayıp bağlam
- Erken `collect()` ile gereksiz allocation; `&[&str]` yeterken sahiplik istemek
- Public enum'a `#[non_exhaustive]` olmadan varyant eklemek (semver kırar)
- Feature'ı default'a gizlice eklemek (additive olmayan feature)
- `match`'te `_ =>` ile yeni varyantı sessizce yutmak
- İş mantığını `macro_rules!` içine gömmek (hata mesajı ve test edilebilirlik kaybolur)
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
1. The Rust Programming Language — https://doc.rust-lang.org/book/ — ownership, trait, async temelleri
2. The Rust Reference — https://doc.rust-lang.org/reference/ — lifetime elision, coherence, edition farkları
3. Rust API Guidelines — https://rust-lang.github.io/api-guidelines/ — public API, dokümantasyon, semver
4. The Rustonomicon — https://doc.rust-lang.org/nomicon/ — unsafe invariant'ları ve soundness
5. clippy lint listesi — https://rust-lang.github.io/rust-clippy/master/ — deny/warn eşikleri
6. Async Rust — https://rust-lang.github.io/async-book/ — executor, `Send` sınırı, iptal
7. SkillHub kataloğu (yerel, 126.501 kayıt) — `rust-ecosystem`, `majiayu000-rust-design-patterns`, `arustydev-lang-rust-library-dev` — katalog taraması (2026-11-16)
8. Kitin kendi skilleri — `rust-core`, `rust-api`, `rust-db`, `rust-testing` — bu skill onların üst kümesi
<!-- @end -->
<!-- @profile:full -->
## 8. Referanslar
<!-- @id:REFS @required:false -->
- `skills/rust-core/SKILL.md`
- `teams/rust-backend/TEAM.md`
- `templates/skill.md`
<!-- @end -->
<!-- @end-profile -->
