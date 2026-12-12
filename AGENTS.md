# AGENTS.md — agent-env-setup

Bu dosya bu klasöre giren **her ajanın** ilk okuduğu sözleşmedir. İnsan için `README.md`, ajan için burası.
Alt klasörlerde daha yakın bir `AGENTS.md` varsa **o kazanır**. Kullanıcının sohbet mesajı her zaman ikisinin de üstündedir.

## 0. Bu repo nedir

İki işi birlikte yapar:

1. **Kit** — ajanların anladığı çalışma düzenini barındırır: `.agents/` (kurallar, personalar, şemalar), `templates/`, `scripts/`.
2. **Fabrika** — `projects/` altındaki projeler bu kittten türetilir.

Değişmez yön kuralı: **değişiklik önce kit kökünde yapılır**, sonra `new-project.ps1` ile projelere taşınır. Üretilen bir projede kit dosyasını düzeltip kiti atlama.

> Kökün işletim kuralı ayrı bir dosyadadır: `skills/kit-yonetimi/SKILL.md`. Ajan o skill'i okumadan `templates/`, `.agents/` veya `scripts/` altında değişiklik yapmaz.
> Oturum **açılışı** önce `skills/session-bootstrap/SKILL.md` (platform + yapı hizası), sonra `skills/session-openup/SKILL.md`; **kapanışı** `skills/session-close/SKILL.md` ile yapılır. Üçü de zorunludur (R17/R18/R21).

## 1. Okuma sırası (zorunlu)

| # | Dosya | Ne için |
|---|---|---|
| 1 | `AGENTS.md` | sözleşme (bu dosya) |
| 2 | `skills/session-bootstrap/SKILL.md` | **platform + yapı hizası** — ilk eylem |
| 3 | `skills/session-openup/SKILL.md` | **oturum açılış ritüeli** |
| 4 | `skills/kit-yonetimi/SKILL.md` | **bu kökü işletme kuralı** — hangi katman, hangi komut |
| 5 | `CONTEXT.md` | şu anki durum, açık iş |
| 6 | `.agents/workflows/lifecycle.md` | hangi adımdasın |
| 7 | `.agents/personas/<rol>.md` | senin rolünün sınırı |
| 8 | `projects/<proje>/AGENTS.md` | görev bir projeye aitse (en yakın kazanır) |

Okumadan dosya yazma. `CONTEXT.md` yoksa veya bayatsa ilk iş onu güncellemek.

## 2. Değişmez kurallar

- **R1 — Doküman elle yazılmaz.** PRD/spec/arch/ADR üretimi `templates/` + `.agents/schemas/` + `scripts/fill.ps1` hattından geçer. Şablonu atlayıp serbest metin doküman üretme.
- **R2 — Anchor silinmez.** `<!-- @id:KEY @required:true -->` … `<!-- @end -->` işaretleri makine sözleşmesidir. İçeriği değiştir, işareti koru. Yeni bölüm eklerken `@id` ver.
- **R3 — Cevapsız soru işaretlenir.** Bilmediğin bilgiyi uydurma; `[?]` ile işaretle ve `CONTEXT.md` → "Açık sorular" listesine yaz.
- **R4 — Dil ayrımı.** Kullanıcıya görünen her metin (doküman, doküman adı, rapor) **Türkçe**; kod, dosya/klasör adı, komut ve commit mesajı **İngilizce**.
- **R5 — Terminoloji.** `.agents/rules/terminology.md` bağlayıcıdır; yasaklı terimi yazma, yeni terimi oraya kart olarak ekle.
- **R6 — Doğrulamasız bitirme yok.** İş "bitti" demek için `scripts/verify.ps1` FAIL üretmemeli.
- **R7 — Sır yazma.** Token, parola, bağlantı dizesi hiçbir `.md`/`.json` dosyasına yazılmaz; env değişkeni adıyla anılır.
- **R8 — Branch standardı.** `develop` = günlük iş; `master` = milestone kapanınca merge + tag (`main` dalı kullanılmaz).
- **R9 — Odak kilidi (daldan dala atlama yok).** Aktif dilim bitip doğrulanmadan farklı konuda yeni prompt gelirse elindeki işi yarım bırakıp yeni konuya geçme; yeni isteği `.agents/user-profile.md` → `Bekleyen Kuyruk` altına öncelik sırasıyla (`P0`/`P1`/`P2`) not et, mevcut işi bitirip sonra kuyruktan devam et (kullanıcı açıkça "elindekini durdur" demedikçe).

## 3. Komutlar

```powershell
# Yeni proje türet (lite, etkileşimsiz; kit dışı klasöre). init-project.ps1 lite için buna devreder.
node scripts/kit.mjs init "siparis-servisi" --path D:\projects\siparis-servisi --stack rust --git

# Ajan giriş kapısı (yeni veya mevcut projede kurulum/hizalama): BOOTSTRAP.md
# Mevcut / eski projeyi kayıpsız hizala (önce DryRun, sonra -Apply; -Apply lite'ta kit.mjs init --align):
.\scripts\align-project.ps1 -Path D:\eski-proje -DryRun
.\scripts\align-project.ps1 -Path D:\eski-proje -Apply

# Oturum açılış özeti / kapanış kontrolü (-Compact token dostu):
.\scripts\sync-context.ps1 -Mode Open -Compact
.\scripts\sync-context.ps1 -Compact

# Global bootstrap skill dağıtımı + tek satır kurulum:
.\scripts\install-global-bootstrap.ps1
.\install.ps1 -SkipGit

# Dış projeyi kit güncellemeleriyle tazele:
.\scripts\sync-kit.ps1 -External D:\projects\siparis-servisi

# Tam şablonlu (full) proje türet (kit içi demo/test):
.\scripts\new-project.ps1 -Name "siparis-servisi"

# Şemadan soruları sor, cevapları topla (.answers/<schema>.json)
.\scripts\ask.ps1 -Schema prd

# Cevapları şablona bas, anchor'lı dokümanı üret
.\scripts\fill.ps1 -Schema prd

# Çoklu çıktılı şemada yalnız seçilen dosyayı üret (init mevcutları ezmesin diye kullanır)
.\scripts\fill.ps1 -Schema project -Only CHANGELOG.md

# Denetim: eksik bölüm, cevapsız placeholder, kırık link
.\scripts\verify.ps1

# Dizin: ne nerede + tekrar raporu (INDEX.md)
.\scripts\index.ps1
.\scripts\index.ps1 -Check      # CI kapısı: 0 güncel, 1 bayat

# Ekip yürütme: kapıları sıraya bağlar (önceki geçmeden sonraki açılmaz)
.\scripts\team.ps1 -Team kit-gelistirme
.\scripts\team.ps1 -Team kit-gelistirme -Pass 1 -Run

# MCP: kiti standart araç yüzeyiyle sunar (salt-okunur, ADR 0013)
node mcp/kit-server.mjs

# Akış testi: MCP üzerinden proje aç → doğrula → tekrar aç → temizle
.\scripts\flow-test.ps1

# Hat olgunlaştırma: ardışık yeşil turlar; aynı hata tekrarlarsa exit 2
.\scripts\flow-converge.ps1 -Runs 3 -RequireGreen 2

# Hizalama testi: taze ajan projeyi yalnızca dosyalardan okuyabiliyor mu (doğur → denetle → temizle)
.\scripts\alignment-test.ps1
.\scripts\alignment-test.ps1 -Project projects/<proje> -AuditOnly

# Tariften yeniden üretim: projeyi sil → recipe/ ile sıfırdan üret → kapılar (-Force şart)
.\scripts\rebuild-project.ps1 -Project projects/<proje> -DryRun
.\scripts\rebuild-project.ps1 -Project projects/<proje> -Force
# Tarif carry taşımıyorsa kod kaybı uyarı olarak söylenir (src/ varsa).

# Üretim doğrulama: gerçek projeyi yıkmadan kopya doğur → sil → tekrar üret → çıktı aynı mı
.\scripts\production-converge.ps1
.\scripts\production-converge.ps1 -Runs 3 -Project projects/<proje>

# Açılış raporu (Stack / Skill / Ekip / Mod / Eksik + denetim) ve tam denetim — yalnız Node
node scripts/kit.mjs open --task "<istek>"
node scripts/kit.mjs verify
node scripts/kit.mjs status                     # projede: kit dosyalarında sapma (kilit)
node scripts/kit.mjs manifest --profile lite    # kitte: projeye yazılan dosyalar + SHA-256 (yük: payload/payload.json)
node scripts/kit.mjs lock --project <klasör>    # kitte: kilidi yazar (init ve sync-kit kendisi çağırır)

# PowerShell olmayan kabukta asgari ölçüm (placeholder · boş zorunlu blok · devir tutarlılığı)
node scripts/handoff-check.mjs

# Kapılar + commit tek adımda (git yönetimi: verify → index → handoff → commit → bellek notu)
.\scripts\checkpoint.ps1 -Files <dosyalar> -Message "<tek satır İngilizce özet>" -DryRun
.\scripts\checkpoint.ps1 -Files <dosyalar> -Message "<tek satır İngilizce özet>"

# Bellek notu tek başına (yerel .zwork/memory/notes.jsonl; Zed'de mem0-mcp varsa MCP üzerinden, yoksa MEM0_BASE_URL + MEM0_API_KEY)
.\scripts\memory-sink.ps1 -Message "..." -Project <proje> -Sha <kısa-sha> -Next "..."

# Platform köprüsü: `.agents/skills` okuyan editörler (Zed/Cursor/Antigravity) yetenekleri görsün
.\scripts\link-skills.ps1
.\scripts\link-skills.ps1 -Project projects/<proje>
```

**PowerShell yoksa** (Linux/macOS/bulut ajanı): `.ps1` betikleri çalışmaz. Node ile çalışanlar: `node scripts/kit.mjs verify` (**tam denetim**, `verify.ps1` ile eşdeğer; `tests/verify-parity.ps1` ölçer), `kit.mjs session|checkpoint|context|doc-check|docs-site|session-retro|project-workflow` (aynı adlı `.ps1`; `context` = `sync-context`), `node scripts/handoff-check.mjs` (asgari ölçüm), `node mcp/kit-server.mjs` (MCP; PowerShell yoksa açık mesaj verir ve `kit_verify` asgari ölçüme düşer), `node scripts/link-skills.mjs` (platform yetenek köprüleri), `node tests/lint-ps-strings.mjs` + `node tests/mcp-smoke.mjs` + `node --test tests/workflow.test.mjs` (kit geliştirici testleri). Ölçemediğini "doğrulandı" diye yazma; riski raporla.

`ask.ps1 -NonInteractive` varsayılanlarla doldurur (CI/duman testi için). `fill.ps1 -Out <yol>` çıktıyı ezer (birden çok spec için: `-Out specs/002-x/spec.md`).

### Ayrıntılı komut rehberi

Yetenek/ekip üretimi (`new-skill`, `new-team`, `new-skills`, `extend-skill`), şablon üretimi (`new-template`), kit üretimi (`new-kit`), proje init, `sync-kit` ve CI kapıları: **`skills/kit-yonetimi/SKILL.md` §9**. Bu katmanlarda değişiklik yapmadan önce o bölümü oku.

## 4. Klasör haritası

```
AGENTS.md              bu sözleşme
CONTEXT.md             canlı durum (açılışta oku, kapanışta yaz)
CHANGELOG.md           sürüm kaydı (`fill.ps1 -Schema changelog`)
mkdocs.yml             kit dokümantasyon sitesi (`scripts/docs-site.ps1`)
plugin.json            Agent Plugins 1.0.0 manifest (name, version, author, keywords)
mcp.json               MCP server tanımı — stdio, node mcp/kit-server.mjs
.devin/developer.local.json  yerel geliştirici profili (Git dışında)
agent.config.json      kimlik kartı: kind, kitVersion, şablonlar, init geçmişi
.agents/
  VERSION              kit sürümü (kart ile karşılaştırılır)
  kit-alignment.json    hizalama sonrası kaydedilen commit kapsamı
  claims.md            oturum kapsamı sorgulama talimatı (`scripts/session.ps1` yönetir)
  user-profile.md      kullanıcı tarzı, kırmızı çizgiler, P0/P1 isterler (`.template.md` şablonundan)
  adapters/            platform runtime eşlemeleri (`README.md` kayıt tablosu, `_template.md`; Claude Code · Codex · Kiro · Devin · Antigravity)
  rules/audit.rules    verify.ps1'in uyguladığı makine kuralları (TSV)
  rules/skills.rules   skill türleri: component | capability (TSV)
  rules/terminology.md terim sözlüğü ve yasaklılar
  personas/            analyst · architect · builder · reviewer
  workflows/           lifecycle.md · orchestration.md (subagent/swarm/loop/oturum/doküman)
  schemas/             *.json — şablonun soru listesi ve çıktı yolu
designer/              initiator katmanı: DESIGNER.md + briefs/ (şablon tasarımı)
templates/             *.md — üretilmiş anchor'lı şablonlar (15 adet)
skills/                tek başına yetenekler (SKILL.md) — paketler ve proje türevleri
payload/               projeye giden yük: payload.json (dosya listesi) + lite/*.tpl (lite metinleri; Node init)
scripts/               kit.mjs + lib/ (Node çekirdeği, komutlar: `node scripts/kit.mjs help` — ADR 0015/0016) · link-skills.mjs (Node, platform yetenek köprüsü) · new-project · init-project · align-project · new-template · new-kit · new-skill · new-skills · extend-skill · new-team · sync-kit · sync-context · session · session-retro · doc-check · docs-site · project-workflow · checkpoint · ask · fill · verify · index · team · flow-test · flow-converge · alignment-test · rebuild-project · _lib
teams/                 ekipler (TEAM.md + members/<slug>/SKILL.md)
tests/                 yalnız kit kökü için kalıcı testler: `self-test.ps1`, `evals.ps1`, `*-parity.ps1` (Node = PowerShell); PowerShell'siz çalışanlar `lint-ps-strings.mjs`, `mcp-smoke.mjs`, `*.test.mjs` (projelere taşınmaz)
projects/              kittten türetilmiş projeler (kendi `recipe/` tarifini taşır)
kits/                  kittten üretilmiş yeni fabrikalar
docs/adr/              bu kitin kendi kararları
mcp/                   kit-server.mjs + README — MCP adaptörü (salt-okunur)
research/              dış tarama raporları (tarih damgalı, kit-malı değil)
```

## 5. Doküman üretim zinciri

```
.agents/schemas/X.json  ──ask.ps1──▶  .answers/X.json  ──fill.ps1──▶  docs/X.md
        (sorular)                       (cevaplar)         (anchor'lı çıktı)
                     templates/X.md ─────────┘
```

Üç kural:
1. Şemadaki her `id`, şablonda ya `{{ANS:id}}` ya da `@id:id` bloğu olarak **karşılık bulmalı**.
2. `@required:true` bloğu boş kalamaz.
3. Çıktı dokümanı üretildikten sonra `verify.ps1` temiz geçmeli.
4. Şema `outputs` dizisi tanımlarsa tek cevap setinden birden çok dosya üretilir (ör. `project` → 4 dosya).

## 6. Bitirme kriteri (Definition of Done)

- [ ] Değişen davranış `CONTEXT.md` → "Son kararlar" veya bir ADR ile kayıtlı
- [ ] `scripts/verify.ps1` → 0 FAIL
- [ ] `scripts/alignment-test.ps1` → `HİZALAMA: TAMAM` (taze ajan ne, nerede, sıradaki komut ve kapıları dosyalardan okuyabiliyor)
- [ ] Tarifli proje varsa tariften yeniden üretilebiliyor: `rebuild-project -Force` sonrası çıktı aynı, kapılar yeşil
- [ ] `production-converge.ps1` → `ÜRETİM: OLGUN` (n tur yeşil + aynı sha) veya tarifli proje yoksa `atlandı`
- [ ] Kit değişikliği kopyalara taşındı: `sync-kit.ps1` → `kits/*` + `projects/*` hepsi 0 FAIL
- [ ] Üretilen dokümanlarda `{{ANS:` veya `(doldurulacak` kalmadı; `@required` bloklar boş değil (R19)
- [ ] `agent.config.json` güncel (kit sürümü + şablon listesi)
- [ ] Oturum açılışı `session-bootstrap` + `session-openup`, kapanışı `skills/session-close/SKILL.md` ile yapıldı (CONTEXT + handoff + CHANGELOG)
- [ ] Yeni klasör/dosya `AGENTS.md` §4 haritasına eklendi
- [ ] Commit mesajı İngilizce, tek satır özet + gövdede "why"

## 7. Dur ve sor

Şu üç durumda dosya yazmayı bırak, kullanıcıya tek soru sor:

1. Geri alınamaz işlem (silme, force-push, dış servise yazma).
2. Kapsam değişikliği (istenen iş, mevcut şablon/persona sınırının dışına çıkıyor).
3. Yalnızca kullanıcının bilebileceği bilgi (ürün sahibi, müşteri, öncelik).

Diğer her şeyde en makul varsayımı seç, **bir cümleyle yaz**, devam et.

## 8. Bilinen tuzaklar

- **Türkçe yerel ayar + regex.** `tr-TR` altında `'TOPIC' -match '^[A-Z]+$'` **False** döner (`I`.ToLower() = `ı`). Harf sınıfı kullanan her yerde `-cmatch` / `-cnotmatch` kullan.
- **PowerShell değişken adları harf duyarsız.** `$Answers` (yol) ile `$answers` (JSON) aynı değişkendir; ikinci atama birinciyi ezer.
- **UTF-8 BOM.** PS 5.1, BOM'suz `.ps1` dosyasını ANSI okur ve Türkçe karakterleri bozar. Script yazdıktan **ve her düzenlemeden** sonra BOM'u geri ekle (`apply_patch`/`edit` BOM'u düşürür).
- **Eski kopya.** Kopyadaki `scripts/` kitin eski sürümünü çalıştırırsa `fill` sessizce hiçbir şey doldurmaz; `sync-kit.ps1` ile tazele. `verify` bunu R15 ile "kopya geride" diye uyarır.
- **Kendi örneğini denetleme.** Kural metninde yazılı `<!-- @id:... -->` örneği anchor sanılabilir; `verify` kod span'lerini taramaz, sen de yazarken backtick içine al.
- **`.gitignore` kökten gelir.** `sync-kit` kopyanın `.gitignore`'unu kökten yazar; projede elle eklenen satır (ör. `target/`) sonraki sync'te silinir. Ortak build çıktıları (`target/`, `node_modules/`, `dist/`) kök `.gitignore`'da tutulur.
- **Here-string içinde tek backtick.** `@" ... "@` (çift tırnaklı) içinde tek backtick kaçış karakteridir: `` `t `` TAB, `` `a `` BEL, `` `0 `` NUL, `` `$ `` literal `$` olur; bu yüzden `` `teams/x.md` `` gibi Markdown kod span'i bozulur ve `` `$Stack` `` doldurulmaz. Kod span'i için çift backtick yaz, ya da `@' ... '@` kullan. Denetim: `node tests/lint-ps-strings.mjs` (PowerShell gerekmez).
- **Ajan PowerShell'siz ortamda.** `pwsh`/`powershell` yoksa `verify.ps1` yerine `node scripts/kit.mjs verify` çalıştır (aynı kurallar). Node da yoksa ölçemediğini risk olarak yaz; "doğrulandı" deme.
- **Platform boyut sınırları.** Devin `AGENTS.md`'nin ilk 16 KiB'ını enjekte eder, Codex 32 KiB'ta keser; bu dosyayı 16 KiB altında tut, ayrıntıyı skill'e taşı.
- **Tekrar döngüsü.** Aynı cümle veya aynı komut iki kez birebir tekrarlanıyorsa ilerleme yoktur: dur, elde edilen kanıtı tek paragrafa indir, kullanıcıya **tek** soru sor. Komutu parametre değiştirmeden yeniden çalıştırma (§7).
