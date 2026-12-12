<!-- template: adr | schema: adr | üretim: scripts/fill.ps1 -Schema adr -Out docs/adr/NNNN-slug.md -->
# ADR 0019 — AGENTS.md kısa kural ve skill dizini, ayrıntı skill'lerde

- **Tarih:** 2026-12-12
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
`AGENTS.md` her oturumda bağlama tam girer; kitin kendi dosyası 16 KiB sınırına dayanmıştı (16335 bayt), lite yönetilen blok ve full şablon da oturum, commit, devir, yükseltme, sprint, dal ve doküman ayrıntısını tek metinde taşıyordu. Araçlar skill'leri açıklamasına göre gerektiğinde yükler (Claude Code, Codex, Kiro, Antigravity, Devin), ama her şey `AGENTS.md`'deyse bu yetenek kullanılmaz ve kural metni her işte bağlamı doldurur. Kullanıcı tüm talimatlar için bir orkestratör ve alt skill'ler, `AGENTS.md`'nin de dizin gibi olmasını istedi.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
`AGENTS.md` (kit, lite yönetilen blok, full şablon) yalnız her zaman geçerli kısa kuralları ve bir skill dizinini (ne zaman → hangi skill → ana komut) taşır. Ayrıntı skill'lerdedir: `kit-akis` (ince orkestratör), `session-openup`, `checkpoint-commit`, `session-close`, `kit-upgrade`, `docs-sync`, `dal-stratejisi`, `sprint-plan`, `skill-uretici`; kitin ve full projenin ek skill'leri `@profile:full` bölümünde. Lite yük bu skill'leri ve ADR şema/şablonunu taşır; `upgrade` ekler, yönetilen bloğu yeniler. Full projede `AGENTS.md` proje malıdır: yükseltme skill'leri getirir, dizin yoksa `[manual]` satırı yazar. Skill'leri kendiliğinden yüklemeyen araç için iki yol: `AGENTS.md` §1 'seçtiğin SKILL.md dosyasını oku' der, `open` raporu (ve ADR 0018 hook'u) `Akış:` satırıyla orkestratörü gösterir. Kitin bilinen tuzakları `kit-yonetimi` §10'a taşındı. Doğrulama başlıkları (R05–R07) ve adopt'un tanıdığı blok başlıkları korunur.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- Ayrıntıyı `AGENTS.md`'de bırakıp yalnız kısaltmak: bağlam yine her işte dolar, sınır yine yaklaşır.
- Her araç için ayrı talimat dosyası (`CLAUDE.md`, Kiro steering): ADR 0001'e aykırı kopya.
- Orkestratörsüz yalnız dizin: durum → skill kararı her ajanda tekrar yorumlanır.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Kit `AGENTS.md` 16335 → 11013 bayt; lite blok 6732 → 4714, taze lite `AGENTS.md` 7666 → 5813; full şablon 8642 → 7368.
- İş akışı ayrıntısı tek kaynakta (skill), `AGENTS.md` ile çelişme riski azalır.
- Eski full projelerde dizini eklemek elle iş (yükseltme `[manual]` ile söyler).
- `tests/agents-index.test.mjs` dizindeki her skill'in var olduğunu ölçer.
<!-- @end -->
