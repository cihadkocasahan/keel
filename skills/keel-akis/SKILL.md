---
name: keel-akis
description: "Keel'in iş akışı orkestratörü: oturum başından kapanışa hangi durumda hangi skill'in okunacağını söyler (açılış, adım commit'i, kapanış/devir, Keel yükseltmesi, doküman, sprint, dal, skill üretimi). Her oturumun başında ve 'şimdi ne yapmalıyım', 'hangi skill' sorusunda kullanılır."
metadata:
  version: 0.3.2
  updated: 2026-12-30
  based_on: AGENTS.md §3 skill dizini, ADR 0019, ADR 0023
---

# Keel Akışı — orkestratör

> Bu skill yalnız yönlendirir; ayrıntı alt skill'lerdedir. Aracın skill'leri kendisi yüklemiyorsa seçtiğin `skills/<ad>/SKILL.md` dosyasını oku (ADR 0019).

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Her oturumun başında, `open` raporundan hemen sonra
- İş türü değiştiğinde (kod yazıyordun, şimdi commit, sprint kapanışı, sürüm yükseltmesi…)
- "Şimdi ne yapmalıyım / hangi skill" sorusu geldiğinde
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `keel session open --task "<istek>"` çıktısı: `Stack / Skill / Ekip / Mod / Eksik`, `Keel hizası`, `Dal stratejisi`, `Denetim`
- `AGENTS.md` §2 değişmez kurallar
- `CONTEXT.md` → Sıradaki adım
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Akış her zaman şu sırayla döner: **açılış** (`session-openup`) → **iş** (open'ın önerdiği stack/proje skill'i; iş sıradaki aktif iştir) → **her adım sonunda commit** (`checkpoint-commit`) → **iş bitince sırayı yeniden düzenle ve sıradakine geç** (`odak-sira`) → **kapanış ve devir** (`session-close`).
2. Duruma göre alt skill'i seç ve onun adımlarını izle:

| Durum | Skill |
|---|---|
| Oturum başı, devir alındı, "nerede kaldık" | `session-openup` |
| Yeni istek ya da araya giren söz, iş bitti, "sıradaki ne / öncelik ne" | `odak-sira` |
| Betik ya da komut yazmadan önce; aynı işi ikinci kez yaparken; karışık dilli betikler | `arac-disiplini` |
| Bir adım ya da dilim bitti; commit, milestone | `checkpoint-commit` |
| İş/oturum bitiyor, başka ajana devrediliyor | `session-close` |
| Plan sohbeti kapanıyor, "sohbeti kaydet", "ne konuştuk" | `sohbet-kaydi` |
| Skill, plugin, MCP, ekip, persona, alt ajan, hook seçimi | `proje-tarifi` adım 5a · `keel.mjs capability` (ADR 0040) |
| "Hangi adım atlandı", kapanışta `[ADIM]` satırı, seçim onayı | `keel.mjs step list` · `step check` (ADR 0037) |
| `open` "Keel hizası" geride ya da "Keel klasörü bilinmiyor" diyor; kullanıcı yükseltme istiyor | `keel-upgrade` |
| Kod/kontrat değişti; doküman, ADR, doküman sitesi | `docs-sync` |
| Sprint planı, sprint açma/kapama | `sprint-plan` |
| Dal açma, birleştirme, sürüm etiketi | `dal-stratejisi` |
| Aynı iş ikinci kez elle anlatılıyor; yeni skill/ekip | `skill-uretici` |
| İlk oturum, `open` "Proje tarifi: eksik" diyor; proje yönü değişti | `proje-tarifi` |
| Ürün ya da büyük özellik başlıyor; karar noktaları, alternatifler, proje modu | `kesif-gorusmesi` |
| Non-trivial iş isteği (belirsiz kapsam, 3+ dosya, yeni özellik) — işe başlamadan değerlendirme bloğu | `is-degerlendirmesi` |
| Yükseltme `Denetim` satırında FAIL/WARN, `[manual]` (arşivdeki eski hali incele); yükseltmeden sonra kırılan | `upgrade-onarim` |
| "Standarda / tek dile uyuyor muyuz", sprint kapanışı bakımı | `uyum-denetimi` |
| Dile/teknolojiye özgü kod yazma ya da inceleme (Rust, Python, TS/JS, React, HTML/CSS, Go, SQL, shell, PowerShell, Docker) | stack paketi skill'i: open raporundaki Skill: satırı; paket eksikse `keel.mjs packs --add <paket>` ve `keel.mjs upgrade` |
| Release derlemesi, exe/paket boyutu, sürüm hazırlığı; `conform` `release` bulgusu | `release-boyut` |
| "Retrospektif", "retrofit", "eksik kaldı mı"; yeni karar eski işi etkiliyor; aşama kapanıyor | İkisi birlikte: konuşma, karar, plan, tasarım ve kod karşılaştırılır; bulunan eksik benzer yerlerin hepsine eklenir, ertelenen kuyruğa yazılır. Oturum tuzakları için `keel.mjs session-retro --last 5`, sonra `docs-sync`. Öbür iş terimleri: `<keel>/docs/is-akisi-sozlugu.md` (Keel deposu) |
| `verify` kırmızısının kök nedeni | `audit-triage` |
| Üretilen artefaktın kalite denetimi | `quality-review` |
<!-- @profile:full -->
| Platform tespiti, yapı hizası (açılışın ilk adımı) | `session-bootstrap` |
| Keel'i bilgisayara kurma, Keel klasörü kaydı, yeni araç | `keel-kurulum` |
| Keel kökünde katman/komut kararı | `keel-yonetimi` |
| Kodlama hedefini dilimlere bölmek | `coding-work-plan` → `plan-to-spec` → `spec-to-slices` |
| Araştırma (önce yerel) | `repo-research` |
| Platforma hook/steering/talimat yüzeyi | `platform-adapter` |
<!-- @end-profile -->

3. `open` raporundaki `Skill:` satırı işe uyan stack/proje skill'lerini verir; onları burada listelenen akış skill'leriyle birlikte kullan. `Skill: yok` ise skill uydurma.
4. Kararsız kalırsan en dar skill'i seç; iki skill de uyuyorsa sırayla uygula (önce iş, sonra `checkpoint-commit`).
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Seçilen alt skill'in adı ve uygulanan adımları; bu skill dosya yazmaz
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Açılışta `session-openup` uygulandı
- [ ] Her biten adım `checkpoint-commit` ile commitlendi
- [ ] Araya giren istekler sıraya alındı, aktif iş bitmeden konu değişmedi (`odak-sira`)
- [ ] Kapanışta `session-close` uygulandı
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Alt skill'in ayrıntısını buraya ya da `AGENTS.md`'ye kopyalamak (tek kaynak alt skill'dir)
- Skill okumadan "biliyorum" diye adım atlamak
<!-- @end -->

## 7. Referanslar
<!-- @id:REFS @required:false -->
- `AGENTS.md` §3 (skill dizini)
- `.agents/workflows/orchestration.md`
<!-- @end -->
