# Yerel Skill Envanteri — 2026-11-16

> Bu makinedeki AI destekli editör/ajan mağazalarının taraması. Amaç: bu repodaki skill yapısına katkı sağlayacak desenleri ve eksikleri bulmak.
> Yöntem: `$env:USERPROFILE` altında `SKILL.md` araması (derinlik ≤ 7; `node_modules`, `Temp`, `site-packages`, `.cargo\registry` hariç), frontmatter ve bölüm ölçümü.

## 1. Özet

- **1.202** `SKILL.md` bulundu, **12** mağazada.
- **1.196** skill'de `name` + `description` tam; yalnız **4** skill'de description yok.
- Bölüm disiplini düşük: "Ne zaman" %4–68, "Adımlar" %2–27, "Kontrol listesi" %0–19.
- Ortalama dosya uzunluğu **254 satır**; en uzun **3.457** satır (Shopify Hydrogen).
- Bizim 12 skillimiz 95–105 satır ve **8 bölümün tamamı** dolu — yapı disiplininde mağazaların önündeyiz; eksik olan ilerlemeli açılımdı (bkz. §5).

## 2. Mağaza tablosu

| Mağaza | Skill | desc | ort. desc | Ne zaman % | Adımlar % | Kontrol % |
|---|---:|---:|---:|---:|---:|---:|
| `.codex` | 518 | 518 | 201 | 14 | 27 | 6 |
| `.workbuddy-ai` | 199 | 197 | 294 | 62 | 12 | 6 |
| `.codebuddy` | 179 | 177 | 306 | 68 | 12 | 6 |
| `.gemini` | 67 | 67 | 194 | 18 | 19 | 9 |
| `.trae` | 56 | 56 | 224 | 12 | 23 | 2 |
| `.kiro` | 54 | 54 | 256 | 20 | 19 | 4 |
| `AppData` (Roaming) | 41 | 41 | 231 | 10 | 2 | 2 |
| `.grok` | 27 | 27 | 106 | 4 | 7 | 4 |
| `.qoder` | 22 | 22 | 261 | 14 | 9 | 0 |
| `.local` (mimocode) | 21 | 21 | **648** | 14 | 14 | 19 |
| `.comate` | 12 | 12 | 128 | 8 | 8 | 8 |
| `.agents` (global) | 6 | 6 | 177 | 0 | 0 | 0 |

Not: `.codex`, `.gemini`, `.trae`, `.kiro`, `.qoder`, `.grok`, `.workbuddy-ai` çoğunlukla **paketlenmiş (bundled) veya marketplace kopyası**; aynı skill birden çok mağazada tekrar ediyor (ör. `skill-creator` 11 yolda).

## 3. En uzun skill'ler

| Satır | Yol |
|---:|---|
| 3.457 | `.codex\.tmp\plugins\plugins\shopify\skills\shopify-hydrogen` |
| 1.653 | `.kiro\crew\skills\pipeline-conductor` |
| 1.582 | `.codebuddy\...\scientific-skills\treatment-plans` |
| 1.465 | `.grok\bundled\skills\execute-plan` |
| 1.169 | `.grok\bundled\skills\pr-babysit` |
| 1.156 | `.codebuddy\...\scientific-skills\scientific-slides` |

## 4. Katkı adayları

| # | Skill | Yol | Ne alınır |
|---|---|---|---|
| 1 | `skill-creator` (Anthropic) | `.codex\skills\.system\skill-creator` | İlerlemeli açılım: `references/` altına koşullu detay; "ajan zaten yetenekli" ilkesi; description'ın seçim anında ayrıştırıcı olması |
| 2 | `skill-creator` (diğer kopyalar) | `.codebuddy\...\skill-creator`, `.workbuddy-ai\...\skill-creator`, `.trae\builtin\...`, `.local\share\mimocode\...` | Aynı iskeletin farklı sürümleri — kopya yönetimi ve sürüm notu fikri |
| 3 | `compose-next` | `.local\share\mimocode\builtin_skills\desktop-ee0a93b\skills\compose-next` | Özellik dokümanı + plan akışı; `coding-work-plan` ile karşılaştırma |
| 4 | `pipeline-conductor` | `.kiro\crew\skills\pipeline-conductor` | Çok aşamalı boru hattı orkestrasyonu; `teams/` için desen |
| 5 | `execute-plan` | `.grok\bundled\skills\execute-plan` | Plan yürütme sırası ve durma koşulları; `spec-to-slices` ile karşılaştırma |
| 6 | `deep-research` / `super-research` | `.local\share\mimocode\...\skills\deep-research` | Paralel alt ajan + kaynaklı sentez; `research` şablonunu güçlendirme |

`.agents\skills` (global, 6 skill) bizim kitin atası: `init`, `session-openup`, `milestone-close`, `terminology-discipline` — kit bunları kendi içine taşımış durumda.

## 5. Bu repoda yapılan değişiklikler (tarama sonucu)

1. **R12 gevşetildi:** frontmatter artık yalnız `SKILL.md` / `TEAM.md` için zorunlu. `references/*.md` serbest markdown olabilir — ilerlemeli açılımın önündeki engel kalktı.
2. **R20 eklendi:** skill `description` 30–500 karakter aralığında olmalı (FAIL). Ölçüm: bizim 12 skill 152–323 karakterde, hepsi sınır içinde.
3. **`local-skill-scout` skill'i** eklendi: bu taramayı tekrarlanabilir kılar (envanter → ölçüm → aday → boşluk → hattan iyileştirme).

## 6. Açık sorular

- [?] Mağaza içeriği lisansları farklı (Anthropic skill'leri Apache-2.0, marketplace kopyaları belirsiz). Yalnız desen alınmalı; metin kopyalanmamalı.
- [?] `references/` hangi skill'de ilk kez kullanılacak: `rust-pro-coder` (safety checklist) mi, `coding-work-plan` (plan şablonu) mu?
- [?] Kopya tespiti kalıcı denetime alınmalı mı (aynı `name` iki mağazada → uyarı)?
