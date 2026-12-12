# ADR 0005 — Skill kompozisyonu: paket → türetme → ekip

- **Tarih:** 2026-11-15
- **Durum:** Kabul edildi

## 1. Bağlam

Kullanıcı akışı: kökte "bana rust skilleri oluştur" → araştırma + 5-10 önceki çalışmanın harmanı → şablona göre skill'ler. Sonra belirli bir projede (Rust backend + DB) "bu projede kullanılacak rust backend skill'i gerek" → aynı şablonun sorularıyla o projeye özel skill. Sonra en küçük yapı taşından ekibe: skill → team member → team → projede kullanım.

Eksik parçalar: (a) tek komutla çoklu skill, (b) skill'in kökenini ve harmanlandığı kaynakları taşıması, (c) var olan skill'den proje türevi üretme, (d) mevcut skill'lerden ekip kurma.

## 2. Karar

**A. Köken ve kaynak alanları.** `templates/skill.md` frontmatter'ına `based_on`, gövdesine `## 7. Kaynaklar (mix)` (`@id:SOURCES`) eklendi. Türev skill'ler `based_on` ile temel skill'e bağlanır; kaynak satırları "hangi çalışmadan ne alındı" biçimindedir. Böylece "bu yetenek nereden geldi" sorusu dosyanın içinde cevaplanır.

**B. `new-skills.ps1` — paket üretimi.** `designer/briefs/<pack>-pack.json` brifi `skills[]` dizisi taşır; her kayıt tek bir `SKILL.md` üretir. Cevaplar `.answers/skill-<slug>.json` altında saklanır (yeniden üretimde aynı cevaplar kullanılır). Var olan skill `-Force` olmadan ezilmez.

**C. `extend-skill.ps1` — türetme.** Temel skill'i bulur (`skills/` → `teams/*/members/` → proje `skills/`), gövdesini devralır, üstüne `## 0. Türetim` (`@id:DERIVATION`) ve sonuna `## 9. Bu projede geçerli olanlar` (`@id:PROJECT_RULES`) bloklarını ekler. Hedef: `-Project` verilmişse `<proje>/skills/<slug>/SKILL.md`.

**D. `new-team.ps1 -Members a,b` — kompozisyon.** Üye tablosu hazır gelir; satırlar `skills/<slug>/SKILL.md` yolunu gösterir, eksik skill `**(... yok)**` ile işaretlenir. Virgül/noktalı virgül normalizasyonu vardır (tek string gelebilir).

## 3. Alternatifler

- **Paketi tek tek `new-skill` ile üretmek:** 4 skill = 4 kez soru-cevap; paket brifi tek dosyada tutarlılık sağlar.
- **Türevde gövdeyi kopyalamak yerine sadece link vermek:** skill tek başına okunamaz hale gelir; ajan temel skill'i açmak zorunda kalır. Gövde devralındı, farklar iki blokta yazıldı.
- **Ekipleri elle üye satırı yazarak kurmak:** yol yazımı hata yapmaya açık; `-Members` satırları üretir ve eksik olanı işaretler.

## 4. Sonuçlar

**Olumlu:** Zincir tek komutlarla kuruluyor: paket (4 skill) → türev (1 skill) → ekip (4 üye). Köken/kaynak alanları sayesinde skill'ler "neden böyle" sorusunu kendi içinde taşıyor.

**Olumsuz:** Türev skill, temel skill güncellenince otomatik yenilenmez (`extend-skill -Force` gerekir). Paket brifi uzun (4 skill ≈ 9 KB JSON); yeni paket yazmak zaman alır.

**Geri dönüş maliyeti:** Düşük — `skills/rust-*` silinse kit çalışmaya devam eder; yalnızca o paket kaybolur.
