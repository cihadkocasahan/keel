# agent-env-setup

Agentic AI ile geliştirme yapılan projeler için **ortak çalışma düzeni (kit)** ve **üretim fabrikası**.
Buradaki düzen, klasöre giren herhangi bir ajanın (Claude Code, Copilot, Codex, Gemini CLI, Cursor…) ek açıklama olmadan nereden başlayacağını, hangi şablonu nasıl dolduracağını ve işi ne zaman "bitti" sayacağını bilmesini sağlar.

## Dört döngü

**1. Kütüphane döngüsü** — "bana şu iş için skill / ekip lazım":

```powershell
.\scripts\new-team.ps1 -Name "Özellik Teslimi"                          # teams/<slug>/TEAM.md + members/
.\scripts\new-skill.ps1 -Name "Spec Yazımı" -Team ozellik-teslimi       # ekip üyesi skill
.\scripts\new-skill.ps1 -Name "Sözleşme İncelemesi"                     # tek başına skill
.\scripts\new-skills.ps1 -Pack designer\briefs\rust-pack.json          # brif → N skill (mix)
.\scripts\extend-skill.ps1 -From rust-db -Name "rust-db-backend" -Project projects\veri-api
```

Sorular sorulur, cevaplar `.answers/` altında saklanır, çıktı `SKILL.md` / `TEAM.md` olur. Aynı cevapları düzelterek tekrar çalıştırmak yeterlidir. Betikler Node'a devreder; aynı komutlar `node scripts/kit.mjs new-team "<Ad>"`, `new-skill`, `new-skills`, `extend-skill`, `new-template`, `new-kit`, `team` olarak da çalışır.

**2. Tasarım döngüsü** — "yeni bir doküman tipi lazım":

```powershell
.\scripts\new-template.ps1 -Brief designer\briefs\research.json
```

Brif (bölümler + sorular) → `templates/research.md` + `.agents/schemas/research.json`. Şablon ile şema ayrışamaz: `verify.ps1` → R14 parite kuralı her anchor için soru arar. Tasarım kuralları: [designer/DESIGNER.md](designer/DESIGNER.md).

**3. Fabrika döngüsü** — "bu makineyi çoğalt" (makineyi üreten makine):

```powershell
.\scripts\new-kit.ps1 -Name "Mobil Uygulama Kiti"
```

`kits/<slug>/` altında (git'e girmeyen yerel alan; `-Destination` ile başka yer) tam kopya doğar ve kendi `AGENTS.md`'si sorularla doldurulur. Kopya, kendi şablonlarını (`new-template`) ve kendi projelerini (`init-project`) üretebilir. Her kitin ve projenin kökünde künye vardır: `agent.config.json` (kind, kitVersion, şablonlar, init geçmişi).

**4. Proje döngüsü** — "şu alanda proje aç, yapı projeye özel kurulsun":

Ajan giriş kapısı: `BOOTSTRAP.md`. Gerçek projeler kit reposunun içine değil, `-Path` ile dış klasöre kurulur:

```powershell
# Hafif operasyonel harness (önerilen varsayılan: lite)
.\scripts\init-project.ps1 -Name "Sipariş Servisi" -Path D:\projects\siparis-servisi -Profile lite -Stack rust -InitGit

# Oturum açılış özeti (-Compact ile kısa mod)
.\scripts\sync-context.ps1 -Mode Open -Compact

# Mevcut / eski projeyi kayıpsız hizala (Brownfield Retrofit)
.\scripts\align-project.ps1 -Path D:\eski-proje -DryRun
.\scripts\align-project.ps1 -Path D:\eski-proje -Apply

# Global bootstrap skill dağıtımı (tüm ajanlara) ve tek satır irm kurulumu
.\scripts\install-global-bootstrap.ps1
# irm https://raw.githubusercontent.com/<kullanici>/agent-env-setup/master/install.ps1 | iex

# Tam şablonlu (PRD/spec/story/team) kurulum (full); ikisi de Node'da çalışır
.\scripts\init-project.ps1 -Name "Sipariş Servisi" -Path D:\projects\siparis-servisi -Profile full
node scripts/kit.mjs init "Sipariş Servisi" --profile full --path D:\projects\siparis-servisi
```

Sonra `full` profilde dokümanlar aynı hatla üretilir:

```powershell
.\scripts\ask.ps1 -Schema prd      # soruları sorar     → .answers/prd.json
.\scripts\fill.ps1 -Schema prd     # anchor'lara basar  → docs/prd.md
.\scripts\verify.ps1               # denetler           → 0 FAIL
```

**5. Kit tazeleme** — kit kökünde düzelt, tek komutla her yere taşı:

```powershell
node scripts/kit.mjs upgrade D:\projects\siparis --dry-run   # kilitli lite proje: plan, sonra uygula
node scripts/kit.mjs adopt D:\projects\eski --dry-run      # kilitsiz eski lite proje
.\scripts\sync-kit.ps1 -External D:\projects\siparis      # sarmalayıcı: künyeli proje → upgrade/adopt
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
| Şablon + soru-cevap (elicitation) | BMAD template/elicit | `.agents/schemas/` + `scripts/ask.ps1` |
| Yetenek paketleme | [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) | `skills/`, `teams/*/members/` |
| Karar kaydı | ADR | `docs/adr/` |

Hazır framework'lerde olmayan parça: **anchor'lı şablon doldurma + makine denetimi**. Şablonlardaki `@id` işaretleri `verify.ps1` tarafından denetlenir, böylece "doldurulmuş görünen ama boş" doküman üretilemez.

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
