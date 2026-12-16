<!-- template: project-agents | schema: project | üretim: node scripts/kit.mjs init -->
# AGENTS.md — {{ANS:PROJECT_NAME}}

> Bu proje `agent-env-setup` kittinden türetildi. Bu dosya projeye özel sözleşmedir; kitin genel sözleşmesinin yerini alır.
> Sahip: {{ANS:OWNER}} · Güncelleme: {{ANS:DATE}} · Sürüm: {{ANS:VERSION}}

## 0. Bu proje nedir

- **Alan:** {{ANS:DOMAIN}}
- **Hedef:** {{ANS:GOAL}}
- **Yığın:** {{ANS:STACK}}

**Kısıtlar:**
<!-- @id:CONSTRAINTS @required:false -->
(doldurulacak: süre, bütçe, uyum, teknik zorunluluk)
<!-- @end -->

> Kısıtlar **ürünün** davranışını bağlar; ajanın `node scripts/kit.mjs verify`, `cargo`, `git` gibi doğrulama komutlarını çalıştırmasını engellemez. Ürün“terminal otomasyonu yasak” diyorsa bu, ürünün terminal penceresine tıklamayacağı anlamına gelir — ajanın kendi ölçümünü değil.

## 1. Okuma sırası (zorunlu)

| # | Dosya | Ne için |
|---|---|---|
| 1 | `AGENTS.md` | bu sözleşme: kurallar ve skill dizini |
| 2 | `skills/kit-akis/SKILL.md` | orkestratör: hangi durumda hangi skill |
| 3 | `skills/session-bootstrap/SKILL.md` → `skills/session-openup/SKILL.md` | platform + yapı hizası, oturum açılışı |
| 4 | `CONTEXT.md` | şu anki durum |
| 5 | `.agents/workflows/orchestration.md` | §0 karar adımı (stack → skill → ekip → alt ajan → eksik), oturum ve devir |

**İlk komut (taze ajan buradan başlar):** `{{ANS:START}}` — ölç; FAIL varsa yeni işe başlama.
- Her kabukta aynı ölçüm: `node scripts/kit.mjs open --task "<istek>"` ve `node scripts/kit.mjs verify`; PowerShell gerekmez. Node yoksa ölçemediğini **risk** olarak yaz; "doğrulandı" deme.
- Kapanış `skills/session-close/SKILL.md` ile yapılır (R17/R18/R21). Aracın skill'leri kendiliğinden yüklemiyorsa seçtiğin `skills/<ad>/SKILL.md` dosyasını açıp oku; bu dosya yalnız kurallar ve dizindir.

> Bu proje **`AGENTS.md` okuyan her platformda** aynı şekilde açılır (Codex, Copilot, Cursor, Kiro, Antigravity, AutoClaw…). Platforma özel kopya talimat dosyası (`CLAUDE.md`, `GEMINI.md`, `.cursor/rules`) üretilmez (ADR 0001); skill köprüleri ve oturum hook'ları kit tarafından kurulur (ADR 0018).

## 2. Değişmez kurallar

- **R1 — Doküman elle yazılmaz.** PRD/spec/arch/ADR `templates/` + `.agents/schemas/` + `node scripts/kit.mjs fill` hattından geçer.
- **R2 — Anchor silinmez.** `<!-- @id:KEY @required:true -->` … `<!-- @end -->` makine sözleşmesidir.
- **R3 — Cevapsız soru işaretlenir.** Bilmediğini uydurma; `[?]` yaz ve `CONTEXT.md` → Açık sorular'a ekle.
- **R4 — Dil ayrımı.** Kullanıcıya görünen metin Türkçe; kod, dosya adı, commit mesajı İngilizce.
- **R5 — Terminoloji.** `.agents/rules/terminology.md` bağlayıcıdır.
- **R6 — Doğrulamasız bitirme yok.** `node scripts/kit.mjs verify` FAIL üretmemeli; doküman kodla aynı adımda güncellenir (`docs-sync`).
- **R7 — Sır yazma.** Token/parola hiçbir dosyaya yazılmaz; env değişkeni adıyla anılır.
- **R8 — Araştırma önce yerelden.** Önce repo (`research/`, `docs/adr`, `git log`), SkillHub ve kurulu mağazalar; yetmezse web. Rapor `research/<tarih>-<konu>.md`, `LOCAL` bölümü dolu.
- **Her adım commit.** Biten adım `node scripts/kit.mjs checkpoint` ile kapılardan geçip commitlenir (`checkpoint-commit`).
- **Dal stratejisi.** `agent.config.json` → `branchStrategy` (ADR 0017); dal açıp birleştirmeden önce `dal-stratejisi`. `main` kullanılmaz.
- **Projeye Skill ve Ekip.** Tekrar eden iş ya da birlikte çalışan roller için elle SKILL.md yazma; `skill-uretici` ile üret.
- **R9 — Odak kilidi ve iş sırası.** Tek aktif iş; doğrulanıp bitmeden başka konuya geçme (kullanıcı "elindekini durdur" demedikçe). Araya giren istek `node scripts/kit.mjs queue add "<iş>" --p P0|P1|P2` (belirsizse `--later`); iş bitince sırayı yeniden düzenle (`odak-sira`).
- **R10 — Araç disiplini.** Betik yazmadan önce: MCP aracı → kit komutu → kayıtlı araç (`node scripts/kit.mjs toolbox`) → stack aracı → yeni araç Node'da; ikinci kez gelen ihtiyaç `toolbox new` ile kalıcı araç olur (`arac-disiplini`).

## 3. Komutlar

Skill dizini (orkestratör `kit-akis`; her skill `skills/<ad>/SKILL.md`):

| Ne zaman | Skill | Ana komut |
|---|---|---|
| Oturum başı, devir alındı | `session-bootstrap` → `session-openup` | `node scripts/kit.mjs open --task "<istek>"` |
| Yeni istek, araya giren söz, iş bitti | `odak-sira` | `node scripts/kit.mjs queue` |
| Betik yazmadan önce, tekrar eden iş | `arac-disiplini` | `node scripts/kit.mjs toolbox` |
| Bir adım bitti, commit, milestone | `checkpoint-commit` | `node scripts/kit.mjs checkpoint --message "<özet>" --files <a,b>` |
| İş/oturum bitiyor, devir | `session-close` | `node scripts/kit.mjs context close` |
| Kit hizası geride, yükseltme | `kit-upgrade` | `node scripts/kit.mjs upgrade --dry-run` |
| Kod/kontrat değişti, doküman, ADR | `docs-sync` | `node scripts/kit.mjs doc-check` · `node scripts/kit.mjs adr new --title` |
| Hedefi dilimlere bölmek | `coding-work-plan` → `plan-to-spec` → `spec-to-slices` | `node scripts/kit.mjs ask <prd\|spec\|arch\|adr>` |
| Sprint planı, açma, kapama | `sprint-plan` | `node scripts/kit.mjs sprint close <NNN> --dry-run` |
| Dal, birleştirme, sürüm | `dal-stratejisi` | `node scripts/kit.mjs open` |
| Yeni skill/ekip, ekip kapıları | `skill-uretici` | `node scripts/kit.mjs new-skill` · `node scripts/kit.mjs team` |
| `verify` kırmızı, kalite denetimi | `audit-triage` · `quality-review` | `node scripts/kit.mjs verify` |
| İlk oturum, `open` "Proje tarifi: eksik" | `proje-tarifi` | `node scripts/kit.mjs open` |
| Ürün/özellik başlıyor; karar noktaları ve alternatifler, proje modu | `kesif-gorusmesi` | `node scripts/kit.mjs discover` |
| Yükseltme sonrası `Denetim` FAIL/WARN, `[manual]`, kırılan | `upgrade-onarim` | `node scripts/kit.mjs conform --fix` |
| Kit standardına / tek dile uyum | `uyum-denetimi` | `node scripts/kit.mjs conform` |
| Dile/teknolojiye özgü kod yazma ve inceleme | stack paketi skill'i (open raporunun Skill: satırı) | `node scripts/kit.mjs packs` |

Ekip ve orkestrasyon: `teams/<ekip>/TEAM.md` (üyeler + kapılar), `kit.mjs team` kütüğü, `.agents/workflows/orchestration.md` (alt ajan derinlik max 2, `implementer != reviewer`, 2 tekrar kilitli döngü), `.agents/user-profile.md`. Varsa `.agents/project-workflow.json` atanmış ekibi ve kanıtı verir. Tüm komutlar: `node scripts/kit.mjs help`; Windows'ta `scripts\*.ps1` sarmalayıcıları da çalışır.

Projeye özel çalıştırma komutları (build/test/lint) — bu bölümü doldur:

<!-- @id:DEV_COMMANDS @required:true -->
(doldurulacak: kurulum, çalıştırma, test, lint komutları — kopyala-çalıştır formatında)
<!-- @end -->

## 4. Klasör haritası

```
AGENTS.md  CONTEXT.md  CHANGELOG.md   sözleşme + durum + tarihçe
docs/                                prd, spec, arch, handoff; `docs/adr/` kit ADR kopyaları + proje kararları (yeni numaradan)
specs/                               çoklu dilim (NNN-slug)
.agents/                             kurallar, personalar, şemalar
templates/  scripts/                 üretim hattı
skills/  teams/                      bu projeye alınmış yetenekler
```

## 5. Doküman üretim zinciri

```
.agents/schemas/X.json ──ask──▶ .answers/X.json ──fill──▶ docs/X.md
templates/X.md ────────────────────┘
```

## 6. Bitirme kriteri

- [ ] Değişen davranış `CONTEXT.md` veya ADR ile kayıtlı
- [ ] `CHANGELOG.md` → Unreleased güncel
- [ ] `docs/handoff.md` son durumu anlatıyor
- [ ] `node scripts/kit.mjs verify` → 0 FAIL
- [ ] `node scripts/kit.mjs doc-check` → kod-doküman drift ve hayali dosya referansı yok (doküman düzeni seçildi: varsayılan `mkdocs` → `node scripts/kit.mjs docs-site init` + `build`)
- [ ] {{ANS:DONE_CRITERIA}}

## 7. Dur ve sor

"Devam edeyim mi / onaylıyor musun?" diye gereksiz duraklama ve uzun anlatımla context şişirme yok: teknik işi uçtan uca bitir, doğrula ve sonucu kısa raporla. Yalnız geri alınamaz yıkıcı işlem, kapsam değişikliği veya kullanıcının bilebileceği iş bilgisi varsa dur ve **tek** soru sor. Aynı cümle veya komut iki kez birebir tekrarlanıyorsa ilerleme yoktur: dur, kanıtı yaz ve **tek** soru sor.

## 8. Roller

{{ANS:ROLES}}
