# CONTEXT — keel

> Canlı durum dosyası. Her oturum açılışında okunur, her dilim kapanışında güncellenir.
> Son güncelleme: 2026-12-26 · Sürüm: 0.55.0

## Şu an neredeyiz
<!-- @id:NOW @required:true -->
- **Proaktif yönlendirme skill'i (2026-12-26):** `skills/is-degerlendirmesi` eklendi — non-trivial işte işe başlamadan değerlendirme bloğu (kapsam/plan/risk/`[ÖNERİ]`/`[RİSK]`/`[KARAR]` etiketleri); advisory, onay kapısı değil. `keel-akis` tablo satırı, `AGENTS.md` §3 ve `skills.rules` (component) işlendi; `odak-sira` adım 2'ye `[ÖNERİ]` ile sıra/birleştirme önerisi eklendi. `checkpoint-commit` ve `arac-disiplini` zaten aynı kapıları taşıdığı için ek değişiklik gerekmedi. `verify` 0 FAIL.
- **İngilizce dosya ve veri yolu geçişi (2026-12-26, T-20261226-06, Q-074):** `scripts/lib/` altındaki 20 Türkçe modül, `tests/` altındaki 24 Türkçe test/yardımcı (`yalit.mjs` → `isolate.mjs`, `topoloji.test.mjs` → `topology.test.mjs`, `gonderim*.mjs` → `push-gate*.mjs` vb.) ve proje veri yolları (`.agents/instructions.md`, `.agents/lessons.md`, `.agents/archive/`, `.agents/ecosystem.json`, `.agents/skill-triggers.json`, `docs/chats/`, `.agentwork/chats/`) İngilizceye taşındı. Projeler için `migrations/0.55.0.mjs` eklendi; `AGENTS.md`, `payload/lite/agents-block.md.tpl`, `templates/project-agents.md` ve `skills/keel-yonetimi/SKILL.md` talimatlarına R4 İngilizce kuralı işlendi.
- **0.53.0 (2026-12-25, sprint 010, kullanıcı onayıyla):** İngilizce komut adları, kapı ve hook düzeltmeleri; iki bağımsız incelemenin on bulgusu kapandı. Windows, Linux ve GitHub CI yeşil. Etiket yerelde ve yerel Gitea'da; GitHub'da yalnız develop var. Projeler henüz 0.53.0'a yükseltilmedi.
- **CI düzeltmesi + kapı onarımı (2026-12-25, T-20261225-01):** GitHub `verify / keel` işi `init.test.mjs:122`'de düşüyordu — `setupGitHooks` git `--show-toplevel` ile hedefi metin olarak karşılaştırıyor, Windows CI'da 8.3 kısa ad (`RUNNER~1`) yüzünden aynı depo farklı sanılıp `core.hooksPath`'e mutlak yol yazılıyordu. Karşılaştırma `git rev-parse --show-cdup`'a taşındı (yol yazımından bağımsız). `f7b59b7` develop'a, `794ab52` merge ile master'a; iki depoda da push, GitHub CI yeşil. `agent.config.json`'daki `sdlc.enforce` bloğu kit→keel geçişinde düşmüştü, eski damgalarıyla geri eklendi; sprint-009 commit bağları T-20261224-17 kanıtına işlendi; 0.52.0 ekosistem taraması (Skills over MCP GA, SDK 2.6.0) kaydedildi. Projelerde upgrade gerekmez — `init.mjs` payload'da yok.
- **Komut adları İngilizce + bakım (2026-12-25, T-20261225-02, T-20261225-03, Q-057):** komut, alt komut ve bayrakların kanonik adı İngilizce; Türkçe adlar `scripts/lib/aliases.mjs` üzerinden çalışır, global `keel` eski proje kopyasına eski adlarla konuşur. Toplu ad değiştirmenin bozduğu dosya alanları (`sdlc.ders`, `yarim.sohbet`), hook günlüğü ve iletiler onarıldı; `--` sonrası seçenek sayılmaz; `step check` süreç sayısı 62 → 22. `tests/topoloji.test.mjs` bu bağları ölçer. `checkpoint --dry-run` test ve boyut kapılarını da koşar; hook eski Keel kopyasını eski adlarla çağırır (T-20261225-04). Bağımsız inceleme (ayrı ajan, `v0.52.0..5c4dc6d`): kapılarda gevşeme yok, komut katmanındaki altı kusur düzeltildi (T-20261225-05). Henüz yayımlanmadı; projeler sonraki sürümle alır.
- **0.51.0 (2026-12-24, ADR 0052, sprint 008, kullanıcı onayıyla):** push, birleştirme ve Trivial kapıları; `keel` komutu Windows'ta; daha geniş sır taraması; klasörlü spec bağ haritasında. Projeler henüz 0.51.0'a yükseltilmedi; 19 projede `upgrade --dry-run` elle iş çıkarmadı.
- **Push, birleştirme ve Trivial kapıları (2026-12-24, ADR 0052, Q-045, Q-046, Q-049, Q-051, 0.51.0):** `pre-push` ortak dalın ezilmesini ve anahtar içeren commit'i durdurur; `git merge` sır için taranır; `Trivial` en çok 100 kod satırında geçer. İki tur bağımsız inceleme yapıldı. Açık: alt klasördeki projede hook bağlı değil (Q-050), testler `.agentwork/bag.json` dosyasına yazıyor (Q-047).
- **`keel` komutu ve sır taraması (2026-12-24, Q-043, ADR 0021 eki, 0.51.0):** `install` komutu Windows'a da kurar; `scripts/keel.mjs` bulunulan projenin keel kopyasını çalıştırır. pre-commit bilinen anahtar biçimlerini her projede durdurur. `install` kayıtlı commit kimliğini korur.
- **Klasörlü spec bağ haritasında (2026-12-24, Q-040, ADR 0029 eki, 0.51.0):** `specs/NNN-ad/spec.md` ve `tasks.md` artık `SPEC-NNN-ad` ve `PLAN-NNN-ad` olarak haritada; bu dosyalardaki kopuk bağ yalnız uyarı. Yeni kapı eklenmedi.
- **0.50.1 (2026-12-23, sprint 007, kullanıcı onayıyla):** full kurulum Keel'in kendi arşiv, ders, sprint ve ekosistem kaydını kopyalamaz (`payload.json` → `local`); denetimin başlangıç anı saniye sınırına yazılır (`beforeSince`, `startMoment`).
- **0.50.0 (2026-12-23, ADR 0042–0051, sprint 006, kullanıcı onayıyla):** sohbet dökümü hook ile yazılır; her komut skill'ine ve kapısına bağlı (`baglar.mjs`); açılış kimliği ve durumu söyler, `capability gap` eksikleri sayar; `keel.mjs lesson` hatanın dersini ister; `keel.mjs linux`, risk düzeyi ve test kaybı uyarısı; kayıtlı kimlikten farklı ad commit'i durdurur.
- **Plan ve sürüm kapıları (2026-12-23, ADR 0041, sprint 005):** kod commit'i açık bir işe ya da sprint'e, her commit açık talimata bağlanır; sürüm numarası `keel.mjs release` ile önerilir, kullanıcı onayı olmadan çıkmaz. Altı durum denendi, bağımsız inceleme yapıldı. 0.49.0 kullanıcı onayıyla yayımlandı.
- **Sürüm 0.48.3 (2026-12-23):** develop master'a birleşti ve `v0.48.3` etiketlendi; 0.34.0 sonrası birikmiş değişiklikler CHANGELOG'da bu başlık altında. 0.48.1–0.48.3 düzeltmeleri: yükseltmede kaybolan kapı ayarı, full projede paylaşım kapısı, `install --list` ve Node denetimi.
- **Oturum kapanışı, belge, paylaşım ve yetenek (2026-12-23, ADR 0038–0040):** `keel.mjs close` tek zincir; yeni özellik kullanıcı belgesi ister; `step secrets` proje adı ve kişisel bilgiyi durdurur; `keel.mjs capability` 20 alanın kararını tutar, yeni kanıtta yeniden açar.
- **Adım denetimi ve sohbet kaydı (2026-12-23, ADR 0036, 0037, 0.48.0):** `keel.mjs step` her adım ve seçimin zorlanıp zorlanmadığını gösterir; checkpoint, commit-msg, kapanış ve sürüm eksikte durur. `keel.mjs chat` ve `sohbet-kaydi` skill'i dökümü yerelde, özeti git'te tutar. 0.48.0 göçü kapısı yazılı olmayan projelerde kapıları açar.
- **Committer guard (2026-12-22, ADR 0034, R13):** ajanlar kullanıcı kimliğiyle commit atar. `keel.mjs committer` kimliği makine geneline (`keel/config.json` → `committer`) bir kez kaydeder. Kapılar: `checkpoint` commit öncesi `guardCommitter` (ajan/eksik kimliği makine kaydıyla depo config'ine yazar, yoksa durur), `.githooks/pre-commit` → `committer --check` (düz `git commit` dahil), `verify` R37 WARN (ajan kimliği), `open` `Committer:` satırı, `commit-msg` ajan imzasını commit'i durdurarak reddeder. `init`/`init-full` bootstrap commit'i `agent-Keel` yerine çözülen kullanıcı kimliğini kullanır; `KEEL_ALLOW_AGENT_COMMITTER=1` acil geçiş. Test: `tests/committer.test.mjs` (9 test).
- **Guard yayılımı + git hijyeni (2026-12-22):** 15 ürün reposu 0.47.0'a yükseltildi; Keel dosyaları `keel.lock.json` kümesiyle seçilip `chore(Keel): upgrade to 0.47.0` + `keel.lock.json sync` commit'leriyle Gitea'ya push'landı. Bir projeye `keel:begin/end` bloğu, bir betiğe BOM eklendi. Keel'in tüm geçmişi (develop+master+3 tag) Conventional Commits İngilizce'ye normalize edilip GitHub + Gitea'ya force-push edildi — SHA'lar değişti.
- **Skill ekleme/çıkarma dalgası (2026-12-21):** SkillHub Keel'ten tamamen temizlendi (repo-research/keel-yonetimi, şema, brief'ler, SOURCES; CHANGELOG/handoff'ta tarihî anma kaldı). `delphi-core` + `pascal-fpc` skill'leri ve `delphi`/`pascal` paketleri kaldırıldı (kişisel repo linkleri; `desktop-delphi` proje modu korunuyor). `base` paketine 6 skill eklendi: `komut-ciktisi-ayristirma` (dış cmd-output-parser'ın Node portu, `skills/komut-ciktisi-ayristirma/scripts/parse-cmd-output.mjs`) + popüler repolardan Türkçeye uyarlanan `sistematik-hata-ayiklama` (obra/superpowers), `test-gudumlu-gelistirme`, `kod-incelemesi`, `guvenlik-sikilastirma`, `api-tasarimi` (addyosmani/agent-skills; MIT, NOTICE+LICENSE klasörde).
- **shotocr aracı (2026-12-19):** `scripts/shotocr.mjs` (+ `.ps1` sarmalayıcı) — görsel okuyamayan modellerin içerik okuma yolu. Üç mod: varsayılan URL/görsel → PNG → `Windows.Media.Ocr` metin; `--dom` URL/.html → görünür yapı ağacı (bağımlılıksız mini HTML ayrıştırıcı, headless `--dump-dom` dahil); `--layout` OCR satırlarını x/y koordinatıyla basar (düz resimde layout tahmini). `payload.json` lite.files'a eklendi: lite projelerde betik `bin/` altında doğar, full projede `scripts/` kopyasıyla gelir. Doğrulandı: bir panel mockup'ı üç modda da okundu (TR metin + DOM ağacı + koordinatlar). `--browser`/`SHOTOCR_BROWSER` ile tarayıcı ezilir.
- **Keel adı ve proje yükseltmesi (2026-12-17, ADR 0029–0033, 0.44–0.47):** bağ haritası, kodlama kapısı, `release-boyut`; Keel'in adı Keel (`KEEL_HOME`, `keel/config.json`, `keel` komutu; eski adlar geçişte okunur). Keel `keel` adıyla kuruldu; 13 proje 0.47.0'a yükseltildi, verify 0 FAIL. Q-007..Q-011 ADR 0033 + SPR-001..004 olarak planlı.
- **Bağ haritası (2026-12-17, ADR 0029, 0.44.0):** kuyruk `Q-NNN` + `refs`, dokümanlarda `@id:REFS`; `keel.mjs graph` → `.agents/graph.json` (JSON kayıt, `--format toon` ajan görünümü). verify R35 yalnız açık kopuk bağda FAIL; hiza tavsiyeleri `graph check`/`open`'da. Lite projelere `upgrade` + `0.44.0` göçü ile gider.
- **Satır sonu LF ve `.editorconfig` (2026-12-17):** Keel'deki CRLF/karışık 56 dosya LF'ye çevrildi (`tests/fixtures` hariç); kilit hash'i LF'ye indirgendiği için projeler etkilenmez. `.editorconfig` (LF, son satır sonu; `charset` yok, `.ps1` BOM'u korunur) lite `seed` ve full `PROJECT_OWNED` ile projelere gider, varsa ezilmez. Keel deposunda `core.autocrlf=false` (yerel). `self-upgrade.test.mjs:65` Keel eski `agent-env-setup` yolunda koşunca düşer (test o yolu "başka makine" sayıyor) — ortam kaynaklı, eski.
- Daha eski kayıtlar: `docs/handoffs/2026-12-23-context-arsivi.md`.
<!-- @end -->

## Son kararlar (ADR)
<!-- @id:DECISIONS @required:false -->

- ADR 0034: commit kimliği makine geneline bir kez kaydedilir (`keel.mjs committer`); checkpoint + pre-commit kapısı ajan/eksik kimliği kullanıcı kimliğiyle düzeltir ya da durdurur; bootstrap commit'i de kullanıcı kimliğini kullanır, `agent-Keel` yalnız son çare.
- ADR 0032: Keel'in adı Keel; eski adlar (AGENT_KIT_DIR, agent-env-setup/config.json, ~/.agent-env-setup) geçişte okunur ve yazılır, mem0 user_id eski adla kalır.
- README standardı: `readme` (İngilizce kanonik `README.md`) ve `readme-tr` (opsiyonel `README.tr.md`) şema/şablon çiftleri `new-template` ile üretildi; 4 zorunlu + 7 opsiyonel başlık; ajan opsiyonel bölüm ve ek dili kendisi seçer, kullanıcıya yalnız Keel'le/dil belirsizse sorar. Lite projelere `.agents/templates|schemas/` altında gider (payload lite.files), bootstrap `README.md.tpl` aynı başlıklara hizalandı, lite audit'e R39/R40 WARN eklendi. (T-20261224-12)
- README yeniden yazıldı (TR `README.md` + EN `README.en.md`, `assets/logo.svg`, MIT `LICENSE`); AGENTS.md §4 haritasına assets/ + README.en.md işlendi. Commit konusu standardı Conventional Commits + ADR/sprint/talimat referansları (checkpoint-commit + checkpoint.mjs UYARI); git geçmişi tek kimliğe normalize edildi.
- ADR 0031: release/boyut standardı tek skill'de; bedelli ayarlar bedeliyle sunulur, varsayılan değil; conform tavsiyesi, verify değil.
- ADR 0030: kodlama bütünlüğü talimatla değil kapıyla korunur (R36); var olan bozulma temel çizgide, yalnız yenisi durur.
- ADR 0029: bağ haritası üretilir, elle yazılmaz; kaynak Markdown, kayıt JSON, TOON yalnız çıktı; verify yalnız açık bağı kırar.
- ADR 0023: odak kilidi `.agents/queue.md` sırasında (yoksa ilk `queue add` yazar), komut `keel.mjs queue`; araç sırası MCP → Keel → kayıtlı araç → stack → Node, tekrar eden betik `keel.mjs toolbox new` ile `tools/` altında kalıcı araç.

- Açılış özeti iki proje yetenek dizinini tarar ve aynı klasör adında sürüm kontrolündeki kaynak dizini önce okur. Ortak orkestrasyon sözleşmesi alt ajan kapsamını, bekleyen işin sorumlusunu ve bağımsız inceleme kanıtını belirtir.

- Pilot projenin dört bulgusu işlendi (UTF-8 girişi, ayrı Keel commit örneği, görünür kimlikle devir, gizli devir metni); Keel hizalaması değişen dosyaları kayda alır, sonraki ajan Git durumuyla karşılaştırıp doğrulanan farkı commit eder.

- İşe özel devir oturum kimliğiyle okunur. Oturum yazımları çalışma ağacı başına kilitlenir ve seçici commit yalnız bildirilen dosyaları alır. Lite ve Full projeler araç keşfi ve betik yeniden kullanımı kurallarını açılışta uygular.

| No | Karar | Tarih |
|---|---|---|
| [0001](docs/adr/0001-kit-ve-projects-birlikte.md) | Keel kökü + `projects/` birlikte; araç bağımsız tek `AGENTS.md` | 2026-11-15 |
| [0002](docs/adr/0002-fabrika-skill-team-proje.md) | Fabrika: skill/ekip/proje aynı şablon+şema hattını kullanır | 2026-11-15 |
| [0003](docs/adr/0003-designer-katmani.md) | Şablonları üreten `designer/` katmanı; parite R14 ile garantili | 2026-11-15 |
| [0004](docs/adr/0004-kalici-init-ve-kit-uretimi.md) | `agent.config.json` künyesi + `new-keel` ile Keel üreten Keel | 2026-11-15 |
| [0005](docs/adr/0005-skill-kompozisyonu.md) | Paket (`new-skills`) → türetme (`extend-skill`) → ekip (`-Members`) zinciri | 2026-11-15 |
| [0006](docs/adr/0006-sync-kit.md) | Keel tazelemesi tek komut: `sync-keel.ps1` (kök kapısı + kopya başına verify) | 2026-11-16 |
| [0007](docs/adr/0007-denetim-sikilastirma.md) | R19 boş zorunlu blok, `sync-keel -DryRun` fark varsa exit 2 | 2026-11-16 |
| [0008](docs/adr/0008-coklu-spec.md) | Çoklu spec: `specs/NNN-<slug>/spec.md`, PRD yolu `{{ANS:PRD_PATH}}` ile şemadan | 2026-11-16 |
| [0009](docs/adr/0009-skill-hiyerarsisi.md) | Dört eksen: kapsam, kompozisyon, türetme, delegasyon | 2026-11-16 |
| [0010](docs/adr/0010-ekip-tasarimi.md) | Keel geliştirme ekibi: artefakt bazlı üyelik, paralel oku/seri yaz, altı alanlı devir, R23 | 2026-11-16 |
| [0011](docs/adr/0011-skill-turu.md) | Skill türü: `component` / `capability`, R24 ile zorunlu | 2026-11-16 |
| [0012](docs/adr/0012-delegasyon-agaci.md) | Skill ajan sahiplenmez; sınırı `TEAM.md` çizer, ağacı çalışma zamanı kurar (derinlik 2) | 2026-11-16 |
| [0013](docs/adr/0013-mcp-adaptoru.md) | MCP: scriptler tek kaynak, MCP gözlem yüzeyi | 2026-11-16 |
| [0014](docs/adr/0014-mcp-yazma.md) | MCP yazma: `confirm` + doğrulama + kütük; `keel_init_project` yalnız `projects/` altına | 2026-11-16 |
| [0015](docs/adr/0015-tek-bagimlilik-node.md) | Tek çalışma bağımlılığı Node: `keel.mjs`; her taşıma eşdeğerlik testiyle | 2026-12-12 |
| [0016](docs/adr/0016-kit-yuku-ve-yukseltme.md) | Keel yükü `payload/`, projede `.agents/` ad alanı, `keel.lock.json` + `upgrade`/`adopt`; 0001 ve 0006'nın kopyalama kısmının yerini alır | 2026-12-12 |

<!-- @end -->

## Açık sorular
<!-- @id:OPEN_QUESTIONS @required:false -->


- [?] Türev skill, temel skill güncellenince nasıl tazelenir: `extend-skill -Force` mi, otomatik diff mi?
- [?] `project` şeması 20 soru soruyor; "hızlı init" (8 soru) profili gerekli mi?

- [?] Taşıma yüzeyi: GitLab.com (hosted Windows runner) mı, kendi Gitea/Forgejo mu?
- [?] Platform skill keşfi için `.agents/skills` junction kurulsun mu?
- [?] Hook/steering adaptörleri ilk hangi platform için üretilecek?
- [?] Akış testi v2 yayımlandı (proje + şablon + skill + ekip); kapsam dışı kalan: çoklu şablon paketi, `new-keel`, `extend-skill`.
- [?] `alignment-test` yalnız kökte mi koşsun, her kopyada da (kendi `-AuditOnly` moduyla) mı? Şimdilik kök + CI; kopya başına maliyet ~3 sn.
- [?] `project` şemasındaki `START` cevabı ürün komutuyla mı (`cargo build`) değişmeli, yoksa `verify` kalıcı mı?
- [?] `keel-agents` şablonu aynı “İlk komut” sözleşmesini taşımalı mı? `alignment-test` şimdilik yalnız `kind=project` ölçüyor, Keel kopyasını atlıyor.
- [?] PowerShell bulunmayan (bash-only) ortamlar için Node tabanlı bir doğrulama (`verify.mjs`) gerekli mi? Şimdilik sözleşme “risk yaz” diyor.

<!-- @end -->

## Sıradaki adım
<!-- @id:NEXT @required:true -->
İngilizce dosya/test/veri yolu geçişi ve `migrations/0.55.0.mjs` tamamlandı (T-20261226-06, Q-074). Sıradaki adım: kullanıcı onayıyla `v0.55.0` sürümünü (`keel.mjs release`) çıkarıp fleet projelerine `upgrade` ile taşımak.
<!-- @end -->
