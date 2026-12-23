# CONTEXT — keel

> Canlı durum dosyası. Her oturum açılışında okunur, her dilim kapanışında güncellenir.
> Son güncelleme: 2026-12-23 · Sürüm: 0.48.3

## Şu an neredeyiz
<!-- @id:NOW @required:true -->
- **Sürüm 0.48.3 (2026-12-23):** develop master'a birleşti ve `v0.48.3` etiketlendi; 0.34.0 sonrası birikmiş değişiklikler CHANGELOG'da bu başlık altında. 0.48.1–0.48.3 düzeltmeleri: yükseltmede kaybolan kapı ayarı, full projede paylaşım kapısı, `install --list` ve Node denetimi.
- **Oturum kapanışı, belge, paylaşım ve yetenek (2026-12-23, ADR 0038–0040):** `kit.mjs kapat` tek zincir; yeni özellik kullanıcı belgesi ister; `adim gizli` proje adı ve kişisel bilgiyi durdurur; `kit.mjs yetenek` 20 alanın kararını tutar, yeni kanıtta yeniden açar.
- **Adım denetimi ve sohbet kaydı (2026-12-23, ADR 0036, 0037, 0.48.0):** `kit.mjs adim` her adım ve seçimin zorlanıp zorlanmadığını gösterir; checkpoint, commit-msg, kapanış ve sürüm eksikte durur. `kit.mjs sohbet` ve `sohbet-kaydi` skill'i dökümü yerelde, özeti git'te tutar. 0.48.0 göçü kapısı yazılı olmayan projelerde kapıları açar.
- **Committer guard (2026-12-22, ADR 0034, R13):** ajanlar kullanıcı kimliğiyle commit atar. `kit.mjs committer` kimliği makine geneline (`keel/config.json` → `committer`) bir kez kaydeder. Kapılar: `checkpoint` commit öncesi `guardCommitter` (ajan/eksik kimliği makine kaydıyla depo config'ine yazar, yoksa durur), `.githooks/pre-commit` → `committer --check` (düz `git commit` dahil), `verify` R37 WARN (ajan kimliği), `open` `Committer:` satırı, `commit-msg` ajan imzasını commit'i durdurarak reddeder. `init`/`init-full` bootstrap commit'i `agent-kit` yerine çözülen kullanıcı kimliğini kullanır; `KEEL_ALLOW_AGENT_COMMITTER=1` acil geçiş. Test: `tests/committer.test.mjs` (9 test).
- **Guard yayılımı + git hijyeni (2026-12-22):** 15 ürün reposu 0.47.0'a yükseltildi; kit dosyaları `kit.lock.json` kümesiyle seçilip `chore(kit): upgrade to 0.47.0` + `kit.lock.json sync` commit'leriyle Gitea'ya push'landı. Bir projeye `kit:begin/end` bloğu, bir betiğe BOM eklendi. Keel'in tüm geçmişi (develop+master+3 tag) Conventional Commits İngilizce'ye normalize edilip GitHub + Gitea'ya force-push edildi — SHA'lar değişti.
- **Skill ekleme/çıkarma dalgası (2026-12-21):** SkillHub kit'ten tamamen temizlendi (repo-research/kit-yonetimi, şema, brief'ler, SOURCES; CHANGELOG/handoff'ta tarihî anma kaldı). `delphi-core` + `pascal-fpc` skill'leri ve `delphi`/`pascal` paketleri kaldırıldı (kişisel repo linkleri; `desktop-delphi` proje modu korunuyor). `base` paketine 6 skill eklendi: `komut-ciktisi-ayristirma` (dış cmd-output-parser'ın Node portu, `skills/komut-ciktisi-ayristirma/scripts/parse-cmd-output.mjs`) + popüler repolardan Türkçeye uyarlanan `sistematik-hata-ayiklama` (obra/superpowers), `test-gudumlu-gelistirme`, `kod-incelemesi`, `guvenlik-sikilastirma`, `api-tasarimi` (addyosmani/agent-skills; MIT, NOTICE+LICENSE klasörde).
- **shotocr aracı (2026-12-19):** `scripts/shotocr.mjs` (+ `.ps1` sarmalayıcı) — görsel okuyamayan modellerin içerik okuma yolu. Üç mod: varsayılan URL/görsel → PNG → `Windows.Media.Ocr` metin; `--dom` URL/.html → görünür yapı ağacı (bağımlılıksız mini HTML ayrıştırıcı, headless `--dump-dom` dahil); `--layout` OCR satırlarını x/y koordinatıyla basar (düz resimde layout tahmini). `payload.json` lite.files'a eklendi: lite projelerde betik `bin/` altında doğar, full projede `scripts/` kopyasıyla gelir. Doğrulandı: bir panel mockup'ı üç modda da okundu (TR metin + DOM ağacı + koordinatlar). `--browser`/`SHOTOCR_BROWSER` ile tarayıcı ezilir.
- **Keel adı ve proje yükseltmesi (2026-12-17, ADR 0029–0033, 0.44–0.47):** bağ haritası, kodlama kapısı, `release-boyut`; kitin adı Keel (`KEEL_KIT_DIR`, `keel/config.json`, `keel` komutu; eski adlar geçişte okunur). Kit `keel` adıyla kuruldu; 13 proje 0.47.0'a yükseltildi, verify 0 FAIL. Q-007..Q-011 ADR 0033 + SPR-001..004 olarak planlı.
- **Bağ haritası (2026-12-17, ADR 0029, 0.44.0):** kuyruk `Q-NNN` + `refs`, dokümanlarda `@id:REFS`; `kit.mjs graph` → `.agents/graph.json` (JSON kayıt, `--format toon` ajan görünümü). verify R35 yalnız açık kopuk bağda FAIL; hiza tavsiyeleri `graph check`/`open`'da. Lite projelere `upgrade` + `0.44.0` göçü ile gider.
- **Satır sonu LF ve `.editorconfig` (2026-12-17):** kitteki CRLF/karışık 56 dosya LF'ye çevrildi (`tests/fixtures` hariç); kilit hash'i LF'ye indirgendiği için projeler etkilenmez. `.editorconfig` (LF, son satır sonu; `charset` yok, `.ps1` BOM'u korunur) lite `seed` ve full `PROJECT_OWNED` ile projelere gider, varsa ezilmez. Kit deposunda `core.autocrlf=false` (yerel). `self-upgrade.test.mjs:65` kit eski `agent-env-setup` yolunda koşunca düşer (test o yolu "başka makine" sayıyor) — ortam kaynaklı, eski.
- **Paralel oturumlar worktree + kısa dal (2026-12-12, ADR 0025, 0.41.0):** ikinci aktif oturum `session start` ile kendi `.zwork/worktrees/` ağacında ve iş dalından açılan `feature/<ajan>-<id>` dalında çalışır; kayıt ana ağaçta tek, `session end --merge` iş dalına `--no-ff` birleştirir ve temizler, çakışmada durur. `sprint close` ve dal normalizasyonu aktif oturumda dal değiştirmez.
- **İş sırası ve araç disiplini (2026-12-12, ADR 0023, 0.39.0):** `kit.mjs queue` + `.agents/queue.md` (yoksa ilk komut yazar; tek aktif iş, öncelikli sıra, değerlendirilecekler; `open` `İş sırası:` satırı) ve `kit.mjs toolbox` + `.agents/toolbox.json` + `tools/` (araç sırası, tekrar eden betiği kalıcı araca çevirme, `scan`). Skill'ler `odak-sira`, `arac-disiplini`; lite yük ve `0.39.0` göçü eski kuyruğu taşır.
- **Şema motoru Node'da (2026-12-12):** `ask` ve `fill` `kit.mjs` komutları (`scripts/lib/{ask,fill}.mjs`); `.ps1` betikleri ince sarmalayıcı. 14 şemanın hepsinde PowerShell sürümüyle bayt bayt aynı cevap ve çıktı ölçüldü. Test: `tests/fill.test.mjs`.
- **Ajan kendisi yükseltir (2026-12-12):** projede `node .agents/bin/kit.mjs upgrade [--dry-run]` kiti künyedeki `sourceKit`, `AGENT_KIT_DIR` ya da `~/.agent-env-setup` yolundan bulup orada çalıştırır; kitteki `upgrade` kilitsiz projede `adopt` yapar. `open` kit daha yeniyse `Kit güncellemesi` satırı verir; yönetilen blok, `project-bootstrap` (Mod D) ve `session-bootstrap` ajana planı okuyup uygulamasını ve `[manual]` satırlarını çözmesini söyler. Test: `tests/self-upgrade.test.mjs`.
- **ADR 0016 dilim 5 — TAMAM (2026-12-12):** depo proje kopyası taşımaz: `projects/` ve `kits/` git'ten çıktı (`.gitignore`; yalnız yerel çalışma alanı). `sync-kit.ps1` lite projede `kit.mjs upgrade` (kilitli) ya da `adopt` (kilitsiz) çağırır ve sonra `verify` koşar; full profilde klasör kopyası sürer. Yükseltme projenin `INDEX.md` dosyasını yeniden üretir. `INDEX.md`'den kopya bölümü kalktı; CI kopya döngüleri kalktı.
- **ADR 0016 dilim 4 — TAMAM (2026-12-12):** `node scripts/kit.mjs adopt <proje>` kilitsiz eski projeyi içeri alır: kit kopyalarını kitin Git geçmişiyle tanıyıp geriye dönük kilit kurar, eski `AGENTS.md` kit bölümlerini yönetilen bloğa çevirir, sonra yükseltir. `tests/fixtures/lite-0.34.0` (0.34.0 ile kurulmuş gerçek proje) adopt sonrası `verify` TAMAM, ikinci `upgrade` değişiklik bulmuyor.
- **ADR 0016 dilim 3 — TAMAM (2026-12-12):** `node scripts/kit.mjs upgrade <proje> [--dry-run]` kilide göre plan çıkarır ve uygular: dokunulmamış kit dosyası yenilenir, elle değişene `.kit-new` + `manual`, kitten kalkan ve dokunulmamış dosya silinir, `AGENTS.md`'de yalnız blok değişir, `migrations/<sürüm>.mjs` sırayla çalışır. Kit 0.35.0; ilk göç yolları `.agents/bin/`'e çevirir. Eski düzende kilitli bir proje bu komutla yeni düzene geçti, `verify` TAMAM.
- **ADR 0016 dilim 2b, son kısım — TAMAM (2026-12-12):** lite projede kit betikleri `.agents/bin/` altında (`node .agents/bin/kit.mjs ...`); yük listesi şema 2 (`lite.files` hedef → kaynak, `lite.retired`). `AGENTS.md` kit metni `kit:begin`/`kit:end` bloğunda; `--align` yalnız bloğu yeniler. Eski düzenli proje `kit.mjs init --align` ile taşınır (değişmemiş `scripts/` kopyaları kalkar, elle değişen `[manual]` ile korunur, yollar çevrilir). `memory-sink` ve `index` Node'da; `index-parity` kalktı.
- **ADR 0016 dilim 2b, üçüncü kısım — TAMAM (2026-12-12):** `doc-check`, `docs-site`, `session-retro` ve `project-workflow` (inspect + verify) Node'da (`kit.mjs` aynı adlı komutlar, `scripts/lib/{doc-check,docs-site,session-retro,project-workflow}.mjs`); `.ps1` betikleri ince sarmalayıcı. Projede PowerShell'e kalan araç `memory-sink`. Testler: `tests/{docs,session-retro,project-workflow}.test.mjs`.
- **ADR 0016 dilim 2b, ikinci kısım — TAMAM (2026-12-12):** `session`, `checkpoint` ve `sync-context` Node'da (`kit.mjs session|checkpoint|context`, `scripts/lib/{util,session,checkpoint,context}.mjs`); aynı adlı `.ps1` betikleri argümanı Node'a aktaran ince sarmalayıcı. Lite projeler bu modülleri alır. Testler: `tests/{session,checkpoint,context}.test.mjs`.
- **ADR 0016 dilim 2b, ilk kısım — TAMAM (2026-12-12):** yük listesi ve lite şablonları `payload/` altında. Lite kurulum ve mevcut projeyi hizalama yalnız Node'da (`kit.mjs init`, `--align`); PowerShell lite yolu, `-Legacy` ve `init-parity` kalktı, yerine `tests/init.test.mjs`. Ekip metni `payload/lite/team.md.tpl`'de tek kaynak; full init de ekibi Node'dan yazar (`kit.mjs workflow-init`).
- **ADR 0016 dilim 2a — TAMAM (2026-12-12):** `kit.mjs index` ve `kit.mjs init` Node'da; `init-project.ps1` varsayılanı `lite`, yeni lite projeyi Node'a devreder (`-Legacy` PowerShell yolu). `tests/init-parity.ps1` boş, Rust, Python ve `--git` senaryolarında iki init'in aynı projeyi kurduğunu ölçer. `INDEX.md` artık Git dışı `docs/team` klasörüne bakmıyor (CI'da hep bayat çıkıyordu); CI Node 22.
- **Kalıcı iş akışı:** `scripts/workflow.mjs` kit, Lite ve Full projelerde kullanılabilir. Uygulama ve inceleme ayrı adımlar, durum yerelde kalıcı. Özel tarifler `.devin/workflows/` altında tutulur.
- **Dağıtım ve devir (2026-12-09):** 12 dış projede doğrulama ve CLI sorgusu geçti; değişiklikler yerel ağaçlarda. `scripts/workflow.ps1` PowerShell girişi eklendi; `List` dış kopyalarda doğrulandı.
- **Agent Plugins 1.0.0 (0.34.1) — TAMAMLANDI:** `plugin.json` (name `agent-env-setup`, v0.34.1, author object, keywords) ve `mcp.json` (stdio, `node mcp/kit-server.mjs`) köke eklendi. 20 skills SKILL.md frontmatter (`name`+`description`) zaten uygundu, değişiklik gerekmedi. `AGENTS.md` §4 klasör haritası güncellendi.
- **Aşama:** Fabrika + denetim + kalite katmanı tamam. MCP yüzeyi (9 araç) çalışıyor; uçtan uca akış `flow-test.ps1` ile CI'da doğrulanıyor. Türe göre kalite denetimi `quality-review` skill'i olarak eklendi. **Hizalanma katmanı** eklendi: `alignment-test.ps1` taze ajanın projeyi yalnızca dosyalardan okuyabildiğini 28 kontrolle kanıtlıyor; proje sözleşmesi “İlk komut” satırı ve platform vaadi taşıyor. **Yeniden üretim** eklendi: `rebuild-project.ps1` projeyi kendi `recipe/` tarifinden sıfırdan üretiyor; aynı tariften iki üretim birebir aynı çıktı verdi. **Kabuk yedeği** eklendi: “İlk komut” bash için `powershell.exe -File ./scripts/verify.ps1` eşdeğerini ve “powershell yoksa risk yaz” kuralını taşıyor.
- **Ürün kabulü:** Yaşam döngüsü, bootstrap ve `quality-review` güncellendi. Lite/full init, önizleme, hizalama ve Review/Release kanıtı geçici örneklerde doğrulandı.
- **Ekip keşfi (0.28.0):** proje sözleşmesi `teams/<ekip>/TEAM.md` + `team.ps1` kütüğünü anıyor; `alignment-test` 29. kontrolle bunu zorunlu tutuyor. Amaç: prompt'ta “ekip kullan” demeden ajanın keşfetmesi.
- **Git yönetimi (0.29.0):** `checkpoint.ps1` — kapılar yeşilse commit, kırmızıysa hayır. Gerçek ajan turu dilimi bitirdi (Cargo iskeleti, 3 test, verify 0) ama commit atmadı; diskte 7 değişiklik sahipsiz kaldı. Ayrıca ajanın `CONTEXT NEXT` ≠ `handoff NEXT` drift'ini `handoff-check` yakaladı.
- **Üretim doğrulama (0.30.0):** `production-converge.ps1` — tariften geçici kopya doğurur, her turda silip yeniden üretir, kapıları koşar ve sha karşılaştırır. `projects/` altında tarifli proje yoksa `atlandı` der. Gerçek proje yıkılmaz.
- **Araştırma (2026-11-16):** `research/2026-11-16-github.md`, `-forge-alternatifleri.md`, `-uretim-motorlari.md`, `-platform-dortlu.md`, `-platform-editorler.md`, `-ekip-tasarimi.md`.
- **Depo:** `git init` + commit'ler atıldı; CI: kök `verify -Strict`, `sync-kit -DryRun`, `index -Check`, `flow-test`, iş akışı testleri, Node testleri (adopt fikstürü dahil) ve PowerShell'siz Node işi. **Hazır olan:** 15 şablon + 14 şema · 19 script (18 komut + `_lib`) · 24 denetim kuralı (R01–R24) · `designer/` (15 brif) · 58 skill (kit bileşeni + yığın paketi + base kapasite) · 3 ekip (`kit-gelistirme`, `ozellik-teslimi`, `rust-backend`) · ADR 0001–0014 · `INDEX.md` · `team.ps1` kütüğü · MCP (9 araç) · `flow-test.ps1` v2 (25 kontrol) · `flow-converge.ps1` (2 ardışık yeşil) · `alignment-test.ps1` (28 kontrol, `-AuditOnly`) · `rebuild-project.ps1` (tariften sıfırdan üretim) · `sprint` şablonu + `sprint-plan`
- **Hazır olmayan:** türev skill otomatik tazeleme, platform adaptörleri (hook/steering), `.agents/skills` junction.
- **Veri kaybı koruması (0.33.0):** `init-project` mevcut proje dokümanlarını ezmez (yalnız eksikleri `fill -Only` ile üretir; `-Force` yıkıcı), `rebuild-project` tarifteki `carry` listesiyle kodu taşır.
- **Ajan disiplini (0.33.1):** tekrar döngüsü durdurma kuralı (kit `AGENTS.md` §8) ve Kiro `.kiro/steering` işaretçisi (proje şablonu); steering içeriği kopyalamaz. **Şema çözümü (0.33.2):** `fill`/`ask` `-Schema research` gibi bir adı, aynı adlı klasör varsa şema sanıp okumaya çalışıyordu; artık yalnız dosya kabul edilir.
- **Evrensel Harness + `lite` Profil + `BOOTSTRAP.md` (2026-12-04):** `init-project.ps1 -Profile lite` (`master` + `develop`, `main` yok), `align-project.ps1 -NormalizeBranches`, `verify.ps1` `R25`/`R26`/`R27` + `-Compact`, `sync-context.ps1 -Compact`, `install-global-bootstrap.ps1` ve kök `install.ps1` tamamlandı.
- **Orkestrasyon Sözleşmesi (2026-12-05):** `.agents/workflows/orchestration.md` (subagent/swarm derinlik 2, ekip/bağımsız inceleme, 2 tekrar kilidili sınırlı doğrulama döngüsü) + `.agents/adapters/_template.md` platform eşlemesi eklendi; `init-project`, `align-project` ve `sync-context -Mode Open` üzerinden hem `lite` hem `full` projelere otomatik aktarılıyor.
- **Oturum Takibi + Milestone Handoff (2026-12-05):** `scripts/session.ps1` (`Start` kapsam çakışma kilidi, `Heartbeat`, `End`, `Release`, `List` → `.agents/sessions.json` + `.agents/claims.md` + `.agents/logs/sessions.jsonl`) ve `scripts/checkpoint.ps1 -Milestone` (`docs/handoffs/<tarih>-<slug>.md` otomatik arşiv) eklendi; `sync-context -Mode Open` aktif ve son oturumları gösterir.
- **Kullanıcı Profili ve İster Hafızası (2026-12-05):** `.agents/user-profile.template.md` + `.agents/user-profile.md` (tarz, kırmızı çizgiler, `P0`/`P1` aktif isterler) eklendi; `init-project`/`align-project` projeye kopyalar (`sync-kit` ezmez), `sync-context -Mode Open` açılışta gösterir.
- **Doküman Gerçeklik & Drift Kapısı (2026-12-05):** `scripts/doc-check.ps1` (kod değişti ama doküman güncellenmedi uyarısı + dokümandaki somut dosya yolu referanslarının diskte varlık kontrolü) eklendi; `sync-context` (Close), `Get-LiteKitFiles` ve `orchestration.md` içine bağlandı.
- **Kesintisiz Tamamlama & Kısa Çıktı (2026-12-05):** `orchestration.md`, `user-profile.template.md`, `init-project.ps1` (`lite`) ve `project-agents.md` (`full`) içinde gereksiz onay sorma, iş bitmeden duraklama ve uzun anlatımla context şişirme yasaklandı.
- **Kit-Özel Self-Test (2026-12-05 → 2026-12-12):** PowerShell self-test kalktı; kapsamı `tests/sync-align.test.mjs`, `tests/session.test.mjs` ve `tests/init.test.mjs` içinde.
- **Standart MkDocs Sürekli Dokümantasyon (2026-12-05):** `scripts/docs-site.ps1` (`Init`/`Build`/`Serve` → `mkdocs.yml`, `docs/index.md`, `docs/nasil-guncellenir.md`), `init-project.ps1 -WithDocs`, `doc-check.ps1` `mkdocs.yml` `nav:` doğrulaması ve `.gitignore` `site/` eklendi; ajanların kod değişince `docs/` güncellemesi zorunlu kılındı.
- **Brownfield `verify.ps1` Filtresi (2026-12-05):** `worktrees`, `.qoder` ve `samples` dizinleri `R09` tarama dışı bırakıldı.
- **Proje Yapısı ve Komut Tarayıcısı (2026-12-09):** `projectProfile` (`scripts/lib/profile.mjs`) derinlik 0–2 taramayla çoklu stack (`rust`, `delphi`, `ts`, `py`, `go`, `dotnet`), proje türü (`desktop-tauri`, `desktop-delphi`, `mcp-server`, `monorepo`, `web-app`, `ops-infra`, `service-cli`), gerçek `verify` komutları ve `project-workflow` sinyallerini (`recovery`, `installer`, `mcp`) otomatik çıkarıp `init`/`align` içine işliyor.
- **Yerel Trace ve Retrospektif (2026-12-09):** `scripts/session-retro.ps1` (`.agents/logs/sessions.jsonl`, `.agents/sessions.json`, `.zwork/memory/notes.jsonl` ve opsiyonel `-RunChecks` çıktılarından bayat kilit, doğrulamasız kapanış, gizlenen sır, sıcak kapsam ve iyileştirme önerileri) eklendi.
- **Odak Kilidi ve Bekleyen Kuyruk (2026-12-09):** `AGENTS.md` (`R9`), `project-agents.md`, `init-project.ps1`, `orchestration.md` ve `user-profile.template.md` içine "elindeki iş bitmeden yeni konuya atlama, `.agents/user-profile.md` → `Bekleyen Kuyruk` altına öncelik sırasıyla not et" kuralı eklendi; `sync-context -Mode Open` kuyruğu da gösterir.
- **Aşama Checkpointer, Telemetri ve Trace→Kural Taslağı (2026-12-09):** `session.ps1` içine `-Stage` (`plan`/`build`/`verify`/`review`/`release`) ve kapanış telemetrisi (`durationSec`, `changedFilesCount`), `session-retro.ps1` içine `avgDurationSec`, `stageCounts` ve tekrarlayan anomaliler için `ruleDrafts` (AGENTS.md/TEAM.md kural taslağı) eklendi.
- **Kit Kökü MkDocs + Zorunlu Doküman Seçimi (2026-12-09):** Kit kökünde `mkdocs.yml`, `docs/index.md`, `docs/nasil-guncellenir.md` kuruldu; `BOOTSTRAP.md`, `orchestration.md`, `init-project.ps1` ve `project-agents.md` içine hedefte dokümantasyon düzenini mutlaka seçme kuralı (varsayılan `mkdocs`) eklendi.
- **Eval Seti + Kritik Yüzey Interrupt (2026-12-09):** `tests/evals.ps1` (`5/5` davranışsal regresyon eval) ve `checkpoint.ps1` kritik yüzey `interrupt` kilidi (`-Evidence` / `-AcknowledgeCritical`) tamamlandı.

<!-- @end -->

## Son kararlar (ADR)
<!-- @id:DECISIONS @required:false -->

- ADR 0034: commit kimliği makine geneline bir kez kaydedilir (`kit.mjs committer`); checkpoint + pre-commit kapısı ajan/eksik kimliği kullanıcı kimliğiyle düzeltir ya da durdurur; bootstrap commit'i de kullanıcı kimliğini kullanır, `agent-kit` yalnız son çare.
- ADR 0032: kitin adı Keel; eski adlar (AGENT_KIT_DIR, agent-env-setup/config.json, ~/.agent-env-setup) geçişte okunur ve yazılır, mem0 user_id eski adla kalır.
- README yeniden yazıldı (TR `README.md` + EN `README.en.md`, `assets/logo.svg`, MIT `LICENSE`); AGENTS.md §4 haritasına assets/ + README.en.md işlendi. Commit konusu standardı Conventional Commits + ADR/sprint/talimat referansları (checkpoint-commit + checkpoint.mjs UYARI); git geçmişi tek kimliğe normalize edildi.
- ADR 0031: release/boyut standardı tek skill'de; bedelli ayarlar bedeliyle sunulur, varsayılan değil; conform tavsiyesi, verify değil.
- ADR 0030: kodlama bütünlüğü talimatla değil kapıyla korunur (R36); var olan bozulma temel çizgide, yalnız yenisi durur.
- ADR 0029: bağ haritası üretilir, elle yazılmaz; kaynak Markdown, kayıt JSON, TOON yalnız çıktı; verify yalnız açık bağı kırar.
- ADR 0023: odak kilidi `.agents/queue.md` sırasında (yoksa ilk `queue add` yazar), komut `kit.mjs queue`; araç sırası MCP → kit → kayıtlı araç → stack → Node, tekrar eden betik `kit.mjs toolbox new` ile `tools/` altında kalıcı araç.

- Açılış özeti iki proje yetenek dizinini tarar ve aynı klasör adında sürüm kontrolündeki kaynak dizini önce okur. Ortak orkestrasyon sözleşmesi alt ajan kapsamını, bekleyen işin sorumlusunu ve bağımsız inceleme kanıtını belirtir.

- Pilot projenin dört bulgusu işlendi (UTF-8 girişi, ayrı kit commit örneği, görünür kimlikle devir, gizli devir metni); kit hizalaması değişen dosyaları kayda alır, sonraki ajan Git durumuyla karşılaştırıp doğrulanan farkı commit eder.

- İşe özel devir oturum kimliğiyle okunur. Oturum yazımları çalışma ağacı başına kilitlenir ve seçici commit yalnız bildirilen dosyaları alır. Lite ve Full projeler araç keşfi ve betik yeniden kullanımı kurallarını açılışta uygular.

| No | Karar | Tarih |
|---|---|---|
| [0001](docs/adr/0001-kit-ve-projects-birlikte.md) | Kit kökü + `projects/` birlikte; araç bağımsız tek `AGENTS.md` | 2026-11-15 |
| [0002](docs/adr/0002-fabrika-skill-team-proje.md) | Fabrika: skill/ekip/proje aynı şablon+şema hattını kullanır | 2026-11-15 |
| [0003](docs/adr/0003-designer-katmani.md) | Şablonları üreten `designer/` katmanı; parite R14 ile garantili | 2026-11-15 |
| [0004](docs/adr/0004-kalici-init-ve-kit-uretimi.md) | `agent.config.json` künyesi + `new-kit` ile kit üreten kit | 2026-11-15 |
| [0005](docs/adr/0005-skill-kompozisyonu.md) | Paket (`new-skills`) → türetme (`extend-skill`) → ekip (`-Members`) zinciri | 2026-11-15 |
| [0006](docs/adr/0006-sync-kit.md) | Kit tazelemesi tek komut: `sync-kit.ps1` (kök kapısı + kopya başına verify) | 2026-11-16 |
| [0007](docs/adr/0007-denetim-sikilastirma.md) | R19 boş zorunlu blok, `sync-kit -DryRun` fark varsa exit 2 | 2026-11-16 |
| [0008](docs/adr/0008-coklu-spec.md) | Çoklu spec: `specs/NNN-<slug>/spec.md`, PRD yolu `{{ANS:PRD_PATH}}` ile şemadan | 2026-11-16 |
| [0009](docs/adr/0009-skill-hiyerarsisi.md) | Dört eksen: kapsam, kompozisyon, türetme, delegasyon | 2026-11-16 |
| [0010](docs/adr/0010-ekip-tasarimi.md) | Kit geliştirme ekibi: artefakt bazlı üyelik, paralel oku/seri yaz, altı alanlı devir, R23 | 2026-11-16 |
| [0011](docs/adr/0011-skill-turu.md) | Skill türü: `component` / `capability`, R24 ile zorunlu | 2026-11-16 |
| [0012](docs/adr/0012-delegasyon-agaci.md) | Skill ajan sahiplenmez; sınırı `TEAM.md` çizer, ağacı çalışma zamanı kurar (derinlik 2) | 2026-11-16 |
| [0013](docs/adr/0013-mcp-adaptoru.md) | MCP: scriptler tek kaynak, MCP gözlem yüzeyi | 2026-11-16 |
| [0014](docs/adr/0014-mcp-yazma.md) | MCP yazma: `confirm` + doğrulama + kütük; `kit_init_project` yalnız `projects/` altına | 2026-11-16 |
| [0015](docs/adr/0015-tek-bagimlilik-node.md) | Tek çalışma bağımlılığı Node: `kit.mjs`; her taşıma eşdeğerlik testiyle | 2026-12-12 |
| [0016](docs/adr/0016-kit-yuku-ve-yukseltme.md) | Kit yükü `payload/`, projede `.agents/` ad alanı, `kit.lock.json` + `upgrade`/`adopt`; 0001 ve 0006'nın kopyalama kısmının yerini alır | 2026-12-12 |

<!-- @end -->

## Açık sorular
<!-- @id:OPEN_QUESTIONS @required:false -->


- [?] Türev skill, temel skill güncellenince nasıl tazelenir: `extend-skill -Force` mi, otomatik diff mi?
- [?] `project` şeması 20 soru soruyor; "hızlı init" (8 soru) profili gerekli mi?

- [?] Taşıma yüzeyi: GitLab.com (hosted Windows runner) mı, kendi Gitea/Forgejo mu?
- [?] Platform skill keşfi için `.agents/skills` junction kurulsun mu?
- [?] Hook/steering adaptörleri ilk hangi platform için üretilecek?
- [?] Akış testi v2 yayımlandı (proje + şablon + skill + ekip); kapsam dışı kalan: çoklu şablon paketi, `new-kit`, `extend-skill`.
- [?] `alignment-test` yalnız kökte mi koşsun, her kopyada da (kendi `-AuditOnly` moduyla) mı? Şimdilik kök + CI; kopya başına maliyet ~3 sn.
- [?] `project` şemasındaki `START` cevabı ürün komutuyla mı (`cargo build`) değişmeli, yoksa `verify` kalıcı mı?
- [?] `kit-agents` şablonu aynı “İlk komut” sözleşmesini taşımalı mı? `alignment-test` şimdilik yalnız `kind=project` ölçüyor, kit kopyasını atlıyor.
- [?] PowerShell bulunmayan (bash-only) ortamlar için Node tabanlı bir doğrulama (`verify.mjs`) gerekli mi? Şimdilik sözleşme “risk yaz” diyor.

<!-- @end -->

## Sıradaki adım
<!-- @id:NEXT @required:true -->
Ürünleri 0.48.3'e tek tek yükselt: `node scripts/kit.mjs upgrade <proje> --dry-run`, planı oku, uygula, `adim list` eksiklerini kullanıcıya sor. Değerlendirilecek: `sourceKit` yolu makinede yoksa upgrade bulunan kitin yolunu yazsın.
<!-- @end -->
