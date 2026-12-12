# agent-env-setup

Agentic AI ile geliştirme yapılan projeler için **ortak çalışma düzeni (kit)** ve **üretim fabrikası**.
Buradaki düzen, klasöre giren herhangi bir ajanın (Claude Code, Copilot, Codex, Gemini CLI, Cursor…) ek açıklama olmadan nereden başlayacağını, hangi şablonu nasıl dolduracağını ve işi ne zaman "bitti" sayacağını bilmesini sağlar.

## Bilgisayara kurulum

Kiti bir kez kurarsın; ajan araçları ve projeler kiti nerede olursan ol bulur. Node 18 ve üstü yeterli, PowerShell gerekmez.

```bash
# Kit klonunun içinden (araç seçmezsen makinede bulunanlar seçilir)
node scripts/kit.mjs install --claude --codex
node scripts/kit.mjs install --dry-run          # önce planı gör

# Tek satır: Linux/macOS ve Windows
AGENT_KIT_REPO=<git-url> curl -fsSL <raw-url>/install.sh | sh -s -- --claude --codex
$env:AGENT_KIT_REPO="<git-url>"; irm <raw-url>/install.ps1 | iex

# npm paketi (yayımlandıktan sonra)
npx agent-env-setup install --claude --codex
npm i -g agent-env-setup && kit install --all

node scripts/kit.mjs uninstall                  # geri al (kit klasörü kalır)
```

Kaydedilen: yapılandırma dosyası (Windows `%APPDATA%\agent-env-setup\config.json`, diğerleri `~/.config/agent-env-setup/config.json`) ve `AGENT_KIT_DIR` (Windows kullanıcı ortamı, Linux/macOS `~/.profile` içinde işaretli blok). Araçların kullanıcı skill klasörüne `project-bootstrap` ve `kit-kurulum` kurulur; Linux/macOS'ta `~/.local/bin/kit` komutu eklenir. Ajan yolu: `skills/kit-kurulum/SKILL.md`.

## Dört döngü

**1. Kütüphane döngüsü** — "bana şu iş için skill / ekip lazım":

```bash
node scripts/kit.mjs new-team "Özellik Teslimi"                          # teams/<slug>/TEAM.md + members/
node scripts/kit.mjs new-skill "Spec Yazımı" --team ozellik-teslimi       # ekip üyesi skill
node scripts/kit.mjs new-skill "Sözleşme İncelemesi"                     # tek başına skill
node scripts/kit.mjs new-skills designer/briefs/rust-pack.json          # brif → N skill (mix)
node scripts/kit.mjs extend-skill rust-db "rust-db-backend" --project projects/veri-api
```

Sorular sorulur, cevaplar `.answers/` altında saklanır, çıktı `SKILL.md` / `TEAM.md` olur. Aynı cevapları düzelterek tekrar çalıştırmak yeterlidir. Betikler Node'a devreder; aynı komutlar `node scripts/kit.mjs new-team "<Ad>"`, `new-skill`, `new-skills`, `extend-skill`, `new-template`, `new-kit`, `team` olarak da çalışır.

**2. Tasarım döngüsü** — "yeni bir doküman tipi lazım":

```bash
node scripts/kit.mjs new-template designer/briefs/research.json
```

Brif (bölümler + sorular) → `templates/research.md` + `.agents/schemas/research.json`. Şablon ile şema ayrışamaz: `node scripts/kit.mjs verify` → R14 parite kuralı her anchor için soru arar. Tasarım kuralları: [designer/DESIGNER.md](designer/DESIGNER.md).

**3. Fabrika döngüsü** — "bu makineyi çoğalt" (makineyi üreten makine):

```bash
node scripts/kit.mjs new-kit "Mobil Uygulama Kiti"
```

`kits/<slug>/` altında (git'e girmeyen yerel alan; `-Destination` ile başka yer) tam kopya doğar ve kendi `AGENTS.md`'si sorularla doldurulur. Kopya, kendi şablonlarını (`new-template`) ve kendi projelerini (`init-project`) üretebilir. Her kitin ve projenin kökünde künye vardır: `agent.config.json` (kind, kitVersion, şablonlar, init geçmişi).

**4. Proje döngüsü** — "şu alanda proje aç, yapı projeye özel kurulsun":

Ajan giriş kapısı: `BOOTSTRAP.md`. Gerçek projeler kit reposunun içine değil, `-Path` ile dış klasöre kurulur:

```powershell
# Hafif operasyonel harness (önerilen varsayılan: lite)
node scripts/kit.mjs init "Sipariş Servisi" --path D:/projects/siparis-servisi --profile lite --stack rust --git

# Oturum açılış özeti (-Compact ile kısa mod)
node scripts/kit.mjs context open --compact

# Mevcut / eski projeyi kayıpsız hizala (Brownfield Retrofit)
node scripts/kit.mjs align D:/eski-proje --dry-run
node scripts/kit.mjs align D:/eski-proje --apply

# Bilgisayara kurulum (kit klasörü kaydı + araçlara global skill): yukarıdaki "Bilgisayara kurulum"
node scripts/kit.mjs install

# Tam şablonlu (PRD/spec/story/team) kurulum (full); ikisi de Node'da çalışır
node scripts/kit.mjs init "Sipariş Servisi" --path D:/projects/siparis-servisi --profile full
node scripts/kit.mjs init "Sipariş Servisi" --profile full --path D:\projects\siparis-servisi
```

Sonra `full` profilde dokümanlar aynı hatla üretilir:

```bash
node scripts/kit.mjs ask prd      # soruları sorar     → .answers/prd.json
node scripts/kit.mjs fill prd     # anchor'lara basar  → docs/prd.md
node scripts/kit.mjs verify               # denetler           → 0 FAIL
```

**5. Kit tazeleme** — kit kökünde düzelt, tek komutla her yere taşı:

```bash
node scripts/kit.mjs upgrade D:\projects\siparis --dry-run   # kilitli lite proje: plan, sonra uygula
node scripts/kit.mjs adopt D:\projects\eski --dry-run      # kilitsiz eski lite proje
node scripts/kit.mjs sync --external D:/projects/siparis      # sarmalayıcı: künyeli proje → upgrade/adopt
```

Kopyanın `docs/`, `AGENTS.md`, `CONTEXT.md`, `agent.config.json` dosyalarına dokunulmaz; proje türevi skill ve kopyaya özel şablon silinmez.

## Neden bu yapı

Tek bir resmî evrensel şablon yok; ama oturmuş katmanlar var ve bu kit onları birleştirir:

| Katman | Referans | Buradaki karşılığı |
|---|---|---|
| Ajan giriş sözleşmesi | [AGENTS.md](https://agents.md/) | `AGENTS.md` (kit) + `templates/project-agents.md` (proje) |
| Yaşayan durum | yaygın de-facto pratik | `CONTEXT.md`, `docs/handoff.md`, `CHANGELOG.md` |
| Süreç iskeleti | [GitHub Spec Kit](https://github.github.com/spec-kit) | `.agents/workflows/lifecycle.md` |
| Standart/persona enjeksiyonu | [Agent OS](https://buildermethods.com/agent-os), BMAD | `.agents/personas/`, `.agents/rules/` |
| Şablon + soru-cevap (elicitation) | BMAD template/elicit | `.agents/schemas/` + `node scripts/kit.mjs ask` |
| Yetenek paketleme | [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) | `skills/`, `teams/*/members/` |
| Karar kaydı | ADR | `docs/adr/` |

Hazır framework'lerde olmayan parça: **anchor'lı şablon doldurma + makine denetimi**. Şablonlardaki `@id` işaretleri `node scripts/kit.mjs verify` tarafından denetlenir, böylece "doldurulmuş görünen ama boş" doküman üretilemez.

## Klasörler

- `AGENTS.md` — kitin ajan sözleşmesi
- `CONTEXT.md` — kitin canlı durumu
- `.agents/` — kurallar (`audit.rules`), personalar, iş akışı, şemalar
- `designer/` — şablon tasarım katmanı (`DESIGNER.md` + `briefs/`)
- `templates/` — üretilmiş anchor'lı markdown şablonları (15 adet)
- `agent.config.json` — künye: bu klasörü hangi kit, hangi sürüm, hangi şablonlarla üretti
- `scripts/` — `new-project`, `init-project`, `sync-kit`, `ask`, `fill`, `verify`, `new-skill`, `new-team`
- `skills/`, `teams/` — üretilmiş yetenek ve ekipler · kökün işletim kuralı: [skills/kit-yonetimi/SKILL.md](skills/kit-yonetimi/SKILL.md) · açılış/kapanış: [session-openup](skills/session-openup/SKILL.md) / [session-close](skills/session-close/SKILL.md)
- `migrations/` — yükseltme göçleri; `tests/fixtures/` — eski sürüm proje örnekleri (adopt testi)
- `docs/adr/` — kitin kendi kararları

## Not

PowerShell 5.1 ve üstü ile çalışır; harici bağımlılık yok, başka makinede klasörü kopyalamak yeterli. `scripts/*.ps1` UTF-8 (BOM'lu) kaydedilir; Türkçe karakterler bu yüzden bozulmaz.
