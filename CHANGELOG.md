<!-- template: changelog | şema: changelog (veya project) | format: Keep a Changelog + SemVer -->
# Changelog

Bu kitin kayda değer tüm değişiklikleri. Format [Keep a Changelog](https://keepachangelog.com/), sürümleme [SemVer](https://semver.org/).

## [Unreleased]

- **ADR 0016 dilim 3 — `kit.mjs upgrade`:** `node scripts/kit.mjs upgrade <proje> [--dry-run] [--json]` projeyi kilitteki kit sürümünden bu kitin sürümüne yükseltir; önce plan, sonra uygulama (`scripts/lib/upgrade.mjs`). Karar tablosu kilitteki hash'e göre: yoksa eklenir, dokunulmamışsa üzerine yazılır, elle değiştirilmişse ezilmez ve yanına `<yol>.kit-new` yazılır (`manual` satırı), kitten kalkıp dokunulmamışsa silinir (boş klasör de), kitten kalkıp elle değiştirilmişse korunur ve kilitte kalır. Seed dosyası yalnız yoksa yazılır. Lite `AGENTS.md`'de yalnız `kit:begin`/`kit:end` arası değişir; blok yoksa `manual`. Yapısal adımlar `migrations/<sürüm>.mjs` (`before`/`after`, tekrar çalıştırılabilir), kilitteki sürümden sonra bu kitin sürümüne kadar sırayla; ilk göç `0.35.0` proje metinlerindeki kit yollarını `scripts/` → `.agents/bin/` çevirir. Sonunda kilit yeni yükle yazılır, `agent.config.json` geçmişine `upgrade` satırı eklenir; geri sürüme inilmez. Kit sürümü 0.35.0. Testler: `tests/upgrade.test.mjs`.
- **ADR 0016 dilim 2b (son kısım) — kit betikleri `.agents/bin/` altında:** lite projede kit artık `scripts/`e yazmaz; komutlar `node .agents/bin/kit.mjs ...` ve `.agents\bin\<ad>.ps1`. Yük listesi şema 2: `lite.files` proje yolu → kit kaynağı eşlemesi, `lite.retired` eski yollar. Projeye giden `.md` metinlerinde kit yolları yeni yere çevrilir (`<kit>/scripts/...` gibi kit deposunu gösteren yollar kalır). `AGENTS.md` kit metni `<!-- kit:begin -->` / `<!-- kit:end -->` arasında (`payload/lite/agents-block.md.tpl`); `--align` yalnız bu bloğu yeniler, dışı projenindir; bloğu olmayan eski dosyaya dokunulmaz, `[manual]` yazılır. Eski düzenli proje `kit.mjs init --align` (veya `sync-kit.ps1`) ile taşınır: değişmemiş `scripts/` kopyaları kalkar, elle değişen korunur ve `[manual]` satırı alır, proje metinlerindeki yollar çevrilir (`scripts/lib/align.mjs` `migrateLayout`). `memory-sink` Node'da (`kit.mjs memory-sink`, `scripts/lib/memory-sink.mjs`); `index.ps1` ince sarmalayıcı, eski PowerShell uygulaması ve `tests/index-parity.ps1` kalktı. `_lib.ps1`'den lite kopya yardımcıları kalktı; `sync-kit.ps1` lite kopyaları Node'a devreder. Testler: `tests/memory-sink.test.mjs`, taşıma ve yönetilen blok (`init.test.mjs`), yol çevirisi (`manifest.test.mjs`).
- **ADR 0016 dilim 2b (üçüncü kısım):** doküman denetimi, doküman sitesi, oturum retrospektifi ve ekip profili/teslim kanıtı denetimi Node'da: `node scripts/kit.mjs doc-check`, `kit.mjs docs-site <init|build|serve>`, `kit.mjs session-retro`, `kit.mjs project-workflow <inspect|verify>` (`scripts/lib/doc-check.mjs`, `docs-site.mjs`, `session-retro.mjs`, `project-workflow.mjs`). Aynı adlı `.ps1` betikleri aynı parametreleri alıp Node'a devreden ince sarmalayıcı; çıktılar eski PowerShell uygulamasıyla satır satır karşılaştırıldı. `context close`, `checkpoint` ve lite `init --docs` artık PowerShell başlatmadan bu modülleri doğrudan çağırır (yalnız `memory-sink` PowerShell'de kaldı). Ekip profili kuralları (`workflowProfile`) `init.mjs`'ten `project-workflow.mjs`'e taşındı. Lite yüküne dört modül ve `profile.mjs` eklendi; `_lib.ps1`'den `Read-ProjectSessions` kalktı. Testler: `tests/docs.test.mjs`, `session-retro.test.mjs`, `project-workflow.test.mjs` (toplam 52).
- **ADR 0016 dilim 2b (ikinci kısım):** oturum kaydı, checkpoint ve açılış/kapanış kontrolü Node'da: `node scripts/kit.mjs session <start|heartbeat|end|release|list|show|redact>`, `kit.mjs checkpoint`, `kit.mjs context <open|close>` (`scripts/lib/session.mjs`, `checkpoint.mjs`, `context.mjs`, ortak `util.mjs`). `session.ps1`, `checkpoint.ps1` ve `sync-context.ps1` aynı parametreleri alıp tek base64 JSON argümanıyla Node'a devreder (Node yoksa `[ENGEL]`, çıkış 2). Proje kilidi adlandırılmış Mutex yerine geçici klasörde kilit dizini. Henüz PowerShell olan `doc-check`, `project-workflow -Mode Verify` ve `memory-sink` Node'dan çağrılır. Milestone devri dosya sonunda boş satır bırakmaz (`git diff --check` kapısını kırıyordu). Lite yüküne dört modül eklendi; `_lib.ps1`'den `Open-ProjectCoordinationLock`, `Protect-SessionRecord`, `Read-ProjectPathList`, `Test-SessionPathWithin` kalktı. Testler: `tests/session.test.mjs`, `checkpoint.test.mjs`, `context.test.mjs`.
- **ADR 0016 dilim 2b (ilk kısım):** projeye giden yükün listesi ve lite metin şablonları `payload/` altına taşındı (`payload/payload.json`, `payload/lite/*.tpl`). Lite kurulumun tek uygulaması Node: `init-project.ps1 -Profile lite` her durumda `node scripts/kit.mjs init`'e devreder, Node yoksa durur. Mevcut proje `kit.mjs init --align` ile kayıpsız hizalanır: proje malı dosyalar korunur, `agent.config.json` geçmişi sürer, etkilenen yollar `.agents/kit-alignment.json`'a yazılır (`scripts/lib/align.mjs`); `align-project.ps1 -Apply` bunu kullanır. PowerShell lite yolu, `-Legacy` anahtarı ve `tests/init-parity.ps1` kaldırıldı; yerine `tests/init.test.mjs`. Ekip metni tek kaynakta (`payload/lite/team.md.tpl`): `project-workflow.ps1 -Mode Initialize` kalktı, full init ekip ve profili `kit.mjs workflow-init` ile yazar.
- **ADR 0016 dilim 2a:** `init-project.ps1` varsayılan profili `lite`; yeni lite proje Node varsa `node scripts/kit.mjs init` ile kurulur (`-Legacy` PowerShell uygulamasını zorlar; mevcut proje ve `-RecordAlignment` PowerShell'de kalır). `rebuild-project` ve MCP `kit_init_project` `-Profile full` yazar. `tests/init-parity.ps1` iki init'i boş, Rust, Python ve `--git` senaryolarında karşılaştırır (dosya listesi ve bayt; JSON anlamca, zaman damgası hariç; Git dalları ve ilk commit) ve CI'da koşar. `project-workflow.ps1` kapıları sıralı yazar, boş `stacks` `[]` olur.
- **CI düzeltildi:** `INDEX.md` Git dışı yerel `docs/team` klasörünün varlığını yazıyordu; temiz checkout'ta `index -Check` hep bayat çıkıyordu. Satır iki uygulamadan da kaldırıldı, Node kontrolü satır sonu farkını yok sayar. `node --test "tests/*.test.mjs"` deseni Node 21+ ister; iki CI işi Node 22 kurar.
- **Demo projesi kaldırıldı:** `projects/demo-computer-use` (Rust computer-use demosu ve `recipe/` tarifi) kit deposundan silindi (ADR 0016: üretilen projeler kit deposunda tutulmaz). `production-converge.ps1` artık varsayılan proje taşımaz; tarifli proje yoksa `atlandı` der ve 0 döner. Betik örnekleri `projects/<proje>` kullanır.
- **Kit kilidi (ADR 0016, dilim 1):** projeye yazılan dosyaların tek listesi `scripts/lib/payload.json` (PowerShell ve Node aynı dosyayı okur; `kit` / `seed` sahipliği). `node scripts/kit.mjs manifest` yükün SHA-256 haritasını üretir (lite `.md` dosyalarında `@profile:full` çıkarılmış bayt üzerinden). `init-project` ve `sync-kit` sonunda `.agents/kit.lock.json` yazılır; kit dosyaları birebir aynı değilse kilit yazılmaz. `node scripts/kit.mjs status` sapmayı raporlar (0 temiz, 2 sapma, 1 kilit yok); `kit.mjs open` raporuna `Kit kilidi` satırı eklendi. Terminolojiye "kit kilidi" ve "sapma" kartları.
- **Yapı kararı (ADR 0016):** kit yükü `payload/` altında, üretilen projede kit yalnız `.agents/` ad alanına yazar; `AGENTS.md` içinde yönetilen blok; `.agents/kit.lock.json` (sürüm, kaynak commit, dosya hash'leri) ile planlı `upgrade` ve eski projeler için `adopt`. Uygulama beş dilimde; henüz kod değişmedi.
- **Açılış raporu makineden:** `node scripts/kit.mjs open --task "<istek>"` stack, skill (proje + makinedeki global dizinler), ekip kapıları, açık sorular, sıradaki adım ve denetimi tek çıktıda verir; uyan skill yoksa `Skill: yok` der. Lite `AGENTS.md` ilk komut olarak bunu ister ve makineye özgü skill adlarını (ör. `mem0-memory`) artık yazmaz.
- **Yeni denetimler:** R32 `generated-integrity` (üretilen sözleşmede kontrol karakteri / açılmamış değişken), R33 `path-refs` (ajanın okuduğu metinde var olmayan yol). `verify.ps1` Node varsa `kit.mjs verify`'a devreder (`-Legacy` eski uygulama). Lite kural kimlikleri kökle çakışmasın diye R30/R31; satır sınırları kökle aynı kimlikte (R26/R27).
- **Tek kaynak, iki profil:** kit metinlerinde `<!-- @profile:full -->` bölümleri lite kopyada çıkarılır (`lifecycle.md`, `orchestration.md`, `terminology.md`); adaptörler kit deposundaki araştırma yollarını artık bağlantı gibi göstermez. Lite `skills/README.md` (iskelet + "skill yoksa" kuralı) alır; `.agents/skills` boş dizin yerine `link-skills.mjs` köprüsü.
- **Çelişkiler giderildi:** bağımsız inceleme yalnız Review/Release aşamasında; proje skill yeri `skills/` (BOOTSTRAP); BOOTSTRAP 5 soru; `INDEX.md` opsiyonel/platform bileşenlerini "eksik" değil "yok — gerekmez" yazar (ADR 0001 kopya dosya yasağına itmiyor).
- **Tarif boşluğu kapandı:** R33 demo projesinin tariften üretilen sürümünde `skills/computer-use-rust` eksik olduğunu yakaladı (önceden sessizce geçiyordu). Tarif artık proje skill'ini ve `skills.local.rules` dosyasını taşır; `rebuild-project` bunları init'ten önce yerleştirir. `verify-parity.ps1` temiz kökte (0 bulgu) çökmüyor.
- **CI:** tüm node testleri, lint, MCP smoke, verify eşdeğerliği; ayrıca PowerShell'siz `ubuntu-latest` işi (`node-only`).
- **Tek bağımlılık (Node) — ilk adım:** `node scripts/kit.mjs verify` tam denetimi PowerShell'siz yapar; `tests/verify-parity.ps1` 7 kökte (`verify.ps1` ile) aynı bulgu ve çıkış kodunu ölçtü. Lite projeler `scripts/kit.mjs` + `scripts/lib/verify.mjs` alır.
- **PowerShell girişi:** `scripts/workflow.ps1 -Action List` ve diğer workflow işlemleri, aynı yerel Node yürütücüsünü kitin PowerShell komut düzeniyle sunuyor.
- **Kalıcı iş akışı:** Node tabanlı `scripts/workflow.mjs`, paralel adım sahiplenme, bağımsız inceleme tekrarı, takip, duraklatma, devam ve durdurma sağlıyor. Lite/Full init, hizalama ve kit güncellemesi aynı komutu taşıyor.

### Added
<!-- @id:UNRELEASED_ADDED @required:false @static:true -->

- **Platform adaptörleri:** `.agents/adapters/` altına `claude-code.md`, `codex.md`, `kiro.md`, `devin.md`, `antigravity.md` eklendi ve `README.md` kayıt tablosuna işlendi (kaynak: `research/2026-11-16-platform-*.md`; araştırmada olmayan bilgi "doğrulanmadı" diye işaretli). Lite profil bu dosyaları yeni projelere kopyalar.
- **`scripts/link-skills.mjs` (Node, PowerShell gerekmez):** `skills/` klasörünü `.agents/skills`, `.claude/skills` ve `.kiro/skills` olarak köprüler (Windows junction, Linux/macOS symlink). Claude Code ve Kiro `.agents/skills` okumadığından kit yetenekleri bu platformlarda görünmüyordu.
- **PowerShell'siz testler:** `tests/lint-ps-strings.mjs` (here-string backtick denetimi), `tests/mcp-smoke.mjs` (MCP sunucusu PowerShell yokken de anlamlı cevap verir). `orchestration.md` §0: stack → skill → ekip → alt ajan → eksik karar adımı ve PowerShell'siz ölçüm yolu.

- **Agent Plugins 1.0.0 manifest:** `plugin.json` (name `agent-env-setup`, version `0.34.1`, author object, description, keywords) ve `mcp.json` (stdio transport, `node mcp/kit-server.mjs`) köke eklendi; `AGENTS.md` §4 klasör haritası güncellendi. 20 skills SKILL.md frontmatter (`name`+`description`) zaten uygundu, değişiklik yapılmadı. Commits: `289a234`, `8bafed7` (`develop` branch). **Gitea push bekliyor.**
- Açılışta iki yetenek dizini birlikte taranır. Tam özet yetenek dosyalarının yollarını gösterir. Orkestrasyon sözleşmesi alt ajan görevlendirmesini, bekleyen işlerin takibini ve bağımsız incelemeye kanıt aktarımını tanımlar.
- **Eval senaryo seti (`tests/evals.ps1`) ve kritik yüzey `interrupt` kilidi:** `scripts/checkpoint.ps1` kritik yüzey (`release`/`communications`/`recovery`/`platform`) değişikliklerinde `-Evidence` veya `-AcknowledgeCritical` olmadan commit'i durdurur (`exit 2`); `tests/evals.ps1` 5 temel ajan davranışını doğrular; `projects/demo-computer-use` dilim 003 (`type`) tamamlandı.
- **Kit kökü MkDocs + zorunlu dokümantasyon seçimi:** Kit köküne `mkdocs.yml`, `docs/index.md` ve `docs/nasil-guncellenir.md` eklendi; `BOOTSTRAP.md`, `orchestration.md`, `init-project.ps1` ve `project-agents.md` içine hedef projede dokümantasyon düzenini mutlaka belirleme kuralı (varsayılan standart: `mkdocs`) işlendi.
- **Aşama checkpointer, telemetri ve trace→kural taslağı:** `scripts/session.ps1` içine `-Stage` (`plan`/`build`/`verify`/`review`/`release`) ve kapanış telemetrisi (`durationSec`, `changedFilesCount`); `scripts/session-retro.ps1` içine `stageCounts`, `avgDurationSec` ve tekrarlayan tuzaklar için hazır `ruleDrafts` eklendi.
- **Odak kilidi ve bekleyen kuyruk (`R9`):** Kit köküne (`AGENTS.md`, `.agents/user-profile.md`, `orchestration.md`) ve hedef projelere (`project-agents.md`, `init-project.ps1`, `user-profile.template.md`, `sync-context.ps1`) aktif iş bitmeden daldan dala atlamayı yasaklayan ve yeni istekleri öncelik sırasıyla `Bekleyen Kuyruk` altına not ettiren kural eklendi.
- **Yerel trace ve retrospektif (`scripts/session-retro.ps1`):** `.agents/logs/sessions.jsonl`, `.agents/sessions.json`, `.zwork/memory/notes.jsonl` ve `-RunChecks` çıktılarından bayat oturum, doğrulamasız kapanış, maskelenen sır, açık devir ve sıcak kapsam noktalarını çıkarıp öneri üreten yerel inceleme betiği eklendi (`Get-LiteKitFiles`, `orchestration.md` ve `tests/self-test.ps1` güncellendi).
- **Proje yapısı ve komut tarayıcısı (`Get-ProjectProfile`):** `scripts/_lib.ps1` içine derinlik 0–2 çoklu stack (`rust`/`delphi`/`ts`/`py`/`go`/`dotnet`), proje türü (`desktop-tauri`/`desktop-delphi`/`mcp-server`/`monorepo`/`web-app`/`ops-infra`/`service-cli`), gerçek komut çıkarımı (`Cargo.toml`, `package.json`, `pyproject.toml`, `mkdocs.yml`) ve genişletilmiş `project-workflow` yüzey sinyalleri (`recovery`, `installer`, `mcp`) eklendi; `init-project`, `align-project` ve `tests/self-test.ps1` güncellendi.
- Yerel geliştirici profili proje üretimi ve hizalaması sırasında Git dışında tutulur.

- Kit hizalama kaydı ve bekleyen kit farklarını koruyup seçici commit etme kuralı eklendi.
- **Brownfield `verify.ps1` filtresi:** `worktrees`, `.qoder` ve `samples` dizinleri `Get-MarkdownFiles` (`R09`) taramasından hariç tutuldu.
- **Standart MkDocs sürekli dokümantasyon düzeni:** `scripts/docs-site.ps1` (`Init`/`Build`/`Serve` → `mkdocs.yml`, `docs/index.md`, `docs/nasil-guncellenir.md`), `init-project.ps1 -WithDocs`, `doc-check.ps1` `mkdocs.yml` `nav:` hedef doğrulaması, `.gitignore` `site/` ve `AGENTS.md`/`orchestration.md` kod-doküman eşzamanlı güncelleme kuralı eklendi.
<!-- @end -->

## [0.34.0] - 2026-12-05

### Added
- **Kit-özel kalıcı self-test:** `tests/self-test.ps1` eklendi (projelere taşınmaz, `.gitignore` gerektirmez; `$env:TEMP\agent-kit-self-test\` üzerinde kök kapıları, `session.ps1`, artımlı `lite` proje `sync-kit`+`align` ve `kind=kit` korumasını doğrular).
- **Hizalama ve `doc-check` sertleştirmesi:** `scripts/doc-check.ps1` varsayılan kökü çağrılan dizin yerine kendi kit/proje kökünden çözer; `scripts/align-project.ps1 -Apply` hedef `kind=kit` ise proje kimliğiyle ezilmesini engeller (`exit 2`).
- **Kesintisiz tamamlama ve kısa çıktı kuralı:** `.agents/workflows/orchestration.md`, `.agents/user-profile.template.md`, `init-project.ps1` ve `templates/project-agents.md` içinde gereksiz onay sorma, iş bitmeden duraklama ve context şişiren uzun anlatım yasaklandı.
- **Doküman gerçeklik ve drift denetimi:** `scripts/doc-check.ps1` eklendi (kod/script değişip doküman güncellenmediğinde drift uyarısı ve dokümandaki somut dosya yolu referanslarının diskte varlık kontrolü); `Get-LiteKitFiles`, `sync-context.ps1` (Close) ve `.agents/workflows/orchestration.md` güncellendi.
- **Kullanıcı profili ve öncelik/ister hafızası:** `.agents/user-profile.template.md` + proje-özel `.agents/user-profile.md` (iletişim tarzı, kırmızı çizgiler, `P0`/`P1` ister listesi) eklendi; `init-project`/`align-project` eksikte kopyalar (`sync-kit` ezmez), `sync-context.ps1 -Mode Open` açılışta özetler.
- **Oturum takibi ve otomatik milestone handoff:** `scripts/session.ps1` (`Start`/`Heartbeat`/`End`/`Release`/`List`, kapsam çakışma engeli, `.agents/sessions.json`, `.agents/logs/sessions.jsonl`, otomatik `claims.md` ve `sync-context -Mode Open` özeti) eklendi; `scripts/checkpoint.ps1 -Milestone <ad>` ile milestone kapanışında `docs/handoffs/<tarih>-<slug>.md` otomatik arşivlenir.
- **Orkestrasyon sözleşmesi (subagent/swarm/loop):** `.agents/workflows/orchestration.md` eklendi ve `Get-LiteKitFiles` ile hem `lite` hem `full` projelere (`init-project`, `align-project`, `sync-kit`) otomatik dağıtıma bağlandı; `.agents/adapters/_template.md` runtime eşleme bölümü, `project-agents.md` / `lite` `AGENTS.md` karar kuralı ve `sync-context.ps1 -Mode Open` ekip+orkestrasyon görünürlüğü güncellendi.
- **Proje ekibi ve kabul kanıtı:** Lite/full init, hizalama önizlemesi ve ilk açılış proje profiline bağlandı. Review/Release komutu aynı revizyon için kanıt, farklı inceleyen kaydı ve istenirse aday SHA-256 değerini denetler.
- **Ürün kabulü:** Yaşam döngüsü kurulum, güncelleme, iletişim ve yetki değişiklikleri için ürüne özel senaryoları ve doğrulama kanıtını tanımlar. Bootstrap ve `quality-review` aynı kurala yönlendirir.
- **Branch Standardı (`master` + `develop`):** `init-project.ps1 -InitGit` ve `new-project.ps1 -InitGit` artık `master` + `develop` açıp `develop` dalında başlar (`main` açılmaz); `align-project.ps1 -NormalizeBranches` mevcut `main` dalını güvenli şekilde `master`'a taşır ve `develop` açar; CI ve `AGENTS.md` hizalandı.
- **Hizalama + Token Yönetimi + Global/IRM Dağıtım:** `scripts/align-project.ps1` (`-DryRun` / `-Apply`), `BOOTSTRAP.md` Mod C, `verify.ps1` `max-lines` (`R26`/`R27` + lite `R28`/`R29`) ve `-Compact`, `sync-context.ps1 -Compact`, `skills/project-bootstrap/SKILL.md`, `scripts/install-global-bootstrap.ps1`, kök `install.ps1`.
- **Evrensel Harness + `lite` Profil:** `BOOTSTRAP.md`, `.githooks/pre-commit`, `.agents/claims.md`, `.agents/adapters/{README,_template}.md`, `scripts/sync-context.ps1` (`-Mode Open`), `init-project.ps1 -Profile lite -Stack ... -InitGit`, `sync-kit.ps1 -External`, `verify.ps1` `R25` (`ref-integrity`).
- **0.33.0** `fill.ps1 -Only` — çoklu çıktılı şemada yalnız seçilen dosya üretilir; `init-project` mevcut dokümanları ezmez, eksikleri tamamlar.
- **R19** `required-blocks`: `docs/`, `specs/` ve kök `CONTEXT.md` içindeki `@required:true` bloğun gövdesi boşsa FAIL.
- ADR 0007 — denetim sıkılaştırma kararı.
- `.github/workflows/verify.yml` — CI: kök `verify -Strict`, `sync-kit -DryRun`, her kopyada `verify -Strict`.
- `skills/rust-pro-coder` — 11 adımlı, dil yüzeyini tarayan kapsamlı Rust skill'i (`designer/briefs/rust-pro-pack.json`).
- `skills/coding-work-plan` — kodlama hedefini doğrulanabilir dilimlere bölen plan skill'i; çıktı `docs/stories/STORY-00N.md` (`designer/briefs/coding-plan-pack.json`).
- `skills/plan-to-spec` — plandaki dilimi `specs/NNN-<slug>/spec.md` sözleşmesine çeviren skill (`designer/briefs/plan-to-spec-pack.json`).
- `templates/tasks.md` + `.agents/schemas/tasks.json` — spec'i alt dilimlere bölen uygulama planı şablonu (`designer/briefs/tasks.json`).
- `skills/spec-to-slices` — spec'ten `specs/NNN-<slug>/tasks.md` üreten kırılım skill'i (`designer/briefs/spec-to-slices-pack.json`).
- Terim sözlüğüne "Alt dilim" kartı eklendi (task/görev yasaklı).
- `skills/local-skill-scout` — yerel AI mağazalarını tarayan, ölçen ve iyileştirme öneren keşfedici skill (`designer/briefs/local-skill-scout-pack.json`).
- **R20** `skill-description`: skill description 30–500 karakter aralığında olmalı.
- `research/2026-11-16-local-skill-envanteri.md` — 1.202 skill / 12 mağaza envanteri ve katkı adayları.
- `skills/session-bootstrap` — platform tespiti + yapı denetimi + hiza; `AGENTS.md` okuma sırasında 2. sıraya girdi.
- **R21**: `session-bootstrap` skill'i zorunlu (R16–R18 ile aynı mantık).
- `research/2026-11-16-platform-dortlu.md` ve `research/2026-11-16-platform-editorler.md` — 15 platformun oturum açılış mekanizması ve talimat dosyası matrisi.
- ADR 0009 — skill hiyerarşisi dört eksen (kapsam/kompozisyon/türetme/delegasyon); terim sözlüğüne "türev skill", "ekip üyesi", "alt ajan" kartları.
- `templates/research.md` — "Yerel tarama" (`@id:LOCAL`) bölümü: araştırma önce repo + SkillHub + mağazalar.
- `kit-yonetimi` 0.2.0 — adım 5 "Araştırma önce yerelden başlar".
- `scripts/index.ps1` + `INDEX.md` — ne nerede tabloları (şablon/şema, skill, ekip, komut, doküman, kopya) + **tekrar raporu** + `-Check` CI kapısı.
- **R22**: `INDEX.md` yoksa FAIL. `sync-kit`, `init-project`, `new-kit` her kökte INDEX üretir; CI `index.ps1 -Check` çalıştırır.
- `teams/kit-gelistirme` — 8 üye / 10 skill: Konduktör, Kâşif, Planlayıcı, Sözleşmeci, Kırılımcı, Tasarımcı, Denetçi, Kâtip; paralel dallar + altı alanlı devir.
- `skills/template-designer`, `skills/audit-triage`, `skills/repo-research` — ekip üyeleri.
- **R23** `team-gates`: her kapı satırı komut/artefakt + "→ beklenen" taşmalı; metin-only kapı FAIL. ADR 0010.
- Terim sözlüğüne `dal`, `kapı`, `bütçe sınıfı`, `lens` kartları.
- `scripts/team.ps1` — ekip kütüğü: kapıları sıraya bağlar (`-Pass N -Run`); önceki adım geçmeden sonraki açılmaz (exit 2), kapı kırmızıysa failed yazılır.
- Kütük `docs/team/<ekip>.json` (yerel, `.gitignore`'da); terim sözlüğüne `kütük` kartı.
- `skills/platform-adapter` — hook/steering/talimat tasarımı: platform yüzeyi, proje/kullanıcı kapsamı, Yalnız işaretçi (ADR 0001).
- INDEX `## 9. Bileşen denetimi` — 22 bileşenin var/eksik tablosu (makine üretimli).
- `.agents/rules/skills.rules` — her skill'in türü (`component` = kit bileşeni, `capability` = üretilen yetenek); proje uzantısı `skills.local.rules`.
- INDEX §3 iki tabloya ayrıldı: 3.1 kit bileşenleri (9), 3.2 üretilen yetenekler (8).
- **R24** `skill-kinds`: türü tanımsız skill FAIL. ADR 0011; terim kartları `kit bileşeni`, `kapasite`.
- ADR 0012 — delegasyon ağacı: skill ajan sahiplenmez, sınırı `TEAM.md` çizer, ağacı çalışma zamanı kurar (derinlik 2); terminolojiye `delegasyon ağacı` kartı.
- `mcp/kit-server.mjs` — bağımlılıksız Node MCP sunucusu (stdio): `kit_status`, `kit_verify`, `kit_index_check`, `kit_skills`, `kit_teams`, `kit_bootstrap` + 4 kaynak. Salt-okunur; scriptler tek kaynak (ADR 0013).
- `mcp/README.md` — istemci yapılandırması (Claude Code, Zed, Codex).
- MCP yazma araçları: `kit_init_project`, `kit_sync`, `kit_index` — `confirm:true` zorunlu, sonrasında doğrulama, her çağrı `docs/team/mcp-ledger.json`'a yazılır. ADR 0014.
- `projects/demo-computer-use` — Rust masaüstü computer-use demosu: `docs/prd.md`, `specs/001-pencere-envanteri/spec.md` + `tasks.md`, türev `skills/computer-use-rust` (rust-pro-coder'dan).
- `mcp/` kit-malı yapıldı: `sync-kit` sunucuyu her kopyaya taşıyor; istemci yapılandırması yine istemciye ait (README'de örnekler). Sürüm 0.20.1.
- `new-project.ps1` kit-malı listeyi `Get-KitOwnedDirs`'ten okuyor → yeni doğan projede `mcp/` var.
- `kit_init_project` MCP aracına `answers` parametresi eklendi; demo proje MCP üzerinden sıfırdan yeniden üretildi (`mcp/` doğuştan). Sürüm 0.20.2.
- `init-project -Path` artık otoriter: `new-project` slug'ı farklıysa klasör istenen yola taşınıyor; çıktıya `[proje] <yol>` makine işareti eklendi.
- `scripts/flow-test.ps1` — MCP üzerinden uçtan uca akış testi (init → doğrula → ikinci init → temizlik); iki ardışık tur yeşil, CI'ya kapı olarak eklendi. Sürüm 0.20.3.
- `skills/quality-review` — türe göre kalite denetimi (skill, ekip, şablon, spec, tasks, PRD, ADR, araştırma, proje); lens'li bulgu + geçti/koşullu/red. `kit-gelistirme` ekibine üye.
- **R19 kapsamı genişledi:** `skills/**/SKILL.md` ve `teams/**/TEAM.md` içindeki boş zorunlu bloklar da FAIL.
- **Gizli denetim kaçağı düzeltildi:** `Select-Object -Unique` FileInfo'ları dosya adına göre tekilleştiriyordu; 69 dosyadan 22'si taranıyordu. Artık tam yol anahtarı; R08/R19 tüm dosyaları görüyor. Sürüm 0.21.0.
- `scripts/flow-converge.ps1` — hattı olgunlaşana kadar koşturur: `flow-test` tekrarlanır, `RequireGreen` ardışık yeşil olunca 0; aynı hata iki tur üst üste tekrarlarsa **exit 2** (kaynağı düzelt, tur artırma).
- `quality-review` 9. adım: hat düzeyinde `flow-converge` exit 0 olmadan "olgun" denmiyor. Sürüm 0.22.0.
- `flow-test.ps1` v2 — 25 kontrol: proje doğuşu (MCP) + şablon üretimi (R14 parite) + skill üretimi (türsüz → R24 FAIL, satır eklenince yeşil) + ekip üretimi (R23 kapı) + temizlik (kart/kurallar geri yüklenir, INDEX güncel). Sürüm 0.23.0.
- `templates/sprint.md` + `sprint` şeması — sprint hedefi, kapsam, kapasite (S/M/L), kapılar, demo, risk.
- `skills/sprint-plan` — alt dilimleri sprintlere böler (`docs/sprint.md`); `kit-gelistirme` dışında da kullanılabilir (capability).
- Demo: `projects/demo-computer-use/docs/sprint-001.md` (S1 — alt dilim 1–2, demo `cargo run -- list --json`). Terminolojiye `sprint` kartı. Sürüm 0.24.0.
- `scripts/alignment-test.ps1` — **taze ajan hizalanma testi**: MCP ile proje doğurur, sonra yalnızca dosyalardan 25 kontrol yapar (ilk komut, okuma sırası, CONTEXT NEXT = handoff NEXT, künye, yetenekler, kapılar, yazar-makinesi yolu sızıntısı, platform kopyası yokluğu, MCP `kit_status`). `-Project <yol> -AuditOnly` ile mevcut projeyi de denetler. Sürüm 0.25.0.
- `project-agents` şablonu + `project` şeması: okuma sırası `session-bootstrap` ile başlar, **“İlk komut”** satırı (`{{ANS:START}}`) ve platform vaadi eklendi — proje `AGENTS.md` okuyan her ajan tarafından aynı şekilde açılır (ADR 0001).
- `scripts/rebuild-project.ps1` — projeyi kendi `recipe/` tarifinden sıfırdan üretir: içeriği sil → `init-project` → doküman `fill`'leri → türev `extend-skill` → index/verify/alignment. `-DryRun` plan, `-Force` yıkıcı onay. Aynı tariften iki üretim **birebir aynı** çıktı verdi (11 artefakt, SHA-256).
- `projects/demo-computer-use/recipe/` (manifest + project/prd/spec/tasks/sprint cevap setleri) — proje artık klonda yeniden üretilebilir; tarif projenin içinde yaşar.
- `scripts/handoff-check.mjs` — PowerShell olmayan kabuklar için asgari devir kapısı: placeholder, boş `@required` blok, `CONTEXT NEXT = handoff NEXT`. `verify.ps1`in yerini almaz; bash-only sandıkta “devredilebilir mi” sorusuna ölçülebilir cevap verir.
- Proje sözleşmesi ekip katmanını anıyor: `teams/<ekip>/TEAM.md` + `team.ps1` kütüğü; `alignment-test` 29. kontrolle “keşfedilebilir mi” sorusunu denetliyor. Prompt'ta “ekip kullan” demeden ajanın kendi bulması hedefleniyor.
- `scripts/checkpoint.ps1` — git yönetimi tek komut: `verify -Strict` + `index -Check` yeşilse `git add -A` + commit; kırmızıysa commit atmaz, `-DryRun` yalnız sahneyi gösterir. Gerçek bir ajan dilimi bitirdi ama commit atmadı: diskte 7 değişiklik sahipsiz kaldı.
- `scripts/production-converge.ps1` — üretim doğrulama hattı: tarifi kaynaktan okur, `projects/_uretim-kontrol` altında kopya doğurur, her turda **silip yeniden üretir**, `verify -Strict` + hizalama koşar ve turların sha'sını karşılaştırır. Gerçek projeye dokunmaz. Çıkış: 0 olgun, 1 FAIL, 2 kararsız. Demo tarifinde 2 tur = aynı sha (`83485E3DD7F9`), 6-7 sn/tur.
- `rebuild-project.ps1 -Target <yol>` — tarif başka, üretim yeri başka; `_` ile başlayan geçici klasör şartı ve hedefin önceden oluşturulması (slug çakışmasına karşı).
- `checkpoint.ps1` artık **handoff'u kendi yazıyor**: `Son iş` = commit özeti, `DONE` bloğuna tarihli satır, `NEXT` bloğu `CONTEXT`ten birebir kopya — drift imkânsız. Kapılara `handoff-check` eklendi. Commit sonrası `memory-sink.ps1` bellek notu düşer.
- `scripts/memory-sink.ps1` — tur notu: her zaman `.zwork/memory/notes.jsonl`; Zed `settings.json` içinde `mem0-mcp` tanımlıysa **MCP stdio** ile `add_memory` (anahtar bizim koda girmez), yoksa `MEM0_BASE_URL` + `MEM0_API_KEY` REST'ine yazar.
- `scripts/link-skills.ps1` — `skills/` → `.agents/skills` junction'ı: Zed/Cursor/Antigravity'nin yetenekleri görmesini sağlar (Zed `session-bootstrap` “not found” diyordu; kit `skills/` kullanıyor, platform `.agents/skills` arıyor). `init-project` artık kendisi kuruyor; `verify`/`index` etkilenmiyor, `sync-kit` junction'ı bozmuyor.
- **YAML frontmatter sıkılaştı:** `verify` R12/R13 artık çift tırnaklı `description` içinde **kaçışsız `"`** arıyor (Zed “invalid YAML” veriyordu, çünkü `.agents/skills` köprüsü tüm skilleri okuttu). `session-bootstrap`, `platform-adapter` ve `kit-gelistirme` açıklamaları tipografik tırnağa çevrildi; negatif testle doğrulandı (boz → FAIL → geri al → TAMAM).
- **Paralel ajan koruması:** kök `checkpoint`, o sırada çalışan ajanın commit edilmemiş kodunu kendi commit'ine alıyordu (`src/ax.rs` yanlış commit'e düştü, `3265bd3`). Artık `projects/*/src|tests|Cargo.*` değişikliği varsa **exit 3** ile durur; almak için `-IncludeProjectCode`. Negatif testle doğrulandı.
- **İkinci YAML sınıfı:** üç skill'de (`coding-work-plan`, `kit-yonetimi`, `rust-core`) `based_on: - (…)` satırı skalar yerde dizi demekti → Zed “sequence entries are not allowed here”. Tırnaklandı; `verify` artık `alan: - değer` desenini de reddediyor. PyYAML ile 231 frontmatter tarandı: **0 bozuk**.
- **Koruma düzeltmesi:** paralel-ajan guard'ı kopyalarda da tetikleniyordu (kopyada $root = projenin kendisi). Ölçüt artık yol değil künye: kind=kit değilse guard çalışmaz.
- **Proje kendi ekibini kurabiliyor:** new-team.ps1 proje kökünde çalışınca ekip projenin teams/ altına düşüyor; şablon satırı artık bu projede de çalışır diyor. Demo da computer-use-ekibi üretildi (uygulayici=computer-use-rust, testci=rust-testing, denetci=quality-review).
- tools/ax-smoke.ps1 (demo) — canlı kabul: gerçek pencerede ağaç > 1 düğüm; ekip kapısı 5 buna bağlı.
- team.ps1: kapı komutu stderr e yazdığında (cargo, git) ErrorActionPreference=Stop yüzünden patlıyordu; artık komut 2>&1 ile koşuyor ve çıkış kodu ölçülüyor.
- index.ps1: ekip üyeleri yalnız members/ klasöründen sayılıyordu; MEMBERS tablosundaki skill referansları boş görünüyordu. Artık ikisi birleşiyor ve tekrar raporu ekip üyesini skill kopyası sanmıyor.

### Changed
<!-- @id:UNRELEASED_CHANGED @required:false @static:true -->
- **0.33.1** Ajan disiplini: aynı cümle/komut iki kez birebir tekrarlanıyorsa durma kuralı (kit `AGENTS.md` §8) ve Kiro `.kiro/steering` işaretçisi (proje şablonu).
- **0.33.0** `rebuild-project.ps1` tarife `carry` desteği: `src/`, `tests/`, `tools/` gibi yollar kaynaktan birebir taşınır; tarif taşımıyorsa uyarı verir.
- `sync-kit -DryRun` artık CI kapısı: `0` güncel, `2` fark var, `1` kök verify kırmızı.
- `verify` kapsamı: `.zwork/` (araç çalışma klasörü) denetim dışı — sahte kırık link üretmiyordu.
- `.gitignore`: `.zwork/` eklendi; `.answers/` yerel kalıyor.
- `templates/spec.md`: PRD bağlantısının hedefi `{{ANS:PRD_PATH}}` oldu, `PRD_PATH` şemaya eklendi — `specs/NNN/` altında kırık link veriyordu.
- **R12 gevşetildi:** frontmatter artık yalnız `SKILL.md` / `TEAM.md` için zorunlu; `references/*.md` serbest markdown (ilerlemeli açılım).
- Üç projenin `AGENTS.md` okuma sırası yeni sözleşmeye çekildi: `demo-computer-use`, `ornek-siparis-servisi`, `veri-api` — hepsi `alignment-test -AuditOnly` ile `HİZALAMA: TAMAM`.
<!-- @end -->

### Fixed
<!-- @id:UNRELEASED_FIXED @required:false @static:true -->

- **`scripts/handoff-check.mjs` taze lite projede her zaman kırmızıydı:** lite profil `@id:NEXT` bloğu üretmediği halde betik bunları şart koşuyordu; PowerShell'siz ortamdaki tek ölçüm bu yüzden ilk çalıştırmada FAIL verip ajanı anchor uydurmaya itiyordu. Anchor yoksa lite yolu `**Sıradaki adım:**` (CONTEXT) ve `**Sonraki adım:**` (handoff) satırlarının dolu olmasını ölçer; anchor varsa full profilin birebir eşitlik kuralı aynen sürer (`tests/handoff-check.test.mjs`, 8 test).
- **Lite `CONTEXT.md` "Açık sorular" bölümü taşımıyordu:** `R3` ve `orchestration.md` §0 bilinmeyeni oraya yazdırıyor, ama bölüm yoktu; bölüm eklendi.

- **Lite `AGENTS.md` bozuk üretiliyordu:** `init-project.ps1` çift tırnaklı here-string içinde tek backtick kullandığından `teams/project-delivery/TEAM.md` yolu TAB ile bozuluyor (`<TAB>eams/...`), `agent-env-setup` içindeki `a` BEL karakterine, `0 FAIL` içindeki `0` NUL karakterine dönüşüyor, `$stackDisplay`/`$topDirsLine` doldurulmuyor ve tüm kod span'leri siliniyordu. Backtick'ler ikiye katlandı (`new-kit.ps1` CONTEXT şablonunda da aynı hata, aynı düzeltme).
- **`mcp/kit-server.mjs` PowerShell yokken sessiz boş dönüyordu:** `powershell` adı sabitti (Linux/macOS'ta yalnız `pwsh` vardır). İkili artık bulunuyor (`pwsh`/`powershell`), yoksa açık mesaj veriliyor ve `kit_verify` `scripts/handoff-check.mjs` asgari ölçümüne düşüyor.
- **`orchestration.md` §7 bozuk kod bloğu:** PowerShell örneği ``` yerine `` `@powershell ``/`` `@ `` ile açılıp kapanıyordu.
- **`templates/project-agents.md` okuma sırası tablosu:** iki satır aynı `5` numarasını taşıyordu.
- **Lite profil `scripts/handoff-check.mjs` kopyalamıyordu:** PowerShell yokken tek ölçüm yolu lite projelerde eksikti.
- **Kit kökü `AGENTS.md` 17.561 bayttı:** Devin yalnız ilk 16 KiB'ı enjekte eder; ayrıntılı komut rehberi `skills/kit-yonetimi/SKILL.md` §9'a taşındı (15.412 bayt).

- Checkpoint ve oturum kapsamı UTF-8 yol listesi kabul eder. Açılış devir kimliğiyle devamı gösterir ve oturum kayıtları tanınan kimlik bilgisi değerlerini gizler.

- Paralel oturum kayıtları atomik yazılır. Devirler kimlikle seçilir ve seçici commit diğer oturumların dosyalarını korur. Yeni ve hizalanan projeler araç keşfi ve betik yeniden kullanım talimatlarını alır.
- **0.33.2** `fill`/`ask` şema çözümü: aynı adlı bir klasör varken (`research/`) `-Schema research` klasörü okumaya çalışıp erişim hatası veriyordu; artık `-PathType Leaf` ile yalnız dosya kabul edilir.
- Cevap `""` geldiğinde zorunlu bloğun sessizce boş kalması (artık R19 FAIL).
- `index.ps1`: INDEX başlığı sabit `agent-env-setup` yerine kopyanın künyesinden (`agent.config.json.name`) gelir; bileşen tablosunda `INDEX.md` kendini “eksik” yazdığı için her yeni proje **ilk init'te bayat INDEX** ile doğuyordu — artık “var”.
- `projects/demo-computer-use/AGENTS.md`: kaynak referans mutlak makine yolundan (`C:\Users\...`) göreli depo yoluna çevrildi — hizalama testinin sızıntı kapısı yakaladı.
- `alignment-test.ps1`: `-AuditOnly` unutulursa gerçek projeyi silebiliyordu — silme yolu artık yalnız `_` ile başlayan geçici klasöre açık; diğer hedefler `GÜVENLİK` hatasıyla durur.
- **Kısıt kapsamı netleşti:** `project-agents` şablonu ve `demo-computer-use/AGENTS.md`, ürün yasağının (terminal otomasyonu) **ajanın** `verify.ps1`/`cargo` komutlarını bağlamadığını yazıyor. Gerçek bir ajan bu belirsizlik yüzünden açılış `verify`'ini “yasak” diye atlamıştı; `alignment-test` artık bunu 28. kontrol olarak denetliyor.
- `extend-skill.ps1`: türev skill'in türü `skills.local.rules`a yazılmıyordu → her yeniden üretimde R24 kırmızı yanıyordu; artık kendisi kaydediyor.
- `init-project.ps1`: boş/mevcut klasörde `PROJE.md` üretmiyordu → yeniden üretimde proje kökü işaretsiz kalıyordu; metin `_lib.ps1 → Write-ProjectNote` tek kaynağına alındı.
- Proje sözleşmesindeki “İlk komut” yalnız PowerShell varsayıyordu; kabuğu bash olan ajan `.\scripts\verify.ps1` hatası alıp ölçümü atlıyordu. Şablon ve üç proje artık bash eşdeğerini (`powershell.exe -File ./scripts/verify.ps1`) ve “powershell yoksa risk yaz” kuralını taşıyor.
- Kök `CONTEXT.md` kendi şablonuna uymuyordu: `@id` anchor'ları yoktu, bu yüzden `handoff-check` ve R19 onu ölçemiyordu. `NOW/DECISIONS/OPEN_QUESTIONS/NEXT` anchor'ları eklendi; `handoff NEXT` de `CONTEXT NEXT` ile birebir hizalandı.
- `sync-kit` kopyanın `.gitignore`'unu kökten ezdiği için ajanın eklediği `target/` satırı kayboldu; 1083 build dosyası commit'e girdi. Kök `.gitignore`'a `target/`, `**/target/`, `node_modules/`, `dist/` eklendi ve dosyalar izlemeden çıkarıldı (geçmişteki commit'te kalıyor; uzak depo yok).
- `checkpoint.ps1` kök repoda her şeyi sahneliyordu; ajan bunu gerekçe gösterip commit atmadı (haklıydı). `-Project` verildiğinde artık yalnız o alt ağacı sahneliyor (`git add -A -- .`), kapsam dışı projeler commit'e girmiyor.
<!-- @end -->

## [0.7.0] — 2026-11-16
<!-- @id:INITIAL @required:true @static:true -->
- **Eklendi:** `scripts/sync-kit.ps1` — kit kökünü `kits/*` ve `projects/*` kopyalarına taşır; kök verify kırmızıysa hiç başlamaz, her kopyada `verify` çalıştırır, kimlik kartındaki `kitVersion`'ı günceller (`-DryRun`, `-Only`, `-NoVerify`).
- **Eklendi:** `changelog` şeması — kök `CHANGELOG.md` artık `fill.ps1 -Schema changelog` ile hattan üretiliyor.
- **Değişti:** Kit-malı klasör listesi tek kaynağa alındı (`_lib.ps1` → `Get-KitOwnedDirs`); `init-project` ve `sync-kit` aynı listeyi okur.
- **Değişti:** `verify` R15 artık alt kopyada sürüm geriliğini WARN olarak raporluyor ("kopya geride → sync-kit çalıştır").
- **Düzeltildi:** Düzenleme sonrası BOM'suz kalan `.ps1` dosyaları BOM'lu UTF-8'e normalize edildi.
- **Öncesi:** 0.1.0–0.6.0 — sözleşme, şablon/şema hattı, `designer/`, skill → türev → ekip zinciri, kit üreten kit, ritüel skilleri (`CONTEXT.md`, `docs/adr/0001-0005`).
<!-- @end -->
