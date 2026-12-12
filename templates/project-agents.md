<!-- template: project-agents | schema: project | üretim: scripts/init-project.ps1 -->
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

> Kısıtlar **ürünün** davranışını bağlar; ajanın `verify.ps1`, `cargo`, `git` gibi doğrulama komutlarını çalıştırmasını engellemez. Ürün“terminal otomasyonu yasak” diyorsa bu, ürünün terminal penceresine tıklamayacağı anlamına gelir — ajanın kendi ölçümünü değil.

## 1. Okuma sırası (zorunlu)

| # | Dosya | Ne için |
|---|---|---|
| 1 | `skills/session-bootstrap/SKILL.md` | platform + yapı hizası — ilk eylem |
| 2 | `AGENTS.md` | bu sözleşme |
| 3 | `CONTEXT.md` | şu anki durum |
| 4 | `.agents/kit-alignment.json` (varsa) | bekleyen kit değişiklikleri ve commit kapsamı |
| 5 | `.agents/workflows/orchestration.md` | **§0 karar adımı** (stack → skill → ekip → alt ajan → eksik), araç seçimi, oturum kapsamı ve devir |
| 6 | `CHANGELOG.md` | ne değişti |
| 7 | `.agents/workflows/lifecycle.md` | hangi adımdasın |

**İlk komut (taze ajan buradan başlar):** `{{ANS:START}}` — ölç; FAIL varsa yeni işe başlama.
- Her kabukta aynı ölçüm: `node scripts/kit.mjs open --task "<istek>"` (açılış raporu + denetim) ve `node scripts/kit.mjs verify`; PowerShell gerekmez.
- Node yoksa ölçüm yapılamadığını **risk** olarak yaz ve salt-okunur devam et; "doğrulandı" deme.

> Oturum açılışı `skills/session-bootstrap/SKILL.md` → `skills/session-openup/SKILL.md`, kapanışı `skills/session-close/SKILL.md` ile yapılır (R17/R18/R21).
> Bu proje **`AGENTS.md` okuyan her platformda** aynı şekilde açılır (Codex, Copilot, Cursor, Kiro, Antigravity, AutoClaw…). Platforma özel kopya talimat dosyası (`CLAUDE.md`, `GEMINI.md`, `.cursor/rules`) üretilmez (ADR 0001); platform `AGENTS.md` okumuyorsa ayar önerilir. Kiro `.kiro/steering` kullanıyorsa steering dosyası içeriği kopyalamaz, yalnız `AGENTS.md`'yi işaret eder.

## 2. Değişmez kurallar

- **R1 — Doküman elle yazılmaz.** PRD/spec/arch/ADR `templates/` + `.agents/schemas/` + `node scripts/kit.mjs fill` hattından geçer.
- **R2 — Anchor silinmez.** `<!-- @id:KEY @required:true -->` … `<!-- @end -->` makine sözleşmesidir.
- **R3 — Cevapsız soru işaretlenir.** Bilmediğini uydurma; `[?]` yaz ve `CONTEXT.md` → Açık sorular'a ekle.
- **R4 — Dil ayrımı.** Kullanıcıya görünen metin Türkçe; kod, dosya adı, commit mesajı İngilizce.
- **R5 — Terminoloji.** `.agents/rules/terminology.md` bağlayıcıdır.
- **R6 — Doğrulamasız bitirme yok.** `node scripts/kit.mjs verify` FAIL üretmemeli.
- **R7 — Sır yazma.** Token/parola hiçbir dosyaya yazılmaz; env değişkeni adıyla anılır.
- **R8 — Araştırma önce yerelden.** Soru geldiğinde önce repo (`research/`, `docs/adr`, `git log`), SkillHub ve kurulu mağazalar taranır; yetmezse web'e çıkılır. Rapor `research/<tarih>-<konu>.md` olur ve `LOCAL` bölümü dolu gelir.
- **Dal stratejisi.** `agent.config.json` → `branchStrategy` (ADR 0017). `develop-master` (varsayılan): `develop` = günlük iş, `master` = sprint/milestone kapanınca merge + tag. `trunk`: tek dal `master`, kısa ömürlü dallar aynı gün birleşir, sürüm `master` üzerinde tag. `gitflow`: `develop` + `feature/*`, kapanışta `release/<sürüm>` → `master` merge + tag → `develop` geri merge, `hotfix/*` `master`'dan. Hiçbirinde `main` kullanılmaz. Dal açıp birleştirmeden önce stratejiyi oku; `open` eksik dalı gösterir.
- **Projeye Skill ve Ekip.** Tekrar eden iş, projeye özel kural ya da birlikte çalışan roller için elle SKILL.md yazma; `skills/skill-uretici/SKILL.md` adımlarıyla kit standardında üret (`new-skill`, `extend-skill`, `new-team`, `team`).
- **R9 — Odak kilidi (daldan dala atlama yok).** Aktif dilim bitip doğrulanmadan farklı konuda yeni prompt gelirse elindeki işi yarım bırakıp yeni konuya geçme; yeni isteği `.agents/user-profile.md` → `Bekleyen Kuyruk` altına öncelik sırasıyla (`P0`/`P1`/`P2`) not et, mevcut işi bitirip sonra kuyruktan devam et (kullanıcı açıkça "elindekini durdur" demedikçe).

## 3. Komutlar

```bash
# Açılış, adım commit'i (kapılar + handoff), kapanış
node scripts/kit.mjs open --task "<istek>"
node scripts/kit.mjs checkpoint --message "<özet>" --files <a,b>
node scripts/kit.mjs context close

# Doküman üretimi ve denetimi
node scripts/kit.mjs ask <prd|spec|arch|adr|project>
node scripts/kit.mjs fill <prd|spec|arch|adr>
node scripts/kit.mjs doc-check

# Denetim
node scripts/kit.mjs verify

# Yeni yetenek / türev / ekip (skills/skill-uretici/SKILL.md; proje kendi ekibini kurabilir)
node scripts/kit.mjs new-skill "<Ad>" [--team <team-slug>]
node scripts/kit.mjs extend-skill <temel> "<Ad>"
node scripts/kit.mjs new-team "<Ad>" --members a,b

# Windows'ta aynı komutlar scripts\*.ps1 sarmalayıcılarıyla da çalışır.

# Sprint planlama (skills/sprint-plan/SKILL.md; sprint başına docs/sprint-NNN.md)
node scripts/kit.mjs ask sprint --answers .answers/sprint-001.json
node scripts/kit.mjs fill sprint --answers .answers/sprint-001.json --out docs/sprint-001.md
node scripts/kit.mjs sprint open 001
node scripts/kit.mjs sprint close 001 --dry-run   # sonra --dry-run olmadan: kapılar, milestone commit, merge + tag
```

Ekip ve orkestrasyon katmanı hazır: `teams/<ekip>/TEAM.md` (üyeler + kapılar), `kit.mjs team` kütüğü, `.agents/workflows/orchestration.md` (subagent/swarm + sınırlı doğrulama döngüsü) ve `.agents/user-profile.md` (kullanıcı tarzı ve öncelik/ister listesi). Varsa `.agents/project-workflow.json` dosyasından projeye atanmış ekibi, rolleri ve gerekli kanıtı oku. 2+ bağımsız modülde paralel oku/seri yaz (derinlik max 2), `Review`/`Release` kapısında bağımsız inceleyici (`implementer != reviewer`) ve hata durumunda 2 tekrar kilidili doğrulama döngüsü zorunludur; yeni kullanıcı tercihi/isteri `.agents/user-profile.md`'ye işlenir.

İşe başlamadan orkestrasyon kurallarındaki araç keşfi ve betik yeniden kullanımını uygula. İşe özel commit için `node scripts/kit.mjs checkpoint --session-id <kimlik> --files <dosyalar> --message <özet>`, devir için `node scripts/kit.mjs session end --id <kimlik>` kullan. Ortak proje devri aktif oturumlar kapandıktan sonra güncellenir.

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
