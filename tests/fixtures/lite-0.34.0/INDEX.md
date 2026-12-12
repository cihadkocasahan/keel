# INDEX — Eski Lite

> Otomatik üretildi: `scripts/index.ps1` · Sürüm `0.34.0` · **elle düzenlenmez**.
> Güncellik kapısı: `.\scripts\index.ps1 -Check` (0 = güncel, 1 = bayat).

## 1. Nerede ne var

| Aranan | Yer |
|---|---|
| Ajan sözleşmesi | `AGENTS.md` |
| Canlı durum / açık iş | `CONTEXT.md` |
| Devir notu | `docs/handoff.md` |
| Kararlar | `docs/adr/` |
| Şablon + soru listesi | `templates/` + `.agents/schemas/` |
| Üretim komutları | `scripts/` |
| Yetenekler | `skills/` |
| Ekipler | `teams/` |
| Türetilmiş projeler | `projects/` |
| Türetilmiş kitler | `kits/` |
| Tarama raporları | `research/` |
| Denetim kuralları | `.agents/rules/audit.rules` |

## 2. Şablonlar ve şemalar

| Şablon | Başlık | Şema | Çıktı | Blok |
|---|---|---|---|---:|

## 3. Skill'ler

Tür `.agents/rules/skills.rules`ten gelir: **component** = kitin kendi bileşeni, **capability** = üretilmiş yetenek.

### 3.1 Kit bileşenleri (0)

| Skill | Ne zaman / ne yapar (ilk 110) | Blok |
|---|---|---:|

### 3.2 Üretilen yetenekler (0)

| Skill | Ne zaman / ne yapar (ilk 110) | Blok |
|---|---|---:|

## 4. Ekipler

| Ekip | Başlık | Üyeler |
|---|---|---|
| `project-delivery` | Proje teslim ekibi |  |

## 5. Komutlar

| Komut | İş |
|---|---|
| `_lib` | _lib.ps1 — scriptler arası ortak yardımcılar (dot-source edilir, doğrudan çalıştırılmaz). |
| `checkpoint` | checkpoint.ps1 — Kapıları koşar, sonra commit atar. "Bitti" ile "kaydedildi" arasındaki boşluğu kapatır. |
| `doc-check` | doc-check.ps1 — Dokuman gerceklik ve kod-dokuman senkron (drift) denetimi. |
| `docs-site` | docs-site.ps1 — Standart MkDocs dokumantasyon iskeleti, build ve canli onizleme. |
| `index` | index.ps1 — Deponun makine üretimli dizini: ne nerede + tekrar raporu. |
| `link-skills` | link-skills.ps1 — Zed/Cursor/Antigravity gibi `.agents/skills` okuyan platformlar için köprü kurar. |
| `project-workflow` | project-workflow.ps1 - Inspect or initialize project roles and verify delivery evidence. |
| `session-retro` | session-retro.ps1 — Yerel oturum izleri ve doğrulama çıktılarından tekrarlayan tuzakları/iyileştirmeleri çıkarır. |
| `session` | session.ps1 — Paralel ve sıralı AI ajan oturum takibi, kapsam kilidi ve devir kaydı. |
| `sync-context` | sync-context.ps1 - oturum acilis (Open) ve kapanis (Close) kontrolu. |
| `verify` | verify.ps1 — .agents/rules/audit.rules dosyasındaki kuralları uygular. |
| `workflow` | workflow.ps1 - PowerShell entry point for the persistent workflow runner. |

## 6. Dokümanlar

| Yol | Başlık |
|---|---|
| `docs/adr/README.md` | Mimari Karar Kayıtları (ADR) |
| `docs/handoff.md` | Handoff — Eski Lite |

## 7. Kopyalar (kit-malı değil)

| Kopya | Tür | Sürüm | Skill |
|---|---|---:|---:|

## 8. Tekrar raporu

- Tekrar yok: skill adları, açıklamalar ve dosya içerikleri benzersiz.

## 9. Bileşen denetimi

| Bileşen | Yol | Durum |
|---|---|---|
| Sözleşme | `AGENTS.md` | var |
| Durum | `CONTEXT.md` | var |
| Devir notu | `docs/handoff.md` | var |
| Değişiklik kaydı | `CHANGELOG.md` | var |
| Denetim kuralları | `.agents/rules/audit.rules` | var |
| Terminoloji | `.agents/rules/terminology.md` | var |
| Şablonlar | `templates` | yok — gerekmez |
| Şemalar | `.agents/schemas` | yok — gerekmez |
| Komutlar | `scripts` | var |
| Skill'ler | `skills` | var |
| Ekipler | `teams` | var |
| Personalar | `.agents/personas` | yok — gerekmez |
| İş akışı | `.agents/workflows/lifecycle.md` | var |
| Designer | `designer/DESIGNER.md` | yok — gerekmez |
| Dizin | `INDEX.md` | var |
| CI | `.github/workflows/verify.yml` | yok — gerekmez |
| MCP sunucusu | `mcp/kit-server.mjs` | yok — gerekmez |
| Kütük (yerel) | `docs/team` | yok — gerekmez |
| Hook (Claude Code) | `.claude/settings.json` | yok — gerekmez |
| Steering (Kiro) | `.kiro/steering` | yok — gerekmez |
| Rules (Cursor) | `.cursor/rules` | yok — gerekmez |
| Instructions (Copilot) | `.github/copilot-instructions.md` | yok — gerekmez |
| Context (Gemini) | `GEMINI.md` | yok — gerekmez |

## 10. Sayılar

- Şablon: 0 · Şema: 0 · Skill: 0 · Ekip: 1 · Script: 12 · Doküman: 2 · Kopya: 0
