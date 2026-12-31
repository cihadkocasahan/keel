<!-- template: project-agents | schema: project | üretim: node scripts/keel.mjs init -->
# AGENTS.md — {{ANS:PROJECT_NAME}}

> Bu proje Keel kitinden türetildi. Bu dosya projeye özel sözleşmedir; Keel'in genel sözleşmesinin yerini alır.
> Sahip: {{ANS:OWNER}} · Güncelleme: {{ANS:DATE}} · Sürüm: {{ANS:VERSION}}

## 0. Bu proje nedir

- **Alan:** {{ANS:DOMAIN}}
- **Hedef:** {{ANS:GOAL}}
- **Yığın:** {{ANS:STACK}}

**Kısıtlar:**
<!-- @id:CONSTRAINTS @required:false -->
(doldurulacak: süre, bütçe, uyum, teknik zorunluluk)
<!-- @end -->

> Kısıtlar **ürünün** davranışını bağlar; ajanın `node scripts/keel.mjs verify`, `cargo`, `git` gibi doğrulama komutlarını çalıştırmasını engellemez. Ürün“terminal otomasyonu yasak” diyorsa bu, ürünün terminal penceresine tıklamayacağı anlamına gelir — ajanın kendi ölçümünü değil.

## 1. Okuma sırası (zorunlu)

| # | Dosya | Ne için |
|---|---|---|
| 1 | `AGENTS.md` | bu sözleşme: kurallar ve skill dizini |
| 2 | `skills/keel-akis/SKILL.md` | orkestratör: hangi durumda hangi skill |
| 3 | `skills/session-bootstrap/SKILL.md` → `skills/session-openup/SKILL.md` | platform + yapı hizası, oturum açılışı |
| 4 | `CONTEXT.md` | şu anki durum |
| 5 | `.agents/workflows/orchestration.md` | §0 karar adımı (stack → skill → ekip → alt ajan → eksik), oturum ve devir |

**İlk komut (taze ajan buradan başlar):** `{{ANS:START}}` — ölç; FAIL varsa yeni işe başlama.
- Her kabukta aynı ölçüm: `node scripts/keel.mjs open --task "<istek>"` ve `node scripts/keel.mjs verify`; PowerShell gerekmez. Node yoksa ölçemediğini **risk** olarak yaz; "doğrulandı" deme.
- Kapanış `skills/session-close/SKILL.md` ile yapılır (R17/R18/R21). Aracın skill'leri kendiliğinden yüklemiyorsa seçtiğin `skills/<ad>/SKILL.md` dosyasını açıp oku; bu dosya yalnız kurallar ve dizindir.

> Bu proje **`AGENTS.md` okuyan her platformda** aynı şekilde açılır (Codex, Copilot, Cursor, Kiro, Antigravity, AutoClaw…). Platforma özel kopya talimat dosyası (`CLAUDE.md`, `GEMINI.md`, `.cursor/rules`) üretilmez (ADR 0001); skill köprüleri ve oturum hook'ları Keel tarafından kurulur (ADR 0018).

## 2. Değişmez kurallar

- **R1 — Doküman elle yazılmaz.** PRD/spec/arch/ADR `templates/` + `.agents/schemas/` + `node scripts/keel.mjs fill` hattından geçer.
- **R2 — Anchor silinmez.** `<!-- @id:KEY @required:true -->` … `<!-- @end -->` makine sözleşmesidir.
- **R3 — Cevapsız soru işaretlenir.** Bilmediğini uydurma; `[?]` yaz ve `CONTEXT.md` → Açık sorular'a ekle.
- **R4 — Dil ayrımı.** Kullanıcıya görünen metin ve dokümanlar Türkçe; kod, test dosyaları, betikler, dosya/klasör ve veri dosyası adları, tanımlayıcılar, komutlar ve commit mesajı istisnasız İngilizce.
- **R5 — Terminoloji.** `.agents/rules/terminology.md` bağlayıcıdır.
- **R6 — Doğrulamasız bitirme yok.** `node scripts/keel.mjs verify` FAIL üretmemeli; doküman kodla aynı adımda güncellenir (`docs-sync`).
- **R7 — Sır yazma.** Token/parola hiçbir dosyaya yazılmaz; env değişkeni adıyla anılır.
- **R8 — Araştırma önce yerelden.** Önce repo (`research/`, `docs/adr`, `git log`) ve kurulu mağazalar; yetmezse web. Rapor `research/<tarih>-<konu>.md`, `LOCAL` bölümü dolu.
- **Her adım commit.** Biten adım `node scripts/keel.mjs checkpoint` ile kapılardan geçip commitlenir (`checkpoint-commit`).
- **Dal stratejisi.** `agent.config.json` → `branchStrategy` (ADR 0017); dal açıp birleştirmeden önce `dal-stratejisi`. `main` kullanılmaz.
- **Projeye Skill ve Ekip.** Tekrar eden iş ya da birlikte çalışan roller için elle SKILL.md yazma; `skill-uretici` ile üret.
- **R9 — Odak kilidi ve iş sırası.** Tek aktif iş; doğrulanıp bitmeden başka konuya geçme (kullanıcı "elindekini durdur" demedikçe). Araya giren istek `node scripts/keel.mjs queue add "<iş>" --p P0|P1|P2` (belirsizse `--later`); iş bitince sırayı yeniden düzenle (`odak-sira`).
- **R10 — Araç disiplini.** Betik yazmadan önce: MCP aracı → Keel komutu → kayıtlı araç (`node scripts/keel.mjs toolbox`) → stack aracı → yeni araç Node'da; ikinci kez gelen ihtiyaç `toolbox new` ile kalıcı araç olur (`arac-disiplini`).

## 3. Komutlar

Skill dizini (orkestratör `keel-akis`; her skill `skills/<ad>/SKILL.md`):

| Ne zaman | Skill | Ana komut |
|---|---|---|
| Oturum başı, devir alındı | `session-bootstrap` → `session-openup` | `node scripts/keel.mjs open --task "<istek>"` |
| Yeni istek, araya giren söz, iş bitti | `odak-sira` | `node scripts/keel.mjs queue` |
| Betik yazmadan önce, tekrar eden iş | `arac-disiplini` | `node scripts/keel.mjs toolbox` |
| Bir adım bitti, commit, milestone | `checkpoint-commit` | `node scripts/keel.mjs checkpoint --message "<özet>" --files <a,b>` |
| İş/oturum bitiyor, devir | `session-close` | `node scripts/keel.mjs context close` |
| Keel hizası geride, yükseltme | `keel-upgrade` | `node scripts/keel.mjs upgrade --dry-run` |
| Kod/kontrat değişti, doküman, ADR | `docs-sync` | `node scripts/keel.mjs doc-check` · `node scripts/keel.mjs adr new --title` |
| Hedefi dilimlere bölmek | `coding-work-plan` → `plan-to-spec` → `spec-to-slices` | `node scripts/keel.mjs ask <prd\|spec\|arch\|adr>` |
| Sprint planı, açma, kapama | `sprint-plan` | `node scripts/keel.mjs sprint close <NNN> --dry-run` |
| Dal, birleştirme, sürüm | `dal-stratejisi` | `node scripts/keel.mjs open` |
| Yeni skill/ekip, ekip kapıları | `skill-uretici` | `node scripts/keel.mjs new-skill` · `node scripts/keel.mjs team` |
| `verify` kırmızı, kalite denetimi | `audit-triage` · `quality-review` | `node scripts/keel.mjs verify` |
| İlk oturum, `open` "Proje tarifi: eksik" | `proje-tarifi` | `node scripts/keel.mjs open` |
| Ürün/özellik başlıyor; karar noktaları ve alternatifler, proje modu | `kesif-gorusmesi` | `node scripts/keel.mjs discover` |
| Yükseltme sonrası `Denetim` FAIL/WARN, `[manual]`, kırılan | `upgrade-onarim` | `node scripts/keel.mjs conform --fix` |
| Keel standardına / tek dile uyum | `uyum-denetimi` | `node scripts/keel.mjs conform` |
| Dile/teknolojiye özgü kod yazma ve inceleme | stack paketi skill'i (open raporunun Skill: satırı) | `node scripts/keel.mjs packs` |

Ekip ve orkestrasyon: `teams/<ekip>/TEAM.md` (üyeler + kapılar), `keel.mjs team` kütüğü, `.agents/workflows/orchestration.md` (alt ajan derinlik max 2, `implementer != reviewer`, 2 tekrar kilitli döngü), `.agents/user-profile.md`. Varsa `.agents/project-workflow.json` atanmış ekibi ve kanıtı verir. Tüm komutlar: `node scripts/keel.mjs help`; Windows'ta `scripts\*.ps1` sarmalayıcıları da çalışır.

Projeye özel çalıştırma komutları (build/test/lint) — bu bölümü doldur:

<!-- @id:DEV_COMMANDS @required:true -->
(doldurulacak: kurulum, çalıştırma, test, lint komutları — kopyala-çalıştır formatında)
<!-- @end -->

## 4. Klasör haritası

```
AGENTS.md  CONTEXT.md  CHANGELOG.md   sözleşme + durum + tarihçe
docs/                                prd, spec, arch, handoff; `docs/adr/` Keel ADR kopyaları + proje kararları (yeni numaradan)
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
- [ ] `node scripts/keel.mjs verify` → 0 FAIL
- [ ] Retrospektif/retrofit: aşama kapanıyorsa ya da yeni karar eski işi etkiliyorsa tarama yapıldı; bulunan eksik benzer yerlere eklendi, ertelenen `keel.mjs queue`'da (`skills/session-close` adım 10)
- [ ] `node scripts/keel.mjs doc-check` → kod-doküman drift ve hayali dosya referansı yok (doküman düzeni seçildi: varsayılan `mkdocs` → `node scripts/keel.mjs docs-site init` + `build`)
- [ ] {{ANS:DONE_CRITERIA}}

## 7. Dur ve sor

"Devam edeyim mi / onaylıyor musun?" diye gereksiz duraklama ve uzun anlatımla context şişirme yok: teknik işi uçtan uca bitir, doğrula ve sonucu kısa raporla. Yalnız geri alınamaz yıkıcı işlem, kapsam değişikliği veya kullanıcının bilebileceği iş bilgisi varsa dur ve **tek** soru sor. Aynı cümle veya komut iki kez birebir tekrarlanıyorsa ilerleme yoktur: dur, kanıtı yaz ve **tek** soru sor.

## 8. Roller

{{ANS:ROLES}}
