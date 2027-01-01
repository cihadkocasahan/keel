# INDEX — Keel

> Otomatik üretildi: `node scripts/keel.mjs index` · Sürüm `0.64.1` · **elle düzenlenmez**.
> Güncellik kapısı: `node scripts/keel.mjs index --check` (0 = güncel, 1 = bayat).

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
| Tarama raporları | `research/` |
| Denetim kuralları | `.agents/rules/audit.rules` |

## 2. Şablonlar ve şemalar

| Şablon | Başlık | Şema | Çıktı | Blok |
|---|---|---|---|---:|
| `adr` | ADR {{ANS:NUMBER}} — {{ANS:TITLE}} | `adr` | `docs/adr/0002-yeni-karar.md` | 5 |
| `arch` | Mimari — {{ANS:PROJECT_NAME}} | `arch` | `docs/arch.md` | 6 |
| `changelog` | Changelog | `changelog` | `CHANGELOG.md` | 4 |
| `context` | CONTEXT — {{ANS:PROJECT_NAME}} | `project` | `(çoklu)` | 4 |
| `handoff` | Handoff — {{ANS:PROJECT_NAME}} | `handoff` | `docs/handoff.md` | 5 |
| `keel-agents` | AGENTS.md — {{ANS:KEEL_NAME}} | `keel-agents` | `AGENTS.md` | 7 |
| `prd` | PRD — {{ANS:PROJECT_NAME}} | `prd` | `docs/prd.md` | 9 |
| `project-agents` | AGENTS.md — {{ANS:PROJECT_NAME}} | `project` | `(çoklu)` | 3 |
| `readme` | {{ANS:PROJECT_NAME}} | `readme` | `README.md` | 11 |
| `readme-tr` | {{ANS:PROJECT_NAME}} | `readme-tr` | `README.tr.md` | 11 |
| `research` | Araştırma — {{ANS:TOPIC}} | `research` | `docs/research.md` | 7 |
| `skill` | {{ANS:TITLE}} | `skill` | `` | 9 |
| `spec` | Spec — {{ANS:FEATURE}} | `spec` | `docs/spec.md` | 7 |
| `sprint` | Sprint — {{ANS:SPRINT_NO}} · {{ANS:GOAL}} | `sprint` | `docs/sprint.md` | 6 |
| `story` | Story — {{ANS:STORY_TITLE}} | `story` | `docs/stories/STORY-001.md` | 6 |
| `tasks` | Uygulama Planı — {{ANS:FEATURE}} | `tasks` | `docs/tasks.md` | 6 |
| `team` | {{ANS:TITLE}} | `team` | `` | 6 |

## 3. Skill'ler

Tür `.agents/rules/skills.rules`ten gelir: **component** = Keel’in kendi bileşeni, **capability** = üretilmiş yetenek.

### 3.1 Keel bileşenleri (26)

| Skill | Ne zaman / ne yapar (ilk 110) | Blok |
|---|---|---:|
| `arac-disiplini` | Bir iş için betik ya da komut yazmadan önce hangi aracın kullanılacağını belirler: önce oturumdaki MCP araçlar… | 7 |
| `audit-triage` | `verify` FAIL/WARN çıktısını kök nedene indirir: kural → dosya → düzeltme sırası çıkarır, düzeltmeyi doğru kat… | 7 |
| `checkpoint-commit` | Her biten adımı kapılardan geçirip commitler: verify, index, handoff denetimi, seçili dosyalar, İngilizce mesa… | 7 |
| `dal-stratejisi` | Projenin dal stratejisini (develop-master, trunk, gitflow) okur ve uygular: günlük işin hangi dalda yapılacağı… | 7 |
| `docs-sync` | Kod ile dokümanı aynı adımda senkron tutar: hangi dokümanın güncelleneceğini seçer, doküman düzenini (varsayıl… | 7 |
| `is-degerlendirmesi` | Non-trivial işte (belirsiz kapsam, 3+ dosya, yeni özellik, mimari seçim) işe başlamadan kısa değerlendirme blo… | 9 |
| `keel-akis` | Keel'in iş akışı orkestratörü: oturum başından kapanışa hangi durumda hangi skill'in okunacağını söyler (açılı… | 7 |
| `keel-kurulum` | Keel'i bir bilgisayara kurar ya da kaldırır: Keel klasörünü kullanıcı düzeyinde kaydeder (KEEL_HOME ve yapılan… | 7 |
| `keel-upgrade` | Projeyi kaynak Keel'in güncel sürümüne kayıpsız hizalar: önce plan (upgrade --dry-run), sonra uygulama, elle d… | 7 |
| `keel-yonetimi` | Keel kökünde çalışan ajanın işletim kuralı: hangi katmanda değişiklik yapılacağını, hangi komutun hangi işi ür… | 9 |
| `kesif-gorusmesi` | Yeni ürün ya da büyük özellik başlarken karar noktalarını (kapsam, ilk sürüm, platform, yetki, veri, dağıtım) … | 6 |
| `local-skill-scout` | Bu makinedeki AI editör/ajan mağazalarını (codex, codebuddy, kiro, trae, gemini, qoder, workbuddy, mimocode, a… | 8 |
| `odak-sira` | Sohbette odağı ve iş sırasını korur: tek aktif iş, öncelikli sıra (P0/P1/P2) ve arada söylenip sonra bakılacak… | 7 |
| `platform-adapter` | Her platformun okuduğu talimat/hook/steering yüzeyini tespit eder ve yalnız işaretçi adaptör tasarlar (kopya d… | 8 |
| `project-bootstrap` | Yeni bir projeyi kurmak veya mevcut/eski bir projeyi agentic harness standardina hizalamak icin kullanilir; Ke… | 6 |
| `proje-tarifi` | Projenin tarifini çıkarır: önce algılanabileni (stack, dal, bellek, araç) ölçer, kullanıcıya yalnız algılanama… | 7 |
| `quality-review` | Üretilen artefaktın türüne (skill, ekip, şablon+şema, spec, alt dilim, PRD, ADR, araştırma, proje/Keel) göre k… | 7 |
| `repo-research` | Bir soruyu önce yerel kaynaklarda (repo `research/`, `docs/adr`, git log, kurulu mağazalar) tarar, yetmezse we… | 8 |
| `session-bootstrap` | Her oturum başında hangi AI platformunda (Claude Code, Codex, Copilot, Gemini, Kiro, Cursor, Windsurf, Zed, Tr… | 8 |
| `session-close` | Oturum kapanışında çalışır: doğrulamayı yeşile alır, canlı durumu, changelog'u ve devir notunu yazar, oturum k… | 7 |
| `session-openup` | Her oturumun başında çalışır: açılış raporunu (open) alır, Keel hizasını ve denetimi okur, canlı durumu ve son… | 7 |
| `skill-uretici` | Projede tekrar eden bir iş, projeye özel bir kural ya da birlikte çalışan roller için Keel standardında yeni s… | 9 |
| `sohbet-kaydi` | Bir sohbeti projeye kalıcı kaydeder: kayıpsız özet (karar, öneri, vazgeçilen, açık soru ayrı) ve tam döküm. Pl… | 6 |
| `template-designer` | Yeni doküman tipini designer brifiyle tasarlar: `designer/briefs/<id>.json` yazar, `node scripts/keel.mjs new-… | 8 |
| `upgrade-onarim` | Keel yükseltmesinden (upgrade/adopt) sonra kalanları çözer: [manual] satırları ve arşivdeki eski sürümle birle… | 7 |
| `uyum-denetimi` | Projenin (ya da Keel'in) Keel standartlarına ve tek komut diline uyumunu denetler: talimatlarda kalan .ps1 kom… | 7 |

### 3.2 Üretilen yetenekler (39)

| Skill | Ne zaman / ne yapar (ilk 110) | Blok |
|---|---|---:|
| `api-tasarimi` | REST/GraphQL uçları, modül sınırları, tip kontratları veya ön yüz-arka yüz sınırı tasarlanırken kullanılır; ya… | 8 |
| `arayuz-metni` | Arayüz, tanıtım sayfası, e-posta ve bildirim metnini yazar ya da ayıklar: gereksiz açıklama, küçümseyen anlatı… | 9 |
| `coding-work-plan` | Bir kodlama hedefini doğrulanabilir dilimlere böler: kapsam sınırı, bağımlılık sırası, risk, dosya dokunuşu ve… | 8 |
| `css-core` | CSS yazar ve inceler: tasarım değişkenleri, mobil önce düzen (flex/grid), özgüllüğü düşük seçiciler, erişilebi… | 6 |
| `docker-core` | Dockerfile ve Docker Compose yazar ve inceler: çok aşamalı derleme, sabit sürümlü taban imaj, katman önbelleği… | 6 |
| `flutter-core` | Flutter ve Dart kodu yazar ve inceler: widget ağacını küçük ve saf tutma, durumu tek yerde yönetme, platform k… | 6 |
| `frontend-design` | Guidance for distinctive, intentional visual design when building new UI or reshaping an existing one. Helps w… | 0 |
| `go-core` | Go kodu yazar ve inceler: küçük paketler, açık hata dönüşü ve sarmalama, context ile iptal, goroutine sızıntıs… | 6 |
| `guvenlik-sikilastirma` | Güvenilmeyen girdi alan, kimlik doğrulama/yetkilendirme, hassas veri saklama/iletme veya harici servisle bütün… | 8 |
| `harness-architect` | Herhangi bir sektör veya işletme için (yazılım ya da yazılım dışı) Keel çekirdeğine dokunmadan sıfırdan Domain… | 6 |
| `html-core` | HTML sayfası ve şablonu yazar ve inceler: anlamsal etiketler, erişilebilir formlar, başlık sırası, meta ve per… | 6 |
| `javascript-core` | JavaScript ve Node kodu yazar ve inceler: ES modülleri, async/await hata yönetimi, bağımlılık ve kilit dosyası… | 6 |
| `json-yaml` | JSON ve YAML yapılandırma dosyası yazar ve inceler: şema doğrulama, tutarlı girinti, YAML tuzakları (norway, t… | 6 |
| `kod-incelemesi` | Herhangi bir değişikliği merge etmeden önce, kendi/başka ajan/insan yazımı fark etmez; doğruluk, okunabilirlik… | 8 |
| `komut-ciktisi-ayristirma` | Yapıştırılan ya da dosya olarak verilen terminal/cmd/PowerShell çıktısını (pnputil, ipconfig, systeminfo, task… | 8 |
| `kotlin-android` | Android için Kotlin kodu yazar ve inceler: manifest izinleri ve bileşenleri, BroadcastReceiver/Service ömrü, c… | 6 |
| `markdown-docs` | Markdown dokümanı yazar ve düzenler: tek h1, sıralı başlıklar, çalışan bağlantılar, dil etiketli kod blokları,… | 6 |
| `ortam-kurulum` | Hedef makinede ortam tespiti ve kurulum — once envanter cikar (OS, araclar, disk), sonra projenin gereksinim d… | 0 |
| `plan-to-spec` | İş planındaki bir dilimi koddan önce uygulanabilir spec'e çevirir: kapsam sınırı, davranış, arayüz sözleşmesi,… | 8 |
| `powershell-core` | PowerShell betiği yazar ve inceler: StrictMode ve ErrorActionPreference, parametre doğrulama, Windows PowerShe… | 6 |
| `python-core` | Python kodu yazar ve inceler: tip ipuçları, sanal ortam ve bağımlılık düzeni, pytest ile test, ruff/mypy kapıs… | 6 |
| `react-ui` | React arayüz bileşeni yazar ve inceler: tek sorumluluklu bileşen, durumun doğru yerde tutulması, hook kurallar… | 6 |
| `release-boyut` | Dağıtılacak derlemenin (exe, kurulum paketi, web paketi, APK) boyutunu stack'e uygun güvenli ayarlarla küçültü… | 8 |
| `rust-api` | axum + tower ile HTTP katmanı kurar: DTO ayrımı, hata→durum kodu eşlemesi, tracing ve sayfalama. Yeni endpoint… | 8 |
| `rust-core` | Idiyomatik Rust yazar ve inceler: tip-önce tasarım, ownership/borrow disiplini, tipli hata yönetimi ve clippy … | 8 |
| `rust-db` | sqlx ile PostgreSQL erişimini kurar: migration, transaction sınırı, bağlantı havuzu, N+1 önleme. Veritabanı iş… | 8 |
| `rust-pro-coder` | Rust'un tüm yüzeyini (ownership/lifetime, trait sistemi, async, unsafe/FFI, makrolar, performans, API/semver, … | 8 |
| `rust-testing` | Rust test katmanını kurar: birim, entegrasyon, özellik tabanlı testler ve DB fixture'ları. Yeni davranış test … | 8 |
| `saas-urun-akislari` | Çok müşterili bir hizmetin (SaaS) müşteri paneli ve yönetim paneli akışlarını eksiksiz kurar: roller, liste sü… | 9 |
| `shell-bash` | Bash/POSIX kabuk betiği yazar ve inceler: set -euo pipefail, tırnaklanmış değişkenler, güvenli geçici dosya, t… | 6 |
| `sistem-analiz` | Bilinmeyen bir ajan/sistem mimarisini eksen bazında analiz eder — statik topoloji, dinamik akış, sözleşme, güv… | 0 |
| `sistematik-hata-ayiklama` | Herhangi bir hata, test kırılması veya beklenmeyen davranışla karşılaşıldığında, çözüm önermeden ÖNCE kullanıl… | 8 |
| `spec-to-slices` | Kabul edilmiş bir spec'i, her biri tek doğrulama komutuyla test edilebilen alt dilimlere böler; AC→alt dilim e… | 8 |
| `sprint-plan` | Alt dilimleri sprintlere böler: her sprintin hedefi, kapsamı, kapasitesi (S/M/L), kapıları ve demo anı ayrı bi… | 8 |
| `sql-core` | SQL sorgusu, şema ve göç (migration) yazar ve inceler: parametreli sorgu, ileri-geri göç, dizin ve sorgu planı… | 6 |
| `swift-ios` | iOS için Swift kodu yazar ve inceler: uygulama uzantıları (ör. mesaj filtresi) ve paylaşılan App Group, Info.p… | 6 |
| `test-gudumlu-gelistirme` | Herhangi bir mantık yazarken, hata düzeltirken veya davranış değiştirirken kullanılır; kırmızı-yeşil-düzenle d… | 8 |
| `typescript-core` | TypeScript kodu yazar ve inceler: strict tip ayarı, any yerine daraltma, modül sınırları, tsc/eslint ve test k… | 6 |
| `webapp-testing` | Toolkeel for interacting with and testing local web applications using Playwright. Supports verifying frontend… | 0 |

## 4. Ekipler

| Ekip | Başlık | Üyeler |
|---|---|---|
| `keel-gelistirme` | Keel Geliştirme — Keel'in kendi organizasyonu | keel-yonetimi, session-bootstrap, repo-research, local-skill-scout, coding-work-plan, plan-to-spec, spec-to-slices, template-designer, audit-triage, quality-review, session-close |
| `ozellik-teslimi` | Özellik Teslimi Ekibi | spec-yazimi, uygulama-kontrolu |
| `rust-backend` | Rust Backend Ekibi | rust-core, rust-db, rust-api, rust-testing |

## 5. Komutlar

| Komut | İş |
|---|---|
| `node scripts/keel.mjs adopt` | kilitsiz eski projeyi içeri alır (geriye dönük kilit, AGENTS.md bloğu), sonra yükseltir |
| `node scripts/keel.mjs adr` | mimari karar kaydı: numarayı verir, şablondan yazar, docs/adr/README.md listesini yeniler |
| `node scripts/keel.mjs agent` | runtime alt ajan tanımı üretir ve yetenek kaydına girer; --role .agents/roles/<rol>.md sözleşmesini enjekte eder |
| `node scripts/keel.mjs align` | [keel] eski projeye boşluk raporu; --apply ile kayıpsız hizalar |
| `node scripts/keel.mjs alignment-test` | [keel] MCP ile yeni proje doğurur, 28 maddelik hizalama denetimi |
| `node scripts/keel.mjs archive` | kapanmış talimat ve işleri sürüm klasörüne taşır; sprint close kendisi çağırır |
| `node scripts/keel.mjs ask` | şemanın sorularını sorar, .answers/<id>.json yazar |
| `node scripts/keel.mjs attach` | projeyi kurulu Keel harness'ına bağlar: thin (varsayılan) veya --mode attached (sıfır-iz); --pack <id|yol> --vcs git|none --name --stack --branch-strategy --no-hooks --strict-hooks --json; --migrate eski projeyi geçirir; --dry-run yalnız planı yazar |
| `node scripts/keel.mjs board` | birleşik iş görünümü: aktif/sıradaki kuyruk işi, oturumlar, akış dosyası, okunmamış posta |
| `node scripts/keel.mjs capability` | yetenek kurulumu (ADR 0040): skill, plugin, mcp, ekip, hook, izin, model, eval… (20 alan) kararı, kaynak sırası, yeni kanıtta yeniden açma; .agents/capabilities.json |
| `node scripts/keel.mjs chat` | sohbet kaydı (ADR 0036): özet docs/chats/ (git), tam döküm .agentwork/chats/ (yerel); künyede sohbet.dokum: "git" dökümü de git'e alır |
| `node scripts/keel.mjs checkpoint` | kapıları koşar ve seçilen dosyaları commit eder |
| `node scripts/keel.mjs close` | "oturumu kapat" zinciri (ADR 0038): denetim → talimat → iş commit'i → birleştir → sohbet → durum → durum commit'i → gönder |
| `node scripts/keel.mjs committer` | commit kimliği bekçisi (ADR 0034): ajan adıyla commit atılmaz; kimlik makine geneline bir kez kaydedilir |
| `node scripts/keel.mjs conform` | keel standartlarına ve tek dile uyum: .ps1 komutu, eski kopya, kilit sapması, skill dizini, INDEX, stack paketi; 0 uyumlu, 2 bulgu |
| `node scripts/keel.mjs context` | oturum açılış/kapanış kontrolü; çıkış sorun sayısı |
| `node scripts/keel.mjs decision` | çalışma zamanı karar/onay günlüğü (Q-008): ajan sınıfı anında yazılır, kullanıcı sınıfı onaysız durur |
| `node scripts/keel.mjs deliver` | vcs=none (ve genel) projelerde onaylı teslim kaydı |
| `node scripts/keel.mjs detach` | projeyi harness kaydından çıkarır ve ince hook'ları temizler; önce state yedeği alınır |
| `node scripts/keel.mjs discover` | keşif görüşmesi: modun karar noktaları seçenek ve öneriyle; cevaplar docs/decisions.md karar günlüğüne |
| `node scripts/keel.mjs doc-check` | dokümandaki yolları (docs/** dahil), kod-doküman sapmasını, CHANGELOG ve ADR listesini denetler |
| `node scripts/keel.mjs docs-site` | MkDocs iskeleti, derleme, önizleme |
| `node scripts/keel.mjs encoding` | kodlama bütünlüğü (ADR 0030): UTF-8 olmayan, U+FFFD, çift kodlanmış metin, BOM'suz .ps1; eski borç temel çizgide |
| `node scripts/keel.mjs export` | komple makine veya tek proje state yedeği çıkarır |
| `node scripts/keel.mjs extend-skill` | var olan skillden projeye özel türev |
| `node scripts/keel.mjs fill` | şema cevaplarını şablon anchor'larına basar |
| `node scripts/keel.mjs flow-converge` | [keel] flow-test'i tekrar koşar; ardışık yeşil ister |
| `node scripts/keel.mjs flow-test` | [keel] geçici keel kopyasında doğuş + şablon/skill/ekip üretimi ve kapılar |
| `node scripts/keel.mjs graph` | bağ haritası (ADR 0029): iş sırası, sprint, ADR, spec, plan, hikâye bağları → .agents/graph.json + kopuk bağ denetimi |
| `node scripts/keel.mjs hook` | .git/hooks/ ince köprüsünün tek girişi |
| `node scripts/keel.mjs identity` | burası keel mi ürün mü, kökeni, o anki durum ve zaman çizgisi |
| `node scripts/keel.mjs import` | alınan Keel yedeğini yeni PC'ye veya farklı proje yoluna geri yükler |
| `node scripts/keel.mjs index` | INDEX.md üretir; --check güncel mi |
| `node scripts/keel.mjs init` | [keel] yeni proje kurar: lite (varsayılan, etkileşimsiz) veya --profile full |
| `node scripts/keel.mjs install` | [keel] makine kurulumu: keel klasörünü kaydeder (KEEL_HOME + yapılandırma), araçlara global skill, keel komutu |
| `node scripts/keel.mjs instruction` | talimat defteri (niyet kaydı): işe başlamadan söylenen/anlaşılan/plan/bitti ölçütü, sonunda sonuç+kanıt; .agents/instructions.md |
| `node scripts/keel.mjs lesson` | hatadan çıkan ders ve çözümü (ADR 0045): add --what --reason --level --solution --evidence --trace | none --trace --why | approve <D-…> --by user | apply <ürün> --note | --keel: herkesi ilgilendirir | list | check; --json |
| `node scripts/keel.mjs linux` | testleri yerel Linux konteynerinde koşar (ADR 0046): linux [--image <ad>] -- "<test>"; Docker isteğe bağlı, imaj indirmez |
| `node scripts/keel.mjs load` | oturum başında okunan metnin boyu ve sınırı |
| `node scripts/keel.mjs lock` | [keel] projeye .agents/keel.lock.json yazar; keel dosyaları birebir aynı değilse yazmaz |
| `node scripts/keel.mjs manifest` | [keel] projeye yazılan dosyaların haritası + SHA-256 |
| `node scripts/keel.mjs memory-sink` | tur notunu yerel belleğe (.agentwork/memory), varsa mem0'a yazar |
| `node scripts/keel.mjs mode` | proje modu (arketip): türüne göre paket, rol, kapı, doküman, sürüm çıktısı ve keşif soruları |
| `node scripts/keel.mjs new-keel` | bu Keel’den fabrika kopyası |
| `node scripts/keel.mjs new-skill` | şablon + sorularla skill üretir |
| `node scripts/keel.mjs new-skills` | paket brifinden birden çok skill |
| `node scripts/keel.mjs new-team` | ekip üretir |
| `node scripts/keel.mjs new-template` | briften şablon + şema |
| `node scripts/keel.mjs open` | oturum açılış raporu: Stack / Skill / Ekip / Mod / Eksik + denetim + keel hizası |
| `node scripts/keel.mjs pack` | sektör/işletme Domain Pack yönetimi |
| `node scripts/keel.mjs packs` | stack skill paketleri: seçili, algılanan, eksik; künyeyi değiştirir, dosyaları upgrade yazar |
| `node scripts/keel.mjs production-converge` | [keel] rebuild'i geçici klasörde tekrarlar, çıktı aynı mı |
| `node scripts/keel.mjs project-workflow` | ekip profili (inspect) ve teslim kanıtı denetimi |
| `node scripts/keel.mjs queue` | iş sırası (odak kilidi): tek aktif iş, öncelikli sıra, değerlendirilecekler; .agents/queue.md |
| `node scripts/keel.mjs rebuild` | [keel] projeyi recipe/ tarifinden yeniden üretir; kapılar + hizalama |
| `node scripts/keel.mjs recon` | repo taraması (Q-011): eksik ekip/alt-ajan/pack önerilerini kanıtla kuyruğa ve capabilities.json'a yazar |
| `node scripts/keel.mjs release` | yayımlanmamış iş, önerilen numara ve eksik şartlar; kararı kullanıcı verir |
| `node scripts/keel.mjs session` | oturum kaydı, kapsam kilidi, devir; paralelde worktree + dal; posta kutusu |
| `node scripts/keel.mjs session-retro` | oturum izlerinden tekrarlayan tuzak ve öneri |
| `node scripts/keel.mjs setup` | makine yapılandırması |
| `node scripts/keel.mjs sprint` | sprint aç/kapat: kapanışta kapılar, milestone checkpoint, dal stratejisine göre merge + tag |
| `node scripts/keel.mjs status` | projenin keel kilidine göre sapması: 0 temiz, 2 sapma, 1 kilit yok |
| `node scripts/keel.mjs step` | adım ve seçim denetimi (ADR 0037): hangi adım kapıyla zorlanıyor, hangi seçim onaysız ya da uygulanmamış |
| `node scripts/keel.mjs sync` | [keel] Keel’i kopyalara taşır: künyeli proje upgrade/adopt, keel kopyası klasör kopyası |
| `node scripts/keel.mjs team` | ekip kapıları sırayla; kütük docs/team/<ekip>.json |
| `node scripts/keel.mjs toolbox` | araç disiplini: araç sırası, projenin kayıtlı araçları (.agents/toolbox.json), tekrar eden betiği kalıcı araca çevirme |
| `node scripts/keel.mjs uninstall` | makine kurulumunu geri alır (skill'ler, KEEL_HOME, keel komutu, yapılandırma); keel klasörüne dokunmaz |
| `node scripts/keel.mjs update` | global Keel CLI'yi GitHub'dan veya yerel repodan günceller |
| `node scripts/keel.mjs upgrade` | projeyi Keel’in sürümüne yükseltir; kilitsizse adopt; elle değişen dosyaya .keel-new + manual |
| `node scripts/keel.mjs verify` | audit.rules kurallarını uygular |
| `node scripts/keel.mjs version` | kurulu Keel sürümünü basar |
| `node scripts/keel.mjs workflow-init` | [keel] projeye ekip ve kapı profilini yazar, varsa korur |
| `node scripts/keel.mjs workspaces` | makinede bağlı tüm harness workspace'lerini listeler |
| `node scripts/keel.mjs workstyle` | kalıcı çalışma tarzı: auto (ajan karar verir, varsayılan), tek-ajan ya da orkestratör protokolü |

## 6. Dokümanlar

| Yol | Başlık |
|---|---|
| `docs/adr/0001-kit-ve-projects-birlikte.md` | ADR 0001 — Kit kökü ve projeler aynı klasörde, tek araç bağımsız sözleşme |
| `docs/adr/0002-fabrika-skill-team-proje.md` | ADR 0002 — Klasör bir fabrika: şablon + sorular ile skill, ekip ve proje üretimi |
| `docs/adr/0003-designer-katmani.md` | ADR 0003 — Şablonları üreten initiator/designer katmanı |
| `docs/adr/0004-kalici-init-ve-kit-uretimi.md` | ADR 0004 — Kalıcı init kaydı ve kit üreten kit |
| `docs/adr/0005-skill-kompozisyonu.md` | ADR 0005 — Skill kompozisyonu: paket → türetme → ekip |
| `docs/adr/0006-sync-kit.md` | ADR 0006 — Kit tazelemesinin tek komuta indirilmesi |
| `docs/adr/0007-denetim-sikilastirma.md` | ADR 0007 — Zorunlu blok ve kopya farkı denetiminin sıkılaştırılması |
| `docs/adr/0008-coklu-spec.md` | ADR 0008 — Çoklu spec çıktısı: dilim başına klasör, PRD yolu şemadan |
| `docs/adr/0009-skill-hiyerarsisi.md` | ADR 0009 — Skill hiyerarşisi: kapsam, kompozisyon, türetme, delegasyon |
| `docs/adr/0010-ekip-tasarimi.md` | ADR 0010 — Kit geliştirme ekibi: dallanma, devir sözleşmesi ve ölçülebilir kapılar |
| `docs/adr/0011-skill-turu.md` | ADR 0011 — Skill türü: kit bileşeni ve üretilen kapasite |
| `docs/adr/0012-delegasyon-agaci.md` | ADR 0012 — Delegasyon ağacı: sınırı ekip sözleşmesi çizer, ağacı çalışma zamanı kurar |
| `docs/adr/0013-mcp-adaptoru.md` | ADR 0013 — Kit yönetimi MCP adaptörü: scriptler tek kaynak, MCP gözlem yüzeyi |
| `docs/adr/0014-mcp-yazma.md` | ADR 0014 — MCP yazma araçları: onay, doğrulama ve kütük kapısı |
| `docs/adr/0015-tek-bagimlilik-node.md` | ADR 0015 — Tek bağımlılık: Node çekirdeği |
| `docs/adr/0016-kit-yuku-ve-yukseltme.md` | ADR 0016 — Kit yükü, proje içi ad alanı ve kilit dosyalı yükseltme |
| `docs/adr/0017-dal-stratejisi.md` | ADR 0017 — Proje dal stratejisi seçimi |
| `docs/adr/0018-ajan-arac-tanimlari.md` | ADR 0018 — Ajan araçlarının tanımları kit tarafından kurulur |
| `docs/adr/0019-agents-skill-dizini.md` | ADR 0019 — AGENTS.md kısa kural ve skill dizini, ayrıntı skill'lerde |
| `docs/adr/0020-tek-komut-dili-upgrade-onarim.md` | ADR 0020 — Talimatlarda tek komut dili, yükseltme sonrası denetim ve onarım |
| `docs/adr/0021-makine-kurulumu.md` | ADR 0021 — Makine kurulumu: kit klasörü kaydı, araçlara global skill, npm paketi |
| `docs/adr/0022-stack-skill-paketleri.md` | ADR 0022 — Stack skill paketleri: dil ve teknoloji skill'leri projeye seçimle gider |
| `docs/adr/0023-is-sirasi-arac-disiplini.md` | ADR 0023 — İş sırası ve araç disiplini: odak kalıcı sırada, tekrar eden betik kalıcı araçta |
| `docs/adr/0024-dokuman-kapisi.md` | ADR 0024 — Doküman kapısı, ADR komutu ve eksik proje dokümanları |
| `docs/adr/0025-paralel-oturum-worktree.md` | ADR 0025 — Paralel oturumlar için worktree ve kısa ömürlü dal |
| `docs/adr/0026-uzak-oturum-dali.md` | ADR 0026 — Ayrı klonlar için uzak dal ve uzak oturum kaydı |
| `docs/adr/0027-talimat-defteri.md` | ADR 0027 — Talimat defteri |
| `docs/adr/0028-upgrade-archive-workspace-modes-sdlc.md` | ADR 0028 — Upgrade archives instead of deleting; .agentwork workspace, project modes, discovery, enforced SDLC |
| `docs/adr/0029-link-graph.md` | ADR 0029 — Generated link graph for queue, sprint, ADR and spec (JSON store, TOON view) |
| `docs/adr/0030-encoding-integrity.md` | ADR 0030 — Encoding integrity gate with baseline for existing debt |
| `docs/adr/0031-release-size-standard.md` | ADR 0031 — Release build size standard per stack |
| `docs/adr/0032-rename-to-keel.md` | ADR 0032 — Rename the kit to Keel |
| `docs/adr/0033-self-governance.md` | ADR 0033 — Keel self-governance: session traceability, decision rules, self-evolving configuration |
| `docs/adr/0034-committer-guard.md` | ADR 0034 — Committer guard: ajanlar kullanıcı kimliğiyle commit atar |
| `docs/adr/0035-dirty-write-guard-upgrade-ve-checkpoint-kirli-dosyaya-dokunmaz.md` | ADR 0035 — Dirty-write guard: upgrade ve checkpoint kirli dosyaya dokunmaz |
| `docs/adr/0036-sohbet-kaydi.md` | ADR 0036 — Sohbet kaydı: yerel döküm, git'te özet |
| `docs/adr/0037-adim-denetimi.md` | ADR 0037 — Adım ve seçim denetimi: atlanan adım görünür, zorunlu olan durdurur |
| `docs/adr/0038-oturum-kapanis-zinciri.md` | ADR 0038 — Oturum kapanış zinciri ve yarım kalan oturum |
| `docs/adr/0039-belge-ve-paylasim-kapisi.md` | ADR 0039 — Belge ve paylaşım kapısı |
| `docs/adr/0040-yetenek-kurulumu.md` | ADR 0040 — Yetenek kurulumu: önce ajan karar verir, dış kaynak kullanıcıya sorulur |
| `docs/adr/0041-is-birimi-ve-surum-kapilari.md` | ADR 0041 — İş birimi ve sürüm kapıları: kayıtsız iş ve onaysız sürüm geçmez |
| `docs/adr/0042-sohbet-kaydi-hook-ile-dokum-eski-ozet-denetimi-araca-gore-duzey.md` | ADR 0042 — Sohbet kaydı: hook ile döküm, eski özet denetimi, araca göre düzey |
| `docs/adr/0043-komut-baglari-komut-skill-kapi-ve-sonraki-adim-tek-tabloda.md` | ADR 0043 — Komut bağları: komut, skill, kapı ve sonraki adım tek tabloda |
| `docs/adr/0044-kimlik-durum-ve-eksik-denetimi-ayni-kurgu-kitte-ve-urunde.md` | ADR 0044 — Kimlik, durum ve eksik denetimi: aynı kurgu kitte ve üründe |
| `docs/adr/0045-ders-dongusu-hata-iz-birakir-ders-cozumuyle-yazilir.md` | ADR 0045 — Ders döngüsü: hata iz bırakır, ders çözümüyle yazılır |
| `docs/adr/0046-gonderim-ve-inceleme-guvencesi-linux-kosusu-risk-ve-zayiflayan-test.md` | ADR 0046 — Gönderim ve inceleme güvencesi: Linux koşusu, risk ve zayıflayan test |
| `docs/adr/0047-yeni-keel-surumu-uyarisi-acilis-gunde-bir-kez-etiketlere-bakar.md` | ADR 0047 — Yeni Keel sürümü uyarısı: açılış günde bir kez etiketlere bakar |
| `docs/adr/0048-oturum-basi-yuk-olculur-ve-sinirlanir.md` | ADR 0048 — Oturum başı yük ölçülür ve sınırlanır |
| `docs/adr/0049-yetenek-denemeleri-skill-secimi-mcp-baglantisi-dis-skill-taramasi.md` | ADR 0049 — Yetenek denemeleri: skill seçimi, MCP bağlantısı, dış skill taraması |
| `docs/adr/0050-kapanan-kayitlar-surume-gore-arsivlenir.md` | ADR 0050 — Kapanan kayıtlar sürüme göre arşivlenir |
| `docs/adr/0051-hazir-araclar-istege-baglidir-keel-onerir-kullanici-secer.md` | ADR 0051 — Hazır araçlar isteğe bağlıdır; Keel önerir, kullanıcı seçer |
| `docs/adr/0052-trivial-siniri-push-kapisi-ve-birlestirmede-sir-taramasi.md` | ADR 0052 — Trivial sınırı, push kapısı ve birleştirmede sır taraması |
| `docs/adr/0053-harness-runtime.md` | ADR 0053 — Kurulu CLI / Harness Çalışma Zamanı (thin ve attached kipleri) |
| `docs/adr/0054-gate-fixes-session-changelog-scope-trivial.md` | ADR 0054 — Kapı düzeltmeleri: oturumlu CHANGELOG, genişleyen kapsam, küçük iş sınırı |
| `docs/adr/0055-unknown-options-and-help.md` | ADR 0055 — Tanınmayan seçenek yutulmaz, --help yalnız yardım yazar |
| `docs/adr/0056-calisma-tarzi-orkestrator.md` | ADR 0056 — Kalıcı çalışma tarzı: orkestratör tercihi |
| `docs/adr/0057-derinlik-3.md` | ADR 0057 — Delegasyon derinliği 3: takım lideri → usta → çırak |
| `docs/adr/README.md` | Mimari Karar Kayıtları (ADR) |
| `docs/chats/2026-12-23-37954230-ozet.md` | Sohbet özeti — 2026-12-23 |
| `docs/chats/2026-12-24-fbf5fa9a-ozet.md` | Sohbet özeti — 2026-12-24 |
| `docs/chats/2026-12-26-devin-71-ozet.md` | Sohbet özeti — 2026-12-26 |
| `docs/chats/2026-12-27-keel-v055-v057-ozet.md` | Sohbet özeti — 2026-12-27 |
| `docs/chats/2026-12-28-devin-29-ozet.md` | Sohbet özeti — 2026-12-28 |
| `docs/chats/2026-12-28-devin-5c-ozet.md` | Sohbet özeti — 2026-12-28 |
| `docs/chats/2026-12-28-devin-8f-ozet.md` | Sohbet özeti — 2026-12-28 |
| `docs/chats/2026-12-28-devin-99-ozet.md` | Sohbet özeti — 2026-12-28 |
| `docs/chats/2026-12-28-devin-aa-ozet.md` | Sohbet özeti — 2026-12-28 |
| `docs/chats/2026-12-28-devin-b8-ozet.md` | Sohbet özeti — 2026-12-28 |
| `docs/chats/2026-12-28-devin-de-ozet.md` | Sohbet özeti — 2026-12-28 |
| `docs/chats/2026-12-28-devin-e8-ozet.md` | Sohbet özeti — 2026-12-28 |
| `docs/chats/2026-12-31-devin-ff-ozet.md` | Sohbet özeti — 2026-12-31 |
| `docs/chats/2026-12-31-keel-denetim-ozet.md` | Sohbet özeti — keel-denetim |
| `docs/decisions.md` | Karar günlüğü |
| `docs/handoff.md` | Handoff — Keel |
| `docs/handoffs/2026-12-05-v0-34-0.md` | Milestone Handoff — v0.34.0 |
| `docs/handoffs/2026-12-23-context-arsivi.md` | CONTEXT arşivi (2026-12-23) |
| `docs/handoffs/2026-12-23-sprint-005-065707827-d22a79bd.md` | Milestone Handoff — sprint-005 |
| `docs/handoffs/2026-12-23-sprint-005-082608035-50f7ae6b.md` | Milestone Handoff — sprint-005 |
| `docs/handoffs/2026-12-23-sprint-006-134819262-dc749b65.md` | Milestone Handoff — sprint-006 |
| `docs/handoffs/2026-12-23-sprint-007-161314027-65c323c1.md` | Milestone Handoff — sprint-007 |
| `docs/handoffs/2026-12-23-v0-48-3-060126659-4a1d3a04.md` | Milestone Handoff — v0.48.3 |
| `docs/handoffs/2026-12-24-sprint-008-115020734-0ec4a37d.md` | Milestone Handoff — sprint-008 |
| `docs/handoffs/2026-12-25-sprint-009-024949593-fc07b24b.md` | Milestone Handoff — sprint-009 |
| `docs/handoffs/2026-12-25-sprint-010-141327734-f87d8aee.md` | Milestone Handoff — sprint-010 |
| `docs/handoffs/2026-12-26-sprint-012-072413132-809be8c2.md` | Milestone Handoff — sprint-012 |
| `docs/handoffs/2026-12-26-sprint-013-214817401-da764696.md` | Milestone Handoff — sprint-013 |
| `docs/handoffs/2026-12-27-sprint-014-003835915-3092cb23.md` | Milestone Handoff — sprint-014 |
| `docs/handoffs/2026-12-27-sprint-015-042920970-cd0bb71c.md` | Milestone Handoff — sprint-015 |
| `docs/handoffs/2026-12-28-sprint-016-024331561-7812357e.md` | Milestone Handoff — sprint-016 |
| `docs/handoffs/2026-12-28-sprint-017-042230398-1cea7dba.md` | Milestone Handoff — sprint-017 |
| `docs/handoffs/2026-12-28-sprint-018-063757902-b5e91739.md` | Milestone Handoff — sprint-018 |
| `docs/handoffs/2026-12-28-sprint-019-204426756-d5bd0ce3.md` | Milestone Handoff — sprint-019 |
| `docs/handoffs/2026-12-28-sprint-020-231614028-492cfa00.md` | Milestone Handoff — sprint-020 |
| `docs/handoffs/2026-12-29-sprint-021-012937427-715d0f58.md` | Milestone Handoff — sprint-021 |
| `docs/handoffs/2026-12-29-sprint-022-020841743-c30c2291.md` | Milestone Handoff — sprint-022 |
| `docs/handoffs/2026-12-31-context-arsivi.md` | CONTEXT arşivi — 2026-12-31 |
| `docs/handoffs/2026-12-31-done-arsivi.md` | Biten işler arşivi — 2026-12-31 |
| `docs/handoffs/2026-12-31-sprint-023-054006903-904309cb.md` | Milestone Handoff — sprint-023 |
| `docs/handoffs/2026-12-31-sprint-024-181319769-4fbb9bb4.md` | Milestone Handoff — sprint-024 |
| `docs/handoffs/2026-12-31-sprint-025-200452434-b415c059.md` | Milestone Handoff — sprint-025 |
| `docs/harness-runtime.md` | Keel Harness Runtime |
| `docs/how-to-update.md` | Documentation Update Guide |
| `docs/index.md` | Keel — Documentation |
| `docs/is-akisi-sozlugu.md` | İş akışı sözlüğü |
| `docs/project-workflow.md` | Project team and acceptance evidence |
| `docs/sprint-001.md` | Sprint — SPR-001 · Her commit hangi oturumun ve işin olduğunu taşır; yarım kalan ve sahipsiz iş `open` açılışında görünür ve karar ister. |
| `docs/sprint-002.md` | Sprint — SPR-002 · Çalışma modu ve onay gerekip gerekmediği Keel'de kuralla belirlenir; verilen onay kayda girer ve tekrar sorulmaz. |
| `docs/sprint-003.md` | Sprint — SPR-003 · Kurulumdan ve yükseltmeden sonra eksik skill, ekip ve subagent'lar gerekçeli olarak sıraya girer; üretilenler kayıtlıdır ve sonraki oturumlarca kullanılır. |
| `docs/sprint-004.md` | Sprint — SPR-004 · Eşzamanlı iki oturum birbirine kayıtlı mesaj ve soru gönderebilir; çevrimdışı oturum mesajı sonra okur. |
| `docs/sprint-005.md` | Sprint — SPR-005 · Kayıtsız iş, kapalı talimata bağlanan commit ve onaysız sürüm kapıda durur; açılış yayımlanmamış işi gösterir. |
| `docs/sprint-006.md` | Sprint — SPR-006 · v0.50.0 kullanıcı onayıyla, iki sistemde yeşil testle ve bağımsız incelemeyle çıkar. |
| `docs/sprint-007.md` | Sprint — SPR-007 · v0.50.1 düzeltme sürümü kullanıcı onayıyla ve iki sistemde yeşil testle çıkar. |
| `docs/sprint-008.md` | Sprint — SPR-008 · v0.51.0 sürümü kullanıcı onayıyla ve iki sistemde yeşil testle çıkar. |
| `docs/sprint-009.md` | Sprint — SPR-009 · v0.52.0 kit→keel tam geçişi kullanıcı onayıyla ve iki sistemde yeşil testle çıkar. |
| `docs/sprint-010.md` | Sprint — SPR-010 · v0.53.0 İngilizce komut adları ve kapı düzeltmeleriyle, kullanıcı onayıyla ve iki sistemde yeşil testle çıkar. |
| `docs/sprint-011.md` | Sprint — SPR-011 · Sistem-analiz (K-013) bulguları kapanır: paket metadatası düzeltilir, MCP hata zarfı netleşir, Devin ham döküm riski dokümante edilir, hook sürüm karışımı test edilir. |
| `docs/sprint-012.md` | Sprint — SPR-012 · v0.54.0 sürüm sprint'i: SPR-011 bulguları, sistem-analiz skill'i, Devin transkript kaydı, committer otomatik kayıt ve Q-070 verify kapsam düzeltmesiyle biriken [Unreleased] işi etiketlenir. |
| `docs/sprint-013.md` | Sprint — SPR-013 · v0.55.0 sürüm sprint'i: İngilizce dosya/test/veri yolu geçişi (R4), migrations/0.55.0.mjs, yükseltme arşivi budaması ve ortam-kurulum/sistem-analiz güncellemeleri etiketlenir. |
| `docs/sprint-014.md` | Sprint — SPR-014 · v0.56.0 sürümü: is-degerlendirmesi skill'i, CI düzeltmeleri (ee4f752) ve tam yerel test paketi iyileştirmesi (--test-concurrency=4 + linux -- npm test) master'a etiketlenir. |
| `docs/sprint-015.md` | Sprint — SPR-015 · v0.57.0 sürümü: 3 yeni MCP aracı (keel_open, keel_queue, keel_step_check), EN-default README.md + README.tr.md ve docs senkronizasyonu master'a etiketlenir. |
| `docs/sprint-016.md` | Sprint — SPR-016 · v0.58.0 sürümü: Kurulu CLI / Harness çalışma zamanı (thin, attached, --migrate), Domain Pack motoru (ops-generic, vcs:none, deliver), export/import, setup, chat hook --bg, otomatik Ajan tespiti ve paralel queue orkestrasyonu. |
| `docs/sprint-017.md` | Sprint — SPR-017 · v0.59.0 sürümü: keel update komutu, committer ekip üyesi izin listesi ve harness migrate/yol düzeltmeleri develop üzerinden master'a çıkar. |
| `docs/sprint-018.md` | Sprint — SPR-018 · v0.59.1 yamalı sürüm: thin/attached profil düzeltmeleri (Q-082–Q-085), oturum log dizini düzeltmesi ve yaşayan dokümanların İngilizce'ye çevrilmesi develop üzerinden master'a çıkar. |
| `docs/sprint-019.md` | Sprint — SPR-018 · v0.59.1 yamalı sürüm: thin/attached profil düzeltmeleri (Q-082–Q-085), oturum log dizini düzeltmesi ve yaşayan dokümanların İngilizce'ye çevrilmesi develop üzerinden master'a çıkar. |
| `docs/sprint-020.md` | Sprint — SPR-020 · v0.60.1 yamalı sürüm: checkpoint INDEX kapısının sürüm girdilerinde INDEX.md'yi tazelemesi, ADR/sohbet özetlerindeki eski yol referanslarının onarımı develop üzerinden master'a çıkar. |
| `docs/sprint-021.md` | Sprint — SPR-021 · v0.61.0 ara sürüm: Agent Plugins 1.1.0 uyumluluğu + kalıcı denetim, secrets taramasının iç içe projelere genişlemesi, CLI karşılama logosu ve biriken test/ledger borçlarının kapanışı. |
| `docs/sprint-022.md` | Sprint — SPR-022 · v0.62.0 ara sürüm: keel setup'a PowerShell execution policy denetimi (npm shim/keel.ps1 sorunu) ve RemoteSigned öneri/uygulama akışı. |
| `docs/sprint-023.md` | Sprint — SPR-023 · v0.63.0 ara sürüm: session end doğrulama kanıtı kapısı (4 yol), retrospektif+retrofit kapanış kuralı, payload/skill güncellemeleri. |
| `docs/sprint-024.md` | Sprint — SPR-024 · v0.64.0 ara sürüm: bağlı projeler tek komutla yenilenir, kapılar gerçek kullanımda doğru çalışır ve belgeler kodla eşleşir. |
| `docs/sprint-025.md` | Sprint — SPR-025 · v0.64.1 yama sürümü: bağlı projede oturum sonuna kadar kapanır ve önerilen komutlar çalışır. |
| `docs/working-guide.md` | Working Guide — from session open to close |
| `research/2026-11-16-ekip-tasarimi.md` | Ekip Tasarımı — Çok Ajanlı Organizasyon Desenleri |
| `research/2026-11-16-forge-alternatifleri.md` | Forge Alternatifleri — Şablon ve Ajan Keel'i Taraması |
| `research/2026-11-16-github.md` | GitHub Taraması — `agent-env-setup` kitine benzer hazır repo/şablon var mı? |
| `research/2026-11-16-platform-dortlu.md` | Platform Dörtlüsü — Oturum Açılışı, Talimat Dosyası, Skill Dizini |
| `research/2026-11-16-platform-editorler.md` | Araştırma — Editör/IDE ajanlarında oturum başlatma, talimat ve skill yüzeyi |
| `research/2026-11-16-uretim-motorlari.md` | Üretim motorları taraması — 2026-11-16 |
| `research/2026-12-16-zorunlu-sdlc-ekip.md` | Zorunlu SDLC ve ekip davranışı — saha projesinden boşluk analizi |
| `research/2026-12-17-oturumlar-arasi-haberlesme.md` | Oturumlar arası haberleşme — araştırma (Q-009) |
| `research/2026-12-23-hazir-araclar.md` | Hazır araç değerlendirmesi (2026-12-23) |

## 7. Tekrar raporu

- Tekrar yok: skill adları, açıklamalar ve dosya içerikleri benzersiz.

## 8. Bileşen denetimi

| Bileşen | Yol | Durum |
|---|---|---|
| Sözleşme | `AGENTS.md` | var |
| Durum | `CONTEXT.md` | var |
| Devir notu | `docs/handoff.md` | var |
| Değişiklik kaydı | `CHANGELOG.md` | var |
| Denetim kuralları | `.agents/rules/audit.rules` | var |
| Terminoloji | `.agents/rules/terminology.md` | var |
| Şablonlar | `templates` | var |
| Şemalar | `.agents/schemas` | var |
| Komutlar | `scripts` | var |
| Skill'ler | `skills` | var |
| Ekipler | `teams` | var |
| Personalar | `.agents/personas` | var |
| İş akışı | `.agents/workflows/lifecycle.md` | var |
| Designer | `designer/DESIGNER.md` | var |
| Dizin | `INDEX.md` | var |
| CI | `.github/workflows/verify.yml` | var |
| MCP sunucusu | `mcp/keel-server.mjs` | var |
| Hook (Claude Code) | `.claude/settings.json` | var |
| Steering (Kiro) | `.kiro/steering` | yok — gerekmez |
| Rules (Cursor) | `.cursor/rules` | yok — gerekmez |
| Instructions (Copilot) | `.github/copilot-instructions.md` | yok — gerekmez |
| Context (Gemini) | `GEMINI.md` | yok — gerekmez |

## 9. Sayılar

- Şablon: 17 · Şema: 16 · Skill: 65 · Ekip: 3 · Script: 74 · Doküman: 140
