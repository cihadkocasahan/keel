# AGENTS.md — Keel

Bu dosya bu klasöre giren **her ajanın** ilk okuduğu sözleşmedir. İnsan için `README.md`, ajan için burası.
Alt klasörlerde daha yakın bir `AGENTS.md` varsa **o kazanır**. Kullanıcının sohbet mesajı her zaman ikisinin de üstündedir.

## 0. Bu repo nedir

İki işi birlikte yapar:

1. **Keel** — ajanların anladığı çalışma düzenini barındırır: `.agents/` (kurallar, personalar, şemalar), `templates/`, `scripts/`.
2. **Fabrika** — projeler bu Keel'den türetilir ve depo dışında yaşar; Keel içindeki projects/ klasörü yalnız git'e girmeyen yerel çalışma alanıdır.

Değişmez yön kuralı: **değişiklik önce Keel kökünde yapılır**, sonra `node scripts/keel.mjs init --profile full` ile projelere taşınır. Üretilen bir projede Keel dosyasını düzeltip Keel'i atlama.

> Kökün işletim kuralı ayrı bir dosyadadır: `skills/keel-yonetimi/SKILL.md`. Ajan o skill'i okumadan `templates/`, `.agents/` veya `scripts/` altında değişiklik yapmaz.
> Oturum **açılışı** önce `skills/session-bootstrap/SKILL.md` (platform + yapı hizası), sonra `skills/session-openup/SKILL.md`; **kapanışı** `skills/session-close/SKILL.md` ile yapılır. Üçü de zorunludur (R17/R18/R21).

## 1. Okuma sırası (zorunlu)

| # | Dosya | Ne için |
|---|---|---|
| 1 | `AGENTS.md` | sözleşme ve skill dizini (bu dosya) |
| 2 | `skills/keel-akis/SKILL.md` | **orkestratör** — hangi durumda hangi skill |
| 3 | `skills/session-bootstrap/SKILL.md` → `skills/session-openup/SKILL.md` | platform + yapı hizası, oturum açılışı |
| 4 | `skills/keel-yonetimi/SKILL.md` | **bu kökü işletme kuralı** — hangi katman, hangi komut |
| 5 | `CONTEXT.md` | şu anki durum, açık iş |
| 6 | `.agents/workflows/lifecycle.md` · `.agents/personas/<rol>.md` | hangi adımdasın, rolünün sınırı |
| 7 | `<proje>/AGENTS.md` | görev bir projeye aitse (en yakın kazanır) |

Okumadan dosya yazma. `CONTEXT.md` yoksa veya bayatsa ilk iş onu güncellemek. Aracın skill'leri kendiliğinden yüklemiyorsa seçtiğin `skills/<ad>/SKILL.md` dosyasını açıp oku.

## 2. Değişmez kurallar

- **R1 — Doküman elle yazılmaz.** PRD/spec/arch/ADR üretimi `templates/` + `.agents/schemas/` + `node scripts/keel.mjs fill` hattından geçer. Şablonu atlayıp serbest metin doküman üretme.
- **R2 — Anchor silinmez.** `<!-- @id:KEY @required:true -->` … `<!-- @end -->` işaretleri makine sözleşmesidir. İçeriği değiştir, işareti koru. Yeni bölüm eklerken `@id` ver.
- **R3 — Cevapsız soru işaretlenir.** Bilmediğin bilgiyi uydurma; `[?]` ile işaretle ve `CONTEXT.md` → "Açık sorular" listesine yaz.
- **R4 — Dil ayrımı.** Kullanıcıya görünen her metin (doküman, doküman adı, rapor) **Türkçe**; kod, test dosyaları, betikler, dosya/klasör ve veri dosyası adları, tanımlayıcılar, komut ve commit mesajı **istisnasız İngilizce**.
- **R5 — Terminoloji.** `.agents/rules/terminology.md` bağlayıcıdır; yasaklı terimi yazma, yeni terimi oraya kart olarak ekle.
- **R6 — Doğrulamasız bitirme yok.** İş "bitti" demek için `node scripts/keel.mjs verify` FAIL üretmemeli.
- **R7 — Sır yazma.** Token, parola, bağlantı dizesi hiçbir `.md`/`.json` dosyasına yazılmaz; env değişkeni adıyla anılır.
- **R8 — Branch standardı.** `develop` = günlük iş; `master` = milestone kapanınca merge + tag (`main` dalı kullanılmaz). Projelerde dal seçimi `branchStrategy` (ADR 0017).
- **R9 — Odak kilidi ve iş sırası.** Tek aktif iş; doğrulanıp bitmeden başka konuya geçme (kullanıcı açıkça "elindekini durdur" demedikçe). Araya giren ayrı istek `node scripts/keel.mjs queue add "<iş>" --p P0|P1|P2`, önemi belirsiz söz `--later` ile sıraya girer; iş bitince sırayı mevcut duruma göre yeniden düzenle, sonra sıradakine geç (`odak-sira`, ADR 0023).
- **R10 — Araç disiplini.** Betik yazmadan önce sırayla: oturumdaki MCP aracı → Keel komutu (`keel.mjs help`) → projenin kayıtlı aracı (`keel.mjs toolbox`) → stack'in kendi aracı → yeni araç Node'da. Aynı ihtiyaç ikinci kez geliyorsa geçici betik yazma, `keel.mjs toolbox new` ile kalıcı araca çevir (`arac-disiplini`).
- **R12 — Kodlama bütünlüğü.** Metin dosyaları UTF-8 (BOM'suz), ASCII dışı `.ps1` BOM'lu yazılır; dosyayı yeniden yazmadan önce oku, Türkçe karakteri bozma. Bozulma (UTF-8 olmayan, U+FFFD, çift kodlanmış metin) `verify` R36'da durur; `node scripts/keel.mjs encoding` gösterir, `--fix-bom` BOM'u düzeltir (ADR 0030).
- **R13 — Commit kimliği.** Commit'ler kullanıcı adına atılır; ajan kendi adıyla ya da ajan imzasıyla/trailer'ıyla commit atmaz. Kimlik `keel.mjs committer` ile makine geneline bir kez kaydedilir; kapılar checkpoint + `.githooks/pre-commit`. Kayıtlı kimlikten farklı bir adla commit durur; geçişi yalnız kullanıcı onaylar (ADR 0034).
- **R14 — Oturum önce.** Oturum kapalıyken ilk dosya yazımından önce `keel session open` + `session start` koşulur; "oturumu kapat" isteği `keel.mjs close` zinciridir (denetim, talimat, commit, birleştirme, sohbet, handoff, yerel depoya push; ADR 0038). Aktif oturum varken checkpoint `--session-id` ister; oturumsuz checkpoint'e kapı hatırlatması düşer.
- **R15 — Adım atlanmaz.** Her commit açık bir talimata, kod işi ayrıca sıradaki işe ya da açık sprint'e bağlanır (`--trivial` küçük iş, en çok 100 kod satırı), kod değişikliği `keel.mjs step run -- <test>` kanıtı, yeni özellik README ya da kılavuz güncellemesi taşır, seçimler kimin seçtiğiyle kayıtlıdır. Ajanın verdiği her değerlendirme/karar `keel.mjs decision add --class ajan --what "<ne> → <sonuç>" --scope <alan>` ile `docs/decisions.md`'ye yazılır; "karar verdim" demek kayıt demektir, kayıt yoksa karar yoktur. Kullanıcıyı ilgilendiren yapısal karar `ajan` sınıfına girmez, sorulur. Eksikler: `keel.mjs step check`; kapanış ve sürüm eksikle kapanmaz. Sürümü ajan önerir, kullanıcı onaylar (`keel.mjs release`; ADR 0037, 0039, 0041). Keel herkese açıktır: proje adı, kişisel bilgi, yerel yol yazılmaz (`step secrets`).
- **R11 — Push öncesi remote kontrolü.** `git push` (ve `fetch`/`pull` dışı remote yazma) öncesi `git fetch --all` koş, her remote için `git rev-list --count <dal>..<remote>/<dal>` ile ayrışmayı ölç. Remote'ta olup bizde olmayan commit varsa önce birleştir (`merge`/`rebase`), sonra push'la; sessizce üzerine yazma, `--force` kullanma. Birden çok remote tanımlıysa (ör. `origin` + `github`) hepsini ayrı ayrı denetle. `pre-push` hook'u ortak dalın ezilmesini ve anahtar içeren commit'i durdurur (ADR 0052).

## 3. Komutlar

Skill dizini (orkestratör `keel-akis`; ayrıntı skill'de, burada yalnız ne zaman):

| Ne zaman | Skill |
|---|---|
| Oturum başı, devir alındı | `session-bootstrap` → `session-openup` |
| Yeni istek ya da araya giren söz, iş bitti, "sıradaki ne" | `odak-sira` (`keel.mjs queue`) |
| Betik yazmadan önce, aynı işi ikinci kez yaparken | `arac-disiplini` (`keel.mjs toolbox`) |
| Keel kökünde katman/komut kararı; skill/ekip/şablon/Keel/proje üretimi; CI | `keel-yonetimi` (§9 komutlar, §10 tuzaklar) |
| Bir adım bitti, commit, milestone | `checkpoint-commit` |
| Oturum/iş bitiyor, devir | `session-close` |
| Yetenek kurulumu: skill, plugin, MCP, ekip, persona, hook | `proje-tarifi` (`keel.mjs capability`) |
| Plan sohbeti kapanıyor, sohbet özeti ve dökümü | `sohbet-kaydi` (`keel.mjs chat`) |
| Projeyi Keel'le hizalama, Keel güncellemesini projelere taşıma | `keel-upgrade` → `upgrade-onarim` |
| Standarda / tek dile uyum (`keel.mjs conform`) | `uyum-denetimi` |
| Yeni projenin ilk görüşmesi, tarif eksik | `proje-tarifi` |
| Karar noktaları ve alternatifler (mod, kapsam, platform), plan öncesi | `kesif-gorusmesi` |
| Non-trivial iş öncesi değerlendirme bloğu (kapsam/plan/risk/öneri) | `is-degerlendirmesi` |
| Dile/teknolojiye özgü kod | stack paketi (`skills/README.md`; `keel.mjs packs`) |
| Sektör/işletme Domain Pack (`vcs: none\|git`) | `harness-architect` (`keel pack`) |
| Kod/kontrat değişti, doküman, ADR | `docs-sync` |
| Hedefi dilimlere bölme, spec, alt dilim, sprint | `coding-work-plan` → `plan-to-spec` → `spec-to-slices` → `sprint-plan` |
| Dal, birleştirme, sürüm | `dal-stratejisi` (`keel.mjs release`) |
| `verify` kırmızısı, kalite denetimi, araştırma | `audit-triage` · `quality-review` · `repo-research` |
| Platform yüzeyi, yeni şablon, yerel mağaza | `platform-adapter` · `template-designer` · `local-skill-scout` |
| Yeni proje kurma / eski projeyi hizalama | `project-bootstrap` (BOOTSTRAP.md) |
| Keel'i bilgisayara kurma, araç ekleme, kaldırma | `keel-kurulum` (`keel.mjs install`) |

```bash
keel session open --task "<istek>"      # açılış raporu + denetim
node scripts/keel.mjs verify --strict             # tam denetim (node scripts/keel.mjs verify ile eşdeğer)
node scripts/keel.mjs init "<Ad>" --path <klasör> --stack auto --git   # yeni proje (lite/full)
keel attach <klasör> [--mode thin|attached] [--pack <id>] [--migrate]  # harness bağlantısı (ADR 0053)
keel setup · keel export --all · keel import <yedek> · keel workspaces # kurulum, yedek, filo
node scripts/keel.mjs committer --name "<ad>" --email "<eposta>"  # commit kimliğini makine geneline bir kez kaydet; değiştirmek --by <kullanıcı> ister (R13)
npm test                                        # Keel testleri (tests/isolate.mjs yalıtımıyla; + tests/lint-ps-strings.mjs, tests/mcp-smoke.mjs)
node scripts/keel.mjs help                        # tüm komutlar; aynı adlı .ps1 ince sarmalayıcıdır
```

Komutlar tek dilde, Node'dadır; PowerShell gerekmez. Ölçemediğini "doğrulandı" diye yazma; riski raporla.

## 4. Klasör haritası

```
AGENTS.md              bu sözleşme
CONTEXT.md             canlı durum (açılışta oku, kapanışta yaz)
CHANGELOG.md           sürüm kaydı (`node scripts/keel.mjs fill changelog`)
mkdocs.yml             Keel dokümantasyon sitesi (`node scripts/keel.mjs docs-site`)
plugin.json            Agent Plugins 1.0.0 manifest (name, version, author, keywords)
mcp.json               MCP server tanımı — stdio, node mcp/keel-server.mjs
.devin/developer.local.json  yerel geliştirici profili (Git dışında)
agent.config.json      kimlik kartı: kind, keelVersion, şablonlar, init geçmişi
.agents/
  VERSION              Keel sürümü (kart ile karşılaştırılır)
  keel-alignment.json    hizalama sonrası kaydedilen commit kapsamı
  claims.md            oturum kapsamı sorgulama talimatı (`node scripts/keel.mjs session` yönetir)
  user-profile.md      kullanıcı tarzı, kırmızı çizgiler, P0/P1 isterler (`.template.md` şablonundan)
  queue.md             iş sırası: tek aktif iş, öncelikli sıra, değerlendirilecekler (`keel.mjs queue`; yoksa ilk `add` yazar)
  lessons.md           ders defteri: hata, neden yakalanmadı, çözüm, kanıt (`keel.mjs lesson`; ADR 0045)
  archive/<sürüm>/     o sürümde kapanan talimat ve işler (`sprint close` taşır; ADR 0050)
  toolbox.json         projenin kayıtlı araçları (`keel.mjs toolbox`; projede, yoksa ilk `new`/`add` yazar)
  graph.json           bağ haritası: iş sırası, sprint, ADR, spec, plan, hikâye (`keel.mjs graph`; üretilir, elle yazılmaz; ADR 0029)
  adapters/            platform runtime eşlemeleri (`README.md` kayıt tablosu, `_template.md`; Claude Code · Codex · Kiro · Devin · Antigravity)
  rules/audit.rules    node scripts/keel.mjs verify'in uyguladığı makine kuralları (TSV)
  rules/skills.rules   skill türleri: component | capability (TSV)
  rules/terminology.md terim sözlüğü ve yasaklılar
  personas/            analyst · architect · builder · reviewer
  roles/               alt ajan davranış sözleşmeleri (workflow-runner · spec-writer · plan-author · builder · reviewer; `agent new --role` enjekte eder)
  workflows/           lifecycle.md · orchestration.md (subagent/swarm/loop/oturum/doküman)
  schemas/             *.json — şablonun soru listesi ve çıktı yolu
designer/              initiator katmanı: DESIGNER.md + briefs/ (şablon tasarımı)
templates/             *.md — üretilmiş anchor'lı şablonlar (15 adet)
skills/                tek başına yetenekler (SKILL.md) — paketler ve proje türevleri
payload/               projeye giden yük (payload.json + lite/*.tpl)
packs/                 yerleşik Domain Pack'ler (ops-generic/)
scripts/               keel.mjs + lib/ (tek giriş: `node scripts/keel.mjs help`), keel-hidden.py (penceresiz hook sarmalayıcı), shotocr.mjs
teams/                 ekipler (TEAM.md + members/<slug>/SKILL.md)
tests/                 yalnız Keel kökü için kalıcı testler: `evals.ps1`, `verify-parity.ps1`, `fixtures/`; PowerShell'siz çalışanlar `lint-ps-strings.mjs`, `mcp-smoke.mjs`, `*.test.mjs` (projelere taşınmaz)
docs/adr/              bu Keel'in kendi kararları
migrations/            <sürüm>.mjs yükseltme göçleri (keel.mjs upgrade)
mcp/                   keel-server.mjs + README — MCP adaptörü (salt-okunur)
research/              dış tarama raporları (tarih damgalı, Keel-malı değil)
assets/                logo ve statik varlıklar (README görselleri)
LICENSE                MIT lisans metni
README.tr.md           Türkçe README (README.md İngilizce kanoniktir)
```

## 5. Doküman üretim zinciri

```
.agents/schemas/X.json  ──node scripts/keel.mjs ask──▶  .answers/X.json  ──node scripts/keel.mjs fill──▶  docs/X.md
        (sorular)                       (cevaplar)         (anchor'lı çıktı)
                     templates/X.md ─────────┘
```

Üç kural:
1. Şemadaki her `id`, şablonda ya `{{ANS:id}}` ya da `@id:id` bloğu olarak **karşılık bulmalı**.
2. `@required:true` bloğu boş kalamaz.
3. Çıktı dokümanı üretildikten sonra `node scripts/keel.mjs verify` temiz geçmeli.
4. Şema `outputs` dizisi tanımlarsa tek cevap setinden birden çok dosya üretilir (ör. `project` → 4 dosya).

## 6. Bitirme kriteri (Definition of Done)

- [ ] Değişen davranış `CONTEXT.md` → "Son kararlar" veya bir ADR ile kayıtlı
- [ ] Ajanın verdiği değerlendirme/kararlar `docs/decisions.md`'de (`decision add --class ajan`, R15)
- [ ] `node scripts/keel.mjs verify` → 0 FAIL
- [ ] `node scripts/keel.mjs alignment-test` → `HİZALAMA: TAMAM` (taze ajan ne, nerede, sıradaki komut ve kapıları dosyalardan okuyabiliyor)
- [ ] Tarifli proje varsa tariften yeniden üretilebiliyor: `rebuild-project -Force` sonrası çıktı aynı, kapılar yeşil
- [ ] `node scripts/keel.mjs production-converge` → `ÜRETİM: OLGUN` (n tur yeşil + aynı sha) veya tarifli proje yoksa `atlandı`
- [ ] Dış projeler: `keel.mjs upgrade <proje> --dry-run` planında beklenmeyen `manual` yok
- [ ] Üretilen dokümanlarda `{{ANS:` veya `(doldurulacak` kalmadı; `@required` bloklar boş değil (R19)
- [ ] `agent.config.json` güncel (Keel sürümü + şablon listesi)
- [ ] Oturum açılışı `session-bootstrap` + `session-openup`, kapanışı `skills/session-close/SKILL.md` ile yapıldı (CONTEXT + handoff + CHANGELOG)
- [ ] Yeni klasör/dosya `AGENTS.md` §4 haritasına eklendi
- [ ] Retrospektif/retrofit: aşama kapanıyorsa ya da yeni karar eski işi etkiliyorsa tarama yapıldı; bulunan eksik benzer yerlere eklendi, ertelenen `queue`'da (ayrıntı `skills/session-close/SKILL.md` adım 10)
- [ ] Commit mesajı İngilizce, tek satır özet + gövdede "why"

## 7. Dur ve sor

Şu üç durumda dosya yazmayı bırak, kullanıcıya tek soru sor:

1. Geri alınamaz işlem (silme, force-push, dış servise yazma).
2. Kapsam değişikliği (istenen iş, mevcut şablon/persona sınırının dışına çıkıyor).
3. Yalnızca kullanıcının bilebileceği bilgi (ürün sahibi, müşteri, öncelik).

Diğer her şeyde en makul varsayımı seç, **bir cümleyle yaz**, devam et.

## 8. Bilinen tuzaklar

PowerShell (tr-TR regex, harf duyarsız değişken, BOM, here-string backtick), eski kopya, `.gitignore`, platform boyut sınırları ve tekrar döngüsü: **`skills/keel-yonetimi/SKILL.md` §10**. Bu dosyayı 16 KiB altında tut; ayrıntı skill'e gider (ADR 0019).
