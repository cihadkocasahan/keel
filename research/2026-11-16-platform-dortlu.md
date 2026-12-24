# Platform Dörtlüsü — Oturum Açılışı, Talimat Dosyası, Skill Dizini

- **Tarih:** 2026-11-16
- **Kapsam:** Claude Code · OpenAI Codex · GitHub Copilot · Gemini CLI
- **Amaç:** Yeni yazılacak "platform tespiti + evrensel yapı hizası" skill'i için fact base.
- **Yöntem:** Her platformun kendi resmi dokümanı (birinci el) okundu; kritik maddeler ikinci bir kaynakla (şema dosyası, sürüm matrisi, ikinci doküman sayfası) çapraz doğrulandı. Bu makinedeki gerçek kurulumlar ayrıca kontrol edildi ve dokümanla çelişen yerler §7'de işaretlendi.
- **Kısıt:** ADR 0001 "shim yok" — platforma özel kopya doküman üretilmiyor. Bu rapor, her platformun **ne okuduğunu** söyler; kopya üretmenin gerekli olup olmadığına karar vermez.

## 1. Özet — tek bakışta

| Platform | Oturum başında çalışan mekanizma | Ajanın okuduğu talimat | Skill dizini | `AGENTS.md` okur mu? |
|---|---|---|---|---|
| **Claude Code** | `SessionStart` hook (`startup`/`resume`/`clear`/`compact`/`fork`) | `CLAUDE.md` hiyerarşisi; `AGENTS.md` **koşullu** (v2.1.277+) | `~/.claude/skills/`, `.claude/skills/` | **Evet, koşullu** — `CLAUDE.md` yoksa |
| **Codex** | `SessionStart` hook (`startup`/`resume`/`clear`/`compact`) | `AGENTS.md` zinciri (global → proje kökü → cwd) | `$HOME/.agents/skills`, `.agents/skills` | **Evet, birincil** |
| **Copilot** | `sessionStart` hook (CLI + bulut ajanı) | `.github/copilot-instructions.md`, `.github/instructions/*.instructions.md`, `AGENTS.md` | `.agents/skills`, `.claude/skills`, `.github/skills` | **Yüzeye göre** — evet (VS Code/CLI/bulut), hayır (GitHub.com Chat, JetBrains Chat) |
| **Gemini CLI** | `SessionStart` hook (`startup`/`resume`/`clear`) | `GEMINI.md` hiyerarşisi | `~/.gemini/skills`, `.gemini/skills` (+ `.agents/skills` alias) | **Hayır, varsayılan değil** — `context.fileName` ile açılır |

**Tek cümlelik fark:** Dördü de artık hook tabanlı bir oturum başlangıcı sunuyor, ama **talimat dosyası mutabakatı yok**: yalnız Codex `AGENTS.md`'yi birincil sözleşme sayıyor; Claude Code onu `CLAUDE.md` yoksa okuyor, Copilot yüzeye göre okuyor, Gemini CLI hiç okumuyor.

## 2. Claude Code

### 2.1 Oturum başlangıcı
`SessionStart` hook'u, oturum başladığında veya devam ettiğinde çalışır. Matcher oturumun nasıl başladığını seçer:

| Matcher | Tetiklendiği an |
|---|---|
| `startup` | Yeni oturum |
| `resume` | `--resume`, `--continue`, `/resume` |
| `clear` | `/clear` |
| `compact` | Otomatik veya elle sıkıştırma |
| `fork` | Mevcut oturumdan çatallanan yeni oturum |

- Hook'un düz metin `stdout`'u doğrudan Claude'un bağlamına eklenir; JSON ile `additionalContext`, `sessionTitle`, `reloadSkills` döndürülebilir.
- Ayrıca `Setup` olayı var: yalnız `--init-only`, `--init`, `--maintenance` ile çalışır (CI/script hazırlığı).
- Önemli uyarı (dokümanın kendi metni): "For static context that doesn't require a script, use CLAUDE.md instead." — yani oturum başlangıç metnini hook'a taşımak önerilmiyor.
- **Kanıt:** <https://code.claude.com/docs/en/hooks> → `Hook lifecycle`, `### SessionStart`, `SessionStart decision control`.

### 2.2 Talimat dosyası ve öncelik
Yükleme sırası genişten özele doğru, hepsi **birleştirilir** (biri diğerini ezmez):

| Kapsam | Konum |
|---|---|
| Kurumsal politika | Windows: `C:\Program Files\ClaudeCode\CLAUDE.md` |
| Kullanıcı | `~/.claude/CLAUDE.md` |
| Proje | `./CLAUDE.md` veya `./.claude/CLAUDE.md` |
| Yerel | `./CLAUDE.local.md` (gitignore) |

- cwd ve üstündeki dizinler açılışta; **alt dizinlerdeki dosyalar talep üzerine** (o dizinde bir dosya okununca) yüklenir.
- `@path/to/file` import sözdizimi, en fazla 4 hop.
- `.claude/rules/*.md` — `paths` frontmatter'ı ile dosya desenine bağlanabilir.
- **Kanıt:** <https://code.claude.com/docs/en/memory> → `Choose where to put CLAUDE.md files`, `How CLAUDE.md files load`.

### 2.3 `AGENTS.md` desteği — net cevap
**Evet, ama koşullu ve sürüm bağımlı.** Varsayılan ayar `claude-md-or-agents-md`:

| Depoda ne var | Claude ne okur |
|---|---|
| `AGENTS.md` var; cwd veya üstünde `CLAUDE.md`/`CLAUDE.local.md` yok | `AGENTS.md` |
| `AGENTS.md` var; ama `CLAUDE.md` veya `CLAUDE.local.md` var | **Yalnız `CLAUDE.md` dosyaları** |
| `CLAUDE.md` içinde `@AGENTS.md` importu var | `CLAUDE.md` + import edilen `AGENTS.md` |

- Doğrudan okuma **Claude Code v2.1.277+** gerektirir.
- Açılışta cwd ve üstündeki her `AGENTS.md` ile `.claude/AGENTS.md` okunur; alt dizinlerinki talep üzerine.
- **Okunmayanlar (açık hüküm):** `AGENTS.local.md`, `AGENTS.override.md` ve **`.agents/` dizini altındaki her şey**.
- Ayarlanabilir: `/config` → *Project instructions*; veya `~/.claude/settings.json` içinde `pluginConfigs["cc-plugin-agents-md@builtin"].options.instructionFiles` (`claude-md-and-agents-md` her ikisini de okur).
- **Kanıt:** <https://code.claude.com/docs/en/memory> → `## AGENTS.md`, `When Claude Code reads AGENTS.md`, `Choose which instruction files load`.

> **Keel için kritik sonuç:** Repoda tek bir `CLAUDE.md` belirmesi, `AGENTS.md`'yi Claude Code için **sessizce devre dışı bırakır**. Bu, tespit edilmesi gereken bir "kayma" durumudur (shim üretmeden uyarılabilir).

### 2.4 Skill dizini ve frontmatter
| Konum | Yol |
|---|---|
| Kurumsal | yönetilen ayar dizininde `.claude/skills/<ad>/SKILL.md` |
| Kişisel | `~/.claude/skills/<ad>/SKILL.md` |
| Proje | `.claude/skills/<ad>/SKILL.md` |
| İç içe | `<alt-dizin>/.claude/skills/<ad>/SKILL.md` |
| `--add-dir` ile eklenen dizin | o dizinde `.claude/skills/<ad>/SKILL.md` |

- Frontmatter: **tüm alanlar isteğe bağlı**; yalnız `description` önerilir ("All fields are optional. Only `description` is recommended"). `name` verilmezse klasör adı komut adı olur.
- `.claude/commands/*.md` eski biçim, hâlâ çalışıyor (skill'e taşınması öneriliyor).
- `.agents/skills` **listede yok** — Claude Code bu dizini okumuyor.
- **Kanıt:** <https://code.claude.com/docs/en/skills> → `Choose where skills load`, `Frontmatter reference`.

### 2.5 Klasör ağacı ve env
- `~/.claude` → Windows'ta `%USERPROFILE%\.claude`. `CLAUDE_CONFIG_DIR` ayarlanırsa **tüm** `~/.claude` yolları o dizine taşınır; `~/.claude.json` de aynı şekilde.
- Proje tarafı: `CLAUDE.md`, `.mcp.json`, `.worktreeinclude`, `.claude/{settings.json,settings.local.json,rules/,skills/,commands/,agents/,workflows/,output-styles/,agent-memory/}`.
- Global taraf ek olarak: `~/.claude.json` (uygulama durumu), `projects/<proje>/memory/` (auto memory), `plugins/`.
- **Tespit sinyali:** `CLAUDECODE=1` — Claude Code'un başlattığı alt süreçlerde (Bash/PowerShell aracı, hook komutları, stdio MCP) set edilir; "script Claude Code içinde mi çalışıyor" sorusunun dokümante cevabı.
- **Kanıt:** <https://code.claude.com/docs/en/claude-directory>, <https://code.claude.com/docs/en/env-vars> (`CLAUDECODE`, `CLAUDE_CONFIG_DIR` satırları).

## 3. OpenAI Codex

### 3.1 Oturum başlangıcı
- Hook'lar **varsayılan açık**; kapatmak için `[features] hooks = false` (eski alias `codex_hooks`).
- `SessionStart` olayı **thread kapsamında** çalışır (turn değil). Matcher `source` üzerinde: `startup`, `resume`, `clear`, `compact`.
- Düz metin `stdout` "extra developer context" olarak eklenir; JSON ile `hookSpecificOutput.additionalContext`.
- Kaynaklar: `~/.codex/hooks.json`, `~/.codex/config.toml`, `<repo>/.codex/hooks.json`, `<repo>/.codex/config.toml`. Proje-yerel hook'lar yalnız proje **trusted** ise yüklenir. Yönetilmeyen hook'lar güven incelemesinden geçmeden çalışmaz (`/hooks`).
- Talimat zinciri ise hook'tan bağımsız: **her run'ın başında** kurulur (TUI'de oturum başında).
- **Kanıt:** <https://developers.openai.com/codex/hooks> → `Hooks locations`, `SessionStart`; <https://developers.openai.com/codex/guides/agents-md> → giriş paragrafı.

### 3.2 Talimat dosyası ve öncelik
Açık bir öncelik zinciri var:

1. **Global:** `$CODEX_HOME/AGENTS.override.md` varsa o, yoksa `AGENTS.md`. Bu seviyede **yalnız ilk boş olmayan dosya**.
2. **Proje:** proje kökünden (genelde Git kökü) cwd'ye kadar yürür; her dizinde sıra: `AGENTS.override.md` → `AGENTS.md` → `project_doc_fallback_filenames`. Dizin başına **en fazla bir** dosya.
3. **Birleştirme:** kökten cwd'ye doğru eklenir; cwd'ye yakın olan sonda olduğu için öncekini "ezer".

- Boş dosyalar atlanır; toplam boyut `project_doc_max_bytes` (varsayılan **32 KiB**) sınırında kesilir.
- `project_doc_fallback_filenames` ile `TEAM_GUIDE.md` gibi adlar talimat dosyası sayılabilir.
- **Kanıt:** <https://developers.openai.com/codex/guides/agents-md>; anahtar tanımları: <https://developers.openai.com/codex/config-reference> (`project_doc_max_bytes`, `project_doc_fallback_filenames`, `project_root_markers`).

### 3.3 Skill dizini ve frontmatter
| Kapsam | Konum |
|---|---|
| `REPO` | `$CWD/.agents/skills`, `$CWD/../.agents/skills`, `$REPO_ROOT/.agents/skills` |
| `USER` | `$HOME/.agents/skills` |
| `ADMIN` | `/etc/codex/skills` |
| `SYSTEM` | Codex ile paketlenmiş |

- `SKILL.md` **`name` ve `description` içermek zorunda**. İsteğe bağlı `scripts/`, `references/`, `assets/`, `agents/openai.yaml` (görünüm, `policy.allow_implicit_invocation`, bağımlılıklar).
- İlk skill listesi bağlamın en fazla **%2**'sini (bilinmiyorsa 8.000 karakter) kullanır; çok skill varsa açıklamalar kısaltılır.
- Devre dışı bırakma: `[[skills.config]] path = "..." / enabled = false`.
- **Kanıt:** <https://developers.openai.com/codex/skills> → `Where skills live` tablosu, `SKILL.md` zorunluluğu; `skills.config` anahtarları: <https://developers.openai.com/codex/config-reference>.

### 3.4 Klasör ağacı ve env
- `CODEX_HOME` (varsayılan `~/.codex`): `config.toml`, `hooks.json`, `AGENTS.md`, `skills/`.
- Proje tarafı: `.codex/config.toml`, `.codex/hooks.json` — **yalnız proje güvenilirse** yüklenir; güvenilmeyen projede proje katmanı tümden atlanır (`projects.<path>.trust_level`).
- Profil dosyaları: `$CODEX_HOME/<profil>.config.toml` (`--profile`).
- **Kanıt:** <https://developers.openai.com/codex/config-reference> → `## config.toml` giriş paragrafı ve `projects.<path>.trust_level`.

## 4. GitHub Copilot

### 4.1 Talimat dosyası ve öncelik — üç tür
| Tür | Dosya | Not |
|---|---|---|
| Depo geneli | `.github/copilot-instructions.md` | Tüm isteklerde |
| Yola özel | `.github/instructions/NAME.instructions.md` | `applyTo` (glob) frontmatter zorunlu; `excludeAgent: "code-review" \| "cloud-agent"` |
| Ajan talimatı | `AGENTS.md` (depoda herhangi bir yerde) | **"the nearest `AGENTS.md` file in the directory tree will take precedence"**; alternatif olarak kökte tek `CLAUDE.md` veya `GEMINI.md` |

- Öncelik: **kişisel > depo > kuruluş**; ama "all sets of relevant instructions are provided" — yani öncelik sıralaması, hepsinin verilmediği anlamına gelmiyor.
- **Kanıt:** <https://docs.github.com/en/copilot/how-tos/configure-custom-instructions/add-repository-instructions> → `Creating custom instructions`, `Custom instructions in use`.

### 4.2 Yüzeye göre `AGENTS.md` — asıl fark burada
| Yüzey | `AGENTS.md` okur mu? |
|---|---|
| Copilot cloud agent (GitHub.com) | Evet (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`) |
| Copilot code review | Evet (+ `REVIEW.md`) |
| Copilot CLI | Evet (+ kişisel `~/.copilot/copilot-instructions.md`) |
| VS Code — Copilot Chat | Evet — *ama* "Support of `AGENTS.md` files outside of the workspace root is currently turned off by default" |
| JetBrains — Copilot Chat | **Hayır** (yalnız kişisel + depo geneli + yola özel) |
| GitHub.com — Copilot Chat | **Hayır** (yalnız kişisel + depo geneli + kuruluş) |

- **Kanıt:** <https://docs.github.com/en/copilot/reference/custom-instructions-support> → `GitHub.com`, `Visual Studio Code`, `JetBrains IDEs`, `Copilot CLI` bölümleri.

### 4.3 Oturum başlangıcı
- `sessionStart` olayı: "A new or resumed session begins", `additionalContext` enjekte edebilir (opsiyonel).
- Yükleme kaynakları (CLI): politika dosyaları → `.github/hooks/*.json` → `~/.copilot/hooks/` → `.github/copilot/settings.json` / `settings.local.json` içindeki `hooks` bloğu → `~/.copilot/settings.json` → plugin hook'ları. Hepsi birleştirilir.
- **Cross-tool okuma:** CLI, depodaki `.claude/settings.json` ve `.claude/settings.local.json` dosyalarını da okur.
- Bulut ajanında yalnız `.github/hooks/*.json` vardır ve sadece `bash` alanı dikkate alınır.
- `COPILOT_HOME` set edilirse kullanıcı hook dizini `$COPILOT_HOME/hooks/` olur.
- **Kanıt:** <https://docs.github.com/en/copilot/reference/hooks-reference> → `Hooks locations`, `Hook events` tablosu, `Prompt hooks` (`sessionStart`).

### 4.4 Skill dizini ve frontmatter
| Tür | Konum |
|---|---|
| Proje | `.github/skills`, `.claude/skills`, `.agents/skills` |
| Kişisel | `~/.copilot/skills`, `~/.claude/skills`, `~/.agents/skills` |

- Frontmatter **zorunlu**: `name` (evet) + `description` (evet). `name` yalnız küçük harf/rakam/tire, **üst klasör adıyla birebir aynı** olmalı, ≤64 karakter; `description` ≤1024 karakter. "Names with invalid characters cause the skill to silently fail to load."
- **Kanıt:** <https://docs.github.com/en/copilot/concepts/agents/about-agent-skills>; frontmatter tablosu: <https://code.visualstudio.com/docs/copilot/customization/agent-skills> → `SKILL.md file format`.

### 4.5 Klasör ağacı ve env
- `~/.copilot` (Windows `%USERPROFILE%\.copilot`): `hooks/`, `skills/`, `settings.json`, `copilot-instructions.md`, `instructions/`.
- Kurumsal politika: `C:\ProgramData\GitHub\Copilot\policy.d\*.json` + `HKLM\Software\Policies\GitHub\Copilot` (Windows).
- Repo: `.github/copilot-instructions.md`, `.github/instructions/`, `.github/hooks/`, `.github/skills/`, `.github/copilot/settings.json`.
- **Kanıt:** <https://docs.github.com/en/copilot/reference/hooks-reference> → `Hooks locations` / `Policy hooks`.

## 5. Gemini CLI

### 5.1 Oturum başlangıcı
- `SessionStart`: "When a session begins (startup, resume, clear)" — etkisi *Inject Context*.
- `settings.json` içinde `hooks` anahtarı; öncelik **proje > kullanıcı > sistem > extensions** (hepsi birleşmez, öncelik sırası).
- Sert kural: hook `stdout`'unda **yalnız** son JSON nesnesi olabilir; tek bir `echo` bile ayrıştırmayı bozar ve CLI "Allow" varsayar. Log `stderr`'e.
- Hook ortam değişkenleri: `GEMINI_PROJECT_DIR`, `GEMINI_SESSION_ID`, `GEMINI_CWD` (+ uyumluluk için `CLAUDE_PROJECT_DIR`).
- **Kanıt:** <https://github.com/google-gemini/gemini-cli/blob/main/docs/hooks/index.md> → `Hook events`, `Strict JSON requirements`, `Configuration`, `Environment variables`.

### 5.2 Bağlam dosyası ve hiyerarşi
1. **Global:** `~/.gemini/GEMINI.md`
2. **Ortam/çalışma alanı:** workspace dizinleri ve üst dizinlerdeki `GEMINI.md`
3. **JIT:** bir araç dosyaya/dizine eriştiğinde, o dizin ve güvenilir köke kadar üst dizinler taranır

- Hepsi birleştirilir, her prompt ile gönderilir. `/memory show`, `/memory reload`. `@file.md` import desteği.
- Alt çizgi: footer'da yüklenen bağlam dosyası sayısı görünür.
- **Kanıt:** <https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/gemini-md.md> → `Understand the context hierarchy`.

### 5.3 `AGENTS.md` — net cevap: **varsayılan değil**
- Varsayılan dosya adı `GEMINI.md`. `AGENTS.md` ancak ayarla okunur:
  ```json
  { "context": { "fileName": ["AGENTS.md", "CONTEXT.md", "GEMINI.md"] } }
  ```
- **Doküman çelişkisi (kayda geçti):** `docs/cli/gemini-md.md` → `context.fileName` (nesne biçimi); `docs/cli/configuration.md` → üst düzey `contextFileName` (string). **Şema dosyası hakem:** `schemas/settings.schema.json` içinde `contextFileName` **0** kez, `context.fileName` **1** kez geçiyor ve `fileName` "The name of the context file or files to load into memory" olarak tanımlı. Yani kanonik anahtar `context.fileName`; `configuration.md` bu noktada eski.
- **Kanıt:** <https://github.com/google-gemini/gemini-cli/blob/main/schemas/settings.schema.json>; <https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/configuration.md> → `contextFileName`.

> **Keel için sonuç:** Gemini CLI'da `AGENTS.md`'yi okutmak **shim dosyası gerektirmiyor** — tek satır ayar (`context.fileName` dizisine ekleme). ADR 0001 ile çelişmez; ama varsayılan olarak okunmadığı için skill'in bunu **elle kurması/uyarması** gerekir.

### 5.4 Skill dizini ve frontmatter
| Kapsam | Konum | Öncelik |
|---|---|---|
| Yerleşik | CLI ile paketli | En düşük |
| Extension | kurulu extension'lar | ↑ |
| Kullanıcı | `~/.gemini/skills/` **veya** `~/.agents/skills/` | ↑ |
| Çalışma alanı | `.gemini/skills/` **veya** `.agents/skills/` | En yüksek |

- Aynı kapsamda **`.agents/skills/` alias'ı `.gemini/skills/`'ten önce** gelir. Dokümanın kendi ifadesi: "The `.agents/skills/` alias provides an interoperable path ... compatible across different AI tools."
- Keşif **oturum başında** yapılır: tüm etkin skill'lerin yalnız `name` + `description`'ı sistem promptuna enjekte edilir. Model `activate_skill` aracını çağırır → kullanıcı onayı → `SKILL.md` gövdesi + dizin erişimi verilir.
- Frontmatter: `name` + `description` (skill-creator'ın ürettiği standart).
- **Kanıt:** <https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/skills.md> → `Discovery tiers`, `Precedence and aliases`; <https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/creating-skills.md> → `Define the skill (SKILL.md)`.

### 5.5 Klasör ağacı ve env
- `~/.gemini`: `GEMINI.md`, `settings.json`, `skills/`, `tmp/<proje-hash>/shell_history`.
- Proje: `.gemini/settings.json`, `.gemini/skills/`, `.gemini/.env`. `.env` yükleme sırası: cwd → üst dizinler → `~/.env`.
- Sistem ayarı: `/etc/gemini-cli/settings.json`, Windows `C:\ProgramData\gemini-cli\settings.json`, macOS `/Library/Application Support/GeminiCli/settings.json`; `GEMINI_CLI_SYSTEM_SETTINGS_PATH` ile ezilir.
- **Ayar dizinini değiştiren dokümante bir env değişkeni bulunamadı** (`GEMINI_CLI_HOME` araması `docs/cli/configuration.md`, `cli-reference.md`, `settings.md` içinde 0 sonuç).
- **Kanıt:** <https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/configuration.md> → `Settings files`, `Environment variables and .env files`.

## 6. Asıl ayrım: `.agents/skills` yakınsaması ve Claude Code istisnası

Üç platform **aynı** proje skill dizinini okuyor:

| Dizin | Codex | Copilot | Gemini CLI | Claude Code |
|---|---|---|---|---|
| `.agents/skills/<ad>/SKILL.md` | ✅ (`$REPO_ROOT/.agents/skills`) | ✅ | ✅ (alias, öncelikli) | ❌ (dokümanda yok; `.agents/` altı açıkça "not read") |
| `.claude/skills/<ad>/SKILL.md` | ❌ | ✅ | ❌ | ✅ |
| `.gemini/skills/<ad>/SKILL.md` | ❌ | ❌ | ✅ | ❌ |
| `.github/skills/<ad>/SKILL.md` | ❌ | ✅ | ❌ | ❌ |
| Keel'in bugünkü `skills/<ad>/SKILL.md` | ❌ | ❌ | ❌ | ❌ |

**Okuma:** Keel'in bugünkü `skills/` dizini **dört platformun hiçbiri tarafından otomatik okunmuyor** — Keel oraya kendi üretim hattı olarak bakıyor (`new-skill.ps1` vb.), ajanlar ise platform dizinlerine bakıyor. Aradaki köprüyü kuran tek ortak ad `.agents/skills`.

**Sonuç:** ADR 0001'in "shim yok" ilkesiyle uyumlu tek çok-platformlu skill kökü `.agents/skills`. Claude Code bu kökü okumadığı için orada iki seçenek kalıyor: (a) skill'i Claude Code'da `--add-dir`/`.claude/skills` üzerinden ayrı kurmak, (b) Claude Code'da skill'in "yok" durumunu kabul edip yalnız `AGENTS.md` sözleşmesiyle çalışmak. Bu bir karar; bu rapor karar vermiyor.

## 7. Doküman ↔ makine çelişkileri ve doğrulanamayanlar

| # | Durum | Kanıt | Sonuç |
|---|---|---|---|
| 1 | Codex dokümanı kullanıcı skill dizini olarak yalnız `$HOME/.agents/skills` diyor; bu makinede `~/.codex/skills` altında 500+ skill var | <https://developers.openai.com/codex/skills> vs. `$env:USERPROFILE\.codex\skills` | **Doğrulanamadı.** Yerel dizin bir marketplace/plugin artığı olabilir; Codex'in onu taradığına dair doküman yok. Skill tespiti bu yola güvenmemeli. |
| 2 | Gemini `contextFileName` vs `context.fileName` | §5.3 | Kanonik olan `context.fileName` (şema). Doküman çelişkisi yazıldı. |
| 3 | Keel'in `skills/` dizini hiçbir platformda okunmuyor | §6 tablosu | Tasarım boşluğu; yeni skill'in gündemine girmeli. |
| 4 | `AGENTS.override.md` üç platformda farklı anlamda | Claude Code: **okunmaz** (<https://code.claude.com/docs/en/memory>); Codex: aynı dizinde `AGENTS.md`'yi **ezer** (<https://developers.openai.com/codex/guides/agents-md>); Copilot/Gemini: dokümanda yok | Ortak ada sahip dosya, üç farklı davranış. Keel bu adı kullanmamalı. |
| 5 | Bu makinede `~/.claude` yok | `Test-Path $env:USERPROFILE\.claude` → False | Claude Code kurulu değil; §2'nin tamamı doküman kanıtına dayanıyor, yerel gözleme değil. |
| 6 | Gemini CLI ayar dizinini değiştiren env değişkeni | 3 dokümanda 0 sonuç | Yok kabul edildi; "doğrulanamadı" değil, "dokümante değil". |

## 8. Yeni skill için tespit sinyalleri (kanıta dayalı)

| Sinyal | Platform | Güven |
|---|---|---|
| `CLAUDECODE=1` | Claude Code (alt süreç) | Dokümante, yüksek — ama yalnız araç/hook alt sürecinde, modelin kendi bağlamında değil |
| `CLAUDE_CONFIG_DIR` set ise | Claude Code | Yüksek |
| `CODEX_HOME` set ise / `~/.codex/config.toml` varsa | Codex | Yüksek |
| `COPILOT_HOME` set ise / `~/.copilot` varsa | Copilot | Yüksek (hook referansı) |
| `GEMINI_CLI_SYSTEM_SETTINGS_PATH` | Gemini CLI (yalnız sistem ayarı) | Orta — kullanıcı dizinini göstermez |
| `GEMINI.md` + `~/.gemini/settings.json` | Gemini CLI | Orta (dolaylı marker) |
| `.agents/skills` varlığı | Codex / Copilot / Gemini **ortak** | Yüksek ama **ayırt edici değil** |

**Pratik sonuç:** Env tek başına platform ayrımı için yeterli değil (özellikle Gemini). Skill, klasör ağacı + marker dosyası + (varsa) env üçlüsünü birlikte değerlendirmeli; hiçbiri kesin değilse "bilinmiyor" demeli — uydurmamalı (Keel'in R3 kuralı).

## 9. Kaynaklar

**Claude Code**
- <https://code.claude.com/docs/en/memory> — `CLAUDE.md` hiyerarşisi, `AGENTS.md` koşulları
- <https://code.claude.com/docs/en/hooks> — `SessionStart`, matcher'lar, `additionalContext`
- <https://code.claude.com/docs/en/skills> — skill konumları, frontmatter
- <https://code.claude.com/docs/en/claude-directory> — `~/.claude` ağacı, `CLAUDE_CONFIG_DIR`
- <https://code.claude.com/docs/en/env-vars> — `CLAUDECODE`, `CLAUDE_CONFIG_DIR`

**OpenAI Codex**
- <https://developers.openai.com/codex/guides/agents-md> — talimat zinciri, 32 KiB sınırı
- <https://developers.openai.com/codex/hooks> — hook kaynakları, `SessionStart`
- <https://developers.openai.com/codex/skills> — skill kapsamları, frontmatter zorunluluğu
- <https://developers.openai.com/codex/config-reference> — `~/.codex/config.toml`, `project_doc_*`, `skills.config`

**GitHub Copilot**
- <https://docs.github.com/en/copilot/how-tos/configure-custom-instructions/add-repository-instructions> — üç talimat türü, en yakın `AGENTS.md`
- <https://docs.github.com/en/copilot/reference/custom-instructions-support> — yüzey matrisi
- <https://docs.github.com/en/copilot/reference/hooks-reference> — `sessionStart`, hook konumları, `COPILOT_HOME`
- <https://docs.github.com/en/copilot/concepts/agents/about-agent-skills> — skill dizinleri
- <https://code.visualstudio.com/docs/copilot/customization/agent-skills> — frontmatter zorunlulukları

**Gemini CLI**
- <https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/gemini-md.md> — bağlam hiyerarşisi, `context.fileName`
- <https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/configuration.md> — ayar katmanları, env
- <https://github.com/google-gemini/gemini-cli/blob/main/docs/hooks/index.md> — `SessionStart`, JSON disiplini
- <https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/skills.md> — keşif katmanları, `.agents/skills` alias
- <https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/creating-skills.md> — `SKILL.md` frontmatter
- <https://github.com/google-gemini/gemini-cli/blob/main/schemas/settings.schema.json> — `context.fileName` (kanonik)
