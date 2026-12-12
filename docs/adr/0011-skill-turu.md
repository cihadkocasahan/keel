# ADR 0011 — Skill türü: kit bileşeni ve üretilen kapasite

- **Tarih:** 2026-11-16
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
`skills/` altında iki farklı tür karışıyordu: kitin kendi işleyişi için olanlar (`kit-yonetimi`, `session-*`, `template-designer`, `audit-triage`, `platform-adapter`, `repo-research`, `local-skill-scout`) ve proje işinde kullanılmak üzere üretilmiş yetenekler (`rust-*`, `coding-work-plan`, `plan-to-spec`, `spec-to-slices`). İkisi de kopyalara taşınıyor, ikisi de aynı tabloda listeleniyordu; bir dosyanın 'ürün' mü 'işletim' mi olduğu dosyadan okunamıyordu. Platform taraması ayrıca gösterdi ki keşif `.agents/skills` üzerinden yürüyor, `skills/` değil — yani ayrım hem kavramsal hem operasyonel.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Skill'ler tek `skills/` dizininde kalır (yol değişikliği yok). Tür, tek kaynak olan `.agents/rules/skills.rules` TSV dosyasında tanımlanır: `slug <TAB> kind <TAB> not`, kind = `component` (kitin kendi işleyişi/bakımı) veya `capability` (üretilen yetenek). `INDEX.md` §3 iki tabloya ayrılır (3.1 kit bileşenleri, 3.2 üretilen yetenekler, tanımsızlar 3.3). Yeni **R24** kuralı her `skills/*/SKILL.md` için satır olmasını ve satırdaki slug'ın dizinde bulunmasını zorunlu kılar. Yeni skill üretimi (new-skill/new-skills) tür satırı eklemeyi gerektirir.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
1) Kit bileşenlerini `.agents/skills/`e taşımak: platform keşfi kazanılır ama 9 skill yolu, R16–R18/R21, teams üye yolları ve scriptler değişir; ayrıca `sync-kit` kopyalarında iki kaynak riski doğar. 2) Frontmatter'a `kind:` alanı eklemek: 17 skill'in yeniden üretimi gerekir; rules dosyası tek merkezden yönetim sağlar, alan sonradan ayna olarak eklenebilir. 3) Ad öneki (`kit-*`): `rust-*` gibi mevcut adları ve dış referansları bozar.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
Olumlu: tür tek bakışta görünür (INDEX iki tablo), R24 tutarlılığı zorlar, yeni skill eklerken tür kararı açıkça verilir. Olumsuz: her yeni skill iki yerde güncelleme gerektirir (SKILL.md + rules satırı); satır unutulursa R24 kırmızı yanar. Geri dönüş maliyeti düşük: `skills.rules` silinir, R24 satırı kaldırılır, INDEX tek tabloya döner.
<!-- @end -->
