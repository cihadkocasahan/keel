<!-- template: research | schema: research | üretim: elle (araştırma notu) -->
# Araştırma — Editör/IDE ajanlarında oturum başlatma, talimat ve skill yüzeyi

- **Araştırma konusu:** Kiro, Cursor, Windsurf, Zed, Trae, Qoder, Antigravity, CodeBuddy, Devin, Amp, Cline/Roo
- **Tarih:** 2026-11-16
- **Araştırmayı yapan:** araştırma ajanı (platform taraması)

## 1. Araştırma sorusu
<!-- @id:QUESTION @required:true -->
Bu editör/IDE ajanlarından hangileri kök `AGENTS.md` dosyasını ek yapılandırma olmadan okuyor; her biri oturum başında bağlamı hangi mekanizma ve hangi dosya yolundan yüklüyor, skill dizini ve frontmatter beklentisi ne?
<!-- @end -->

## 2. Kaynaklar
<!-- @id:SOURCES @required:true -->
Birincil kaynaklar (üreticinin kendi dokümanı; erişim 2026-11-16):

1. Kiro — Steering — https://kiro.dev/docs/steering/ — resmî ürün dokümanı; `.kiro/steering/`, AGENTS.md desteği ve inclusion modes tablosu aynı sayfada.
2. Kiro — Agent Skills — https://kiro.dev/docs/skills/ — `.kiro/skills/`, frontmatter alanları; sayfa "Page updated: August 4, 2026".
3. Cursor — Rules — https://cursor.com/docs/rules — `.cursor/rules/*.mdc`, AGENTS.md, kural önceliği.
4. Cursor — Agent Skills — https://cursor.com/docs/skills — dört skill kökü ve frontmatter tablosu.
5. Windsurf — Memories & Rules — https://docs.windsurf.com/windsurf/cascade/memories — kural kapsamları, AGENTS.md'nin Rules motoruna bağlanması.
6. Windsurf — Skills — https://docs.windsurf.com/windsurf/cascade/skills — `.windsurf/skills/`, `~/.codeium/windsurf/skills/`, Windows sistem yolu.
7. Zed — Agent Instructions — https://zed.dev/docs/ai/instructions — AGENTS.md birincil; "first matching file" listesi.
8. Zed — Skills — https://zed.dev/docs/ai/skills — `~/.agents/skills/`, `<worktree>/.agents/skills/`, frontmatter ve sınırlar.
9. Trae — Rules — https://docs.trae.ai/ide/rules — sayfa JS ile render ediliyor; metin, arama motorunun indekslediği alıntıdan alındı (bkz. §4).
10. Trae — Skills — https://docs.trae.ai/ide/skills — SKILL.md tanımı; yol bilgisi sayfa gövdesinde okunamadı.
11. Qoder — Rules — https://docs.qoder.com/user-guide/rules — `.qoder/rules`, AGENTS.md uyumluluğu ve çakışma kuralı.
12. Antigravity — Rules — https://antigravity.google/docs/rules — `.agents/rules/*.md`, AGENTS.md/GEMINI.md, frontmatter `trigger`, boyut limitleri.
13. Antigravity — Agent skills — https://antigravity.google/docs/skills — `.agents/skills/`, `~/.gemini/config/skills/`.
14. CodeBuddy — Rules — https://www.workbuddy.ai/docs/ide/User-guide/Rules — `.codebuddy/rules`, `CODEBUDDY.md`, AGENTS.md yedeği.
15. CodeBuddy Code — Skills — https://www.getcodebuddy.dev/features/skills — `.codebuddy/skills/`, `~/.codebuddy/skills/` (CLI ürününün dokümanı).
16. Devin — AGENTS.md files — https://docs.devin.ai/onboard-devin/agents-md — 16 KiB otomatik enjeksiyon limiti.
17. Devin — Skills — https://docs.devin.ai/product-guides/skills — altı skill yolu, `.agents/skills/` "recommended".
18. Devin — Devin Local Customizations — https://docs.devin.ai/desktop/devin-local/customizations — `.devin/rules/*.md`, `trigger` semantiği, Windsurf dosyalarının içe aktarılması.
19. Amp — AGENTS.md — https://ampcode.com/docs/customize/agents-md — cwd/üst dizin/alt ağaç, sistem yolları, `AMP_IGNORE_GUIDANCE_FILES`.
20. Amp — Skills — https://ampcode.com/docs/customize/skills — 11 maddelik öncelik listesi, özyineleme derinliği.
21. Amp — "From AGENT.md to AGENTS.md" — https://ampcode.com/news/AGENTS.md — isim değişikliğinin gerekçesi ve tarih.
22. Cline — Rules — https://docs.cline.bot/customization/cline-rules — desteklenen kural türleri tablosu (AGENTS.md dahil), global dizin.
23. Cline — Skills — https://docs.cline.bot/customization/skills — `.cline/skills/`, global Windows yolu, öncelik.
24. Roo Code — Custom Instructions — https://roocodeinc.github.io/Roo-Code/features/custom-instructions — `.roo/rules/`, AGENTS.md bölümü ve `roo-cline.useAgentRules`.
25. Kilo — "Thank you, Roo!" — https://blog.kilo.ai/p/thank-you-roo — Roo Code'un 15 Mayıs 2026'da arşivlendiği iddiası (ikincil; Roo'nun kendi duyurusu bulunamadı).

İkincil kaynaklar (yalnızca boşluk kapatan, tek başına karar dayanağı olmayan):

26. skillscli — desteklenen ajanlar matrisi — https://github.com/NSXBet/skillscli/blob/main/README.md — Qoder `.qoder/skills/`, Trae `.trae/skills/` satırları.
27. Agent Sandbox Registry — skill kurulum rehberi — https://registry.agent-sandbox.cn/source/agent-sandbox/docs/en/guide/agent-skill-installation.md — Qoder proje-kullanıcı dizin ayrımı.
28. AGENTS.md standardı — https://agents.md/ — biçimin tanımı ("README for agents").

## 3. Bulgular
<!-- @id:FINDINGS @required:true -->

### 3.1 Özet tablo

| Platform | Bağlam/oturum mekanizması | Talimat yolu | Skill dizini | `AGENTS.md`? | Makine config kökü | Kanıt düzeyi |
|---|---|---|---|---|---|---|
| **Kiro** (AWS) | Steering + agent hooks; `inclusion: always/fileMatch/manual/auto` frontmatter | `.kiro/steering/*.md`, `~/.kiro/steering/`, ayrıca `AGENTS.md` | `.kiro/skills/`, `~/.kiro/skills/` | **Evet — otomatik, alt dizinlerde de** | `~/.kiro/` | Birincil [1][2] |
| **Cursor** | Rules (Always / Intelligent / Specific Files / Manual); Team → Project → User önceliği | `.cursor/rules/*.mdc`, `AGENTS.md` (kök + alt dizin) | `.agents/skills/`, `.cursor/skills/`, `~/.agents/skills/`, `~/.cursor/skills/` | **Evet — otomatik** | `~/.cursor/` (`cli-config.json`) | Birincil [3][4] |
| **Windsurf** | Rules + Memories + Workflows (`/<ad>` ile elle) + Skills; `trigger: always_on/model_decision/glob/manual` | `.windsurf/rules/*.md`, `~/.codeium/windsurf/memories/global_rules.md`, `AGENTS.md` | `.windsurf/skills/`, `~/.codeium/windsurf/skills/` | **Evet — Rules motorundan geçer** (kök always-on, alt dizin glob) | `~/.codeium/windsurf/` | Birincil [5][6] |
| **Zed** | "Instructions" (always-on) + Skills; Rules kavramı kaldırıldı | **İlk eşleşen tek dosya:** `.rules` → `.cursorrules` → `.windsurfrules` → `.clinerules` → `.github/copilot-instructions.md` → `AGENT.md` → `AGENTS.md` → `CLAUDE.md` → `GEMINI.md` | `~/.agents/skills/`, `<worktree>/.agents/skills/` | **Evet — ama listede 7. sırada; önceki dosya varsa okunmaz** | `%APPDATA%\Zed\` / `~/.config/zed/` | Birincil [7][8] |
| **Trae** (ByteDance) | Rules + Memories + Hooks + Skills | `.trae/rules/` (proje), global kurallar ana dizinde; `AGENTS.md` **içe aktarılır** | `.trae/skills/` (ikincil) | **Kısmen — "Import AGENTS.md" (elle), otomatik okuma doğrulanamadı** | `~/.trae/` (doğrulanamadı) | Kısmi [9][10][26] |
| **Qoder** (Alibaba) | Rules + Quest/Agent modu; 4 kural tipi, 100k karakter tavanı | `.qoder/rules/` (serbest .md), `AGENTS.md` | `.qoder/skills/` (ikincil) | **Evet — "copy your AGENTS.md ... automatically recognized"; çakışmada rules kazanır** | `~/.qoder/` (doğrulanamadı) | Birincil (rules) [11] |
| **Antigravity** (Google) | Rules + Skills; kural frontmatter `trigger` | `<dir>/AGENTS.md`, `<dir>/.agents/AGENTS.md`, `.agents/rules/*.md` (+ eski `.agent/rules`) | `.agents/skills/`, `~/.gemini/config/skills/` | **Evet — otomatik, dizin kapsamlı, frontmatter'sız** | `~/.gemini/` | Birincil [12][13] |
| **CodeBuddy** (Tencent) | Project/User rules (`Always / Agent Requested / Manual`) + `CODEBUDDY.md` | `.codebuddy/rules/<ad>/RULE.mdc`, `CODEBUDDY.md` | `.codebuddy/skills/`, `~/.codebuddy/skills/` | **Evet — yalnız yedek: `CODEBUDDY.md` yoksa** | `~/.codebuddy/` | Birincil (kural), ikincil (skill) [14][15] |
| **Devin** (Cognition) | Rules + Skills + Playbooks + Knowledge; Devin Local'de `trigger` frontmatter | `AGENTS.md` / `AGENT.md` / `AGENTS.local.md` (her dizin), `.devin/rules/*.md`, `.devin/global_rules.md` | `.agents/skills/` (önerilen), `.devin/skills/`, `.github/skills/`, `.claude/skills/`, `.cognition/skills/`, `.windsurf/skills/` | **Evet — otomatik; ilk 16 KiB enjekte edilir** | `~/.config/devin/`, `~/.devin/` | Birincil [16][17][18] |
| **Amp** (Sourcegraph) | AGENTS.md + Skills; glob'lu granular guidance | `AGENTS.md` (cwd + üst dizinler + alt ağaç), `$HOME/.config/amp/AGENTS.md`, sistem yolu | `.agents/skills/`, `~/.config/agents/skills/`, `~/.agents/skills/`, `~/.config/amp/skills/`, `.claude/skills/` | **Evet — otomatik** | `~/.config/amp/`, `%ProgramData%\ampcode\` | Birincil [19][20][21] |
| **Cline** | Rules + Skills + Workflows (`.clinerules/`) | `.clinerules/`, `.cline/rules/`, `AGENTS.md`, `~/.agents/AGENTS.md` | `.cline/skills/`, `.clinerules/skills/`, `.claude/skills/`, `~/.cline/skills/` | **Evet — kök + global `~/.agents/AGENTS.md`** | `%USERPROFILE%\Documents\Cline\Rules` | Birincil [22][23] |
| **Roo Code** | Custom modes + rules + Prompts sekmesi | `.roo/rules/`, `.roo/rules-{mode}/`, `.roorules`, `AGENTS.md` | doğrulanmadı (rules katmanı var) | **Evet — `roo-cline.useAgentRules` (varsayılan true)** | `%USERPROFILE%\.roo\` | Birincil (doküman), ikincil (kapanış) [24][25] |

> Not: `AGENTS.md` sütunundaki "otomatik", üreticinin dokümanında ek yapılandırma olmadan okunduğunun yazması demek. Trae bu testi geçmiyor: dokümanında "Import AGENTS.md" ifadesi var, otomatik tarama iddiası yok.

### 3.2 Ortak örüntü: iki katman, dört isim

1. **Kalıcı talimat katmanı** her platformda var; adı farklı: steering (Kiro), rules (Cursor, Windsurf, Trae, Qoder, Antigravity, CodeBuddy, Cline, Roo), instructions (Zed), "customizations/rules" (Devin Local), guidance (Amp). Hepsi oturum başında sistem istemine enjekte ediyor. Kanıt: [1] "Steering gives Kiro persistent knowledge about your project"; [3] "rule contents are included at the start of the model context"; [14] "its content is automatically injected at the beginning of the context information".
2. **Tetikleme taksonomisi yakınsadı:** dört mod hemen her üründe aynı: her zaman açık / model kararı (description ile) / dosya glob'u / elle (`@` veya `/`). Kiro `inclusion`, Windsurf+Antigravity+Devin `trigger`, Cursor `alwaysApply`+`description`+`globs`, Cline `paths` frontmatter. Kanıt: [1][5][12][18][3][22].
3. **Skill katmanı 2025-2026'da standartlaştı:** 12 ürünün 10'unda `SKILL.md` + `name`+`description` frontmatter'ı **doğrulandı**; Agent Skills standardına atıf yapılıyor. Kanıt: [2][4][6][8][13][17][20][23].
4. **`.agents/skills/` fiilî ortak kök:** Cursor, Zed, Antigravity, Devin (önerilen), Amp, Cline (`.claude/skills` yanında) bu yolu okuyor. Kanıt: [4] "`.agents/skills/` — Project-level"; [8] "Global `~/.agents/skills/`, Project-local `<worktree>/.agents/skills/`"; [13] "`<workspace-root>/.agents/skills/<skill-folder>/`"; [17] "`.agents/skills/<skill-name>/SKILL.md` (recommended)"; [20] "`.agents/skills/` in the project and searched parent directories"; [23] ".claude/skills/" proje listesinde.

### 3.3 `AGENTS.md` tüketimi — net cevap

**10/11 canlı platform kök `AGENTS.md`'yi ek yapılandırma olmadan okuyor.** Ayrıntılar aynı değil:

- **Kiro:** "Kiro supports providing steering directives via the AGENTS.md standard... AGENTS.md files do not support inclusion modes and are always included." Üstelik "AGENTS.md files are also discovered in subdirectories throughout your workspace." [1]
- **Cursor:** "Cursor supports AGENTS.md in the project root and subdirectories." Ayrıca `.cursor/rules` içindeki düz `.md` dosyası **yok sayılıyor**: "A plain `.md` file in `.cursor/rules` is ignored... If you prefer plain markdown, use AGENTS.md instead." [3]
- **Windsurf:** "AGENTS.md — Any directory in your workspace — Processed by the same Rules engine — root-level = always-on, subdirectory = auto-glob for that directory." [5]
- **Zed:** "Zed supports `AGENTS.md` as the primary instruction file." **Ama** proje tarafında ilk eşleşen dosya kazanıyor; `.rules` veya `.cursorrules` varsa `AGENTS.md` okunmaz. [7]
- **Qoder:** "Qoder IDE rules are now compatible with AGENTS.MD... Simply copy your AGENTS.md file to your project directory... In case of conflicts between AGENTS.md content and rules content, rules content takes precedence." [11]
- **Antigravity:** "You can place an `AGENTS.md` or `GEMINI.md` file—or a `.agents/rules/` directory—in any subdirectory"; "AGENTS.md and GEMINI.md do not use frontmatter... keeps it continuously active (`always_on`)." [12]
- **CodeBuddy:** "when `AGENTS.md` exists in the project root directory but `CODEBUDDY.md` doesn't, `CodeBuddy` will automatically load the complete content of `AGENTS.md`." Yani `CODEBUDDY.md` varsa `AGENTS.md` devre dışı. [14]
- **Devin:** "Just put an `AGENTS.md` file in your project root (or anywhere else). Devin will look for the file before it starts coding." 16 KiB'ten sonrası otomatik enjekte edilmiyor. [16]
- **Amp:** cwd + üst dizinler + alt ağaç; `AGENTS.md` yoksa `AGENT.md` veya `CLAUDE.md` yedeği. [19] Amp bu ismi Ağustos 2025'te AGENT.md'den çevirdi: "Amp will look for `AGENTS.md` files (while staying backwards compatible...)". [21]
- **Cline:** "AGENTS.md | `AGENTS.md`, `~/.agents/AGENTS.md` | Standard format for cross-tool compatibility." [22]
- **Roo:** "Roo Code also supports loading rules from an `AGENTS.md` (or `AGENT.md` as fallback) file in your workspace root... Automatically loaded by default." [24]
- **Trae:** dokümanında "Import AGENTS.md" ifadesi görünüyor; otomatik okuma iddiası **yok**. [9]

### 3.4 Üç tuzak (Keel için doğrudan risk)

1. **Zed'de sessiz gölgeleme.** Projede `.rules`, `.cursorrules`, `.clinerules` gibi bir dosya varsa Zed `AGENTS.md`'yi hiç okumaz — hata vermez. [7]
2. **CodeBuddy'de `CODEBUDDY.md` önceliği.** İkisi birlikte varsa `AGENTS.md` yüklenmez; "shim yok" kuralı burada lehimize (tek dosya = `AGENTS.md`). [14]
3. **Roo Code arşivlendi.** 15 Mayıs 2026'da depo arşivlendiği bildirildi (ikincil kaynak; Roo'nun kendi duyurusu bulunamadı). [25] Doküman sitesi hâlâ ayakta, bu yüzden "Roo destekliyor" satırı teknik olarak doğru ama ürün ölü.

### 3.5 Ürün haberleri (tespit matrisini etkiler)

- **Windsurf markası Devin Desktop'a taşınıyor.** Cognition dokümanlarında Windsurf artık "Windsurf Plugins" ve "Cascade (legacy)" başlıkları altında; Devin Local "next-generation agent harness" olarak tanımlanıyor ve Windsurf kuralları içe aktarılıyor: "The legacy `.windsurf/rules/*.md`, `.windsurf/global_rules.md`, and `.windsurfrules` files are imported by default." [18] `docs.windsurf.com` hâlâ yayında [5][6], yani iki yüzey bir süre birlikte var.
- **Trae'de marka birleşmesi.** "TraeCode and TraeWork is merged into the all-new TRAE" — eski doküman yolları (`docs.trae.ai/ide/...`) hâlâ yayında ama ürün iki modlu tek uygulamaya dönüştü. [9][10]
- **Roo → Kilo göçü.** Roo'nun devamı olarak Kilo Code konumlanıyor. [25]

### 3.6 Bizim kitapla kesişim (yerel kanıt)

| Olgu | Yer | Sonuç |
|---|---|---|
| "Shim yok" kuralı | `docs/adr/0001-Keel-ve-projects-birlikte.md:20` — "Ajan sözleşmesi tek dosyadır: **`AGENTS.md`**. Araç-özel dosya (`.cursor/rules`, `.github/copilot-instructions.md`, `CLAUDE.md`) üretilmez" | Bu araştırma kuralı **doğruluyor**: 10/11 platform `AGENTS.md`'yi zaten okuyor, kopya talimat dosyası gereksiz. |
| Skill kökümüz | `skills/<slug>/SKILL.md` (12 skill) | Hiçbir platform `skills/` kökünü **okumuyor**; platformların aradığı ad `.agents/skills/`. Yani Keel'in skill'leri bugün hiçbir editör tarafından otomatik keşfedilmiyor. |
| `.agents/skills/` yok | `Test-Path .agents\skills` → `False` | Karar gerekiyor: kök adı değişsin mi, yoksa `new-skill` ikinci bir kopya mı yazsın (R2/R7 ruhuna aykırı) — bu araştırmanın kapsamı dışında, §5'te not edildi. |

## 4. Çelişkiler ve boşluklar
<!-- @id:GAPS @required:false -->

- **Trae dokümanı okunamıyor.** `https://docs.trae.ai/ide/rules` ve `/ide/skills` JS ile render ediliyor; `fetch_content` yalnız başlık ve gezinme ağacı döndürdü, `.md` ve `llms.txt` varyantları da gövde vermedi. Yol bilgisi (`Project rules: the .trae/rules/ directory under the project path`) yalnız arama motorunun indekslediği alıntıdan geldi; **birincil metinden doğrulanamadı**. `project_rules.md` dosya adı yalnız ikincil kaynaklarda geçiyor.
- **Qoder skill dizini.** IDE için resmî skills sayfası alınamadı (`docs.qoder.com/user-guide/skills` → geçersiz yanıt; `docs.qoder.com/cli/Skills` → erişilemedi). `.qoder/skills/` yalnız ikincil matrislerde [26][27]; **resmî doğrulama yok**.
- **CodeBuddy iki ayrı doküman ailesi.** Kural sayfası `workbuddy.ai` (Tencent Cloud Code Assistant CodeBuddy), skill sayfası `getcodebuddy.dev` (CodeBuddy Code / CLI). IDE'nin skill dizini resmî olarak doğrulanmadı; `.codebuddy/skills/` CLI dokümanından.
- **Roo kapanışı ikincil.** Arşivleme tarihi (15 Mayıs 2026) Kilo blogundan [25]; Roo'nun kendi duyurusu veya arşivlenmiş depo durumu bu turda doğrulanmadı.
- **"Otomatik okuma" tanımı üreticiler arasında tutarsız.** Kimi ürün "import" diyor (Trae), kimi "compatible" (Qoder), kimi "fallback" (CodeBuddy, Amp'te AGENT.md). Bu yüzden tabloda tek "evet/hayır" yerine nitelik yazıldı.
- **Sürüm numarası yok.** Dokümanların çoğu sürüm etiketi taşımıyor; yalnız Kiro skills sayfası "Page updated: August 4, 2026" damgası veriyor. Bu yüzden tablo tarih damgalı, sürüm damgalı değil.

## 5. Karar önerisi
<!-- @id:DECISION @required:true -->
ADR 0001'in "shim yok" kararı bu taramada **doğrulandı**: canlı 11 platformun 10'u kök `AGENTS.md`'yi ek yapılandırma olmadan okuyor, tek istisna Trae (elle içe aktarma) ve tek ölü ürün Roo. Bu yüzden yeni skill'in işi **talimat dosyası üretmek değil**, oturum başında (a) hangi platformda çalıştığını tespit etmek, (b) `AGENTS.md` + `CONTEXT.md` + `.agents/` üçlüsünün varlığını kontrol etmek, (c) eksikse kurmak ve (d) platformun kendi talimat yüzeyi `AGENTS.md`'yi gölgeliyorsa (Zed'de `.rules`, CodeBuddy'de `CODEBUDDY.md`) bunu **rapor etmek** olmalı. İkinci bulgu ayrı bir karar bekliyor: Keel'in skill kökü `skills/` hiçbir platform tarafından keşfedilmiyor, platformların beklediği ad `.agents/skills/`; bu bir "shim" değil keşif sorunu olduğu için ADR 0001'i ihlal etmeden çözülebilir, ama kök adını değiştirmek geri dönüşü pahalı bir karardır ve kullanıcıya sorulmalıdır.
<!-- @end -->

## 6. Uygulama notu
<!-- @id:ACTIONS @required:false -->
Skill tasarımına girecek girdiler (öncelik sırası):

1. **Tespit matrisi** — platform başına: tespit izi (dosya/dizin veya env), okunan talimat yolu, skill kökü, gölgeleme riski. Bu dosyanın §3.1 tablosu doğrudan matris olarak kullanılabilir; makine okunur hâli `.agents/platforms.json` olabilir (karar: kullanıcı).
2. **Kontrol listesi (shim üretmeden)** — `AGENTS.md` var mı, `CONTEXT.md` var mı, `.agents/{rules,schemas,workflows}` var mı, `scripts/verify.ps1` geçiyor mu.
3. **Gölgeleme uyarısı** — Zed için `.rules`/`.cursorrules`/`.clinerules` varlığı, CodeBuddy için `CODEBUDDY.md` varlığı: "AGENTS.md okunmuyor olabilir" WARN'ı.
4. **Kurulum** — eksikse `init-project.ps1` çağrısı; platforma özel dosya **yazılmaz**.

Bekleyen kararlar: (a) skill kökü `skills/` mi kalacak, `.agents/skills/`'e mi taşınacak; (b) tespit matrisi JSON olarak mı tutulacak; (c) Trae için "kısmi destek" notu skill metnine girecek mi. Üçü de kullanıcı kararı; hiçbiri bu araştırmada uygulanmadı.
<!-- @end -->
