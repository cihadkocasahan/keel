# CONTEXT — keel

> Canlı durum dosyası. Her oturum açılışında okunur, her dilim kapanışında güncellenir.
> Son güncelleme: 2026-12-29 · Sürüm: 0.62.0

## Şu an neredeyiz
<!-- @id:NOW @required:true -->
- **Skill dış kaynak listesi (2026-12-29):** `skills/README.md`'ye "Dış kaynaklar" bölümü eklendi — agentskills.io spec + skill-creation rehberleri (quickstart, best-practices, optimizing-descriptions, evaluating-skills, using-scripts), agent-plugins.org spec, Anthropic resmî deposu, obra/superpowers ve addyosmani/agent-skills, yerel mağaza taraması; `skill-uretici` §7 Kaynaklar'a işaret eklendi. `ee8c19d`, develop → origin push'landı.
- **Harness / Kurulu CLI + Domain Pack + Backup/Setup + Paralel Kuyruk (2026-12-28, ADR 0053, T-20261227-01..03, Q-077..079):** `scripts/lib/harness.mjs`, `pack.mjs`, `backup.mjs` ve `setup.mjs` ile 3 kök (`engineRoot`/`stateRoot`/`projectRoot`) ve `vcs: git|none` ayrıldı; `thin`/`attached` kipleri, `--migrate` kayıpsız geçiş, `attach`/`detach`/`workspaces`/`hook`/`pack`/`deliver`/`export`/`import`/`setup`, `queue claim/assign/release`, `packs/ops-generic/`, `skills/harness-architect/`, `chat hook --bg`, opsiyonel `--chat-hooks`, otomatik `Ajan` tespiti, MCP `cwd` araçları ve `release:local` eklendi. Makinedeki 20 proje `thin` kipine geçirildi, global `keel` npm paketi kuruldu.
- **Proaktif yönlendirme skill'i (2026-12-26):** `skills/is-degerlendirmesi` eklendi — non-trivial işte işe başlamadan değerlendirme bloğu (kapsam/plan/risk/`[ÖNERİ]`/`[RİSK]`/`[KARAR]` etiketleri); advisory, onay kapısı değil. `keel-akis` tablo satırı, `AGENTS.md` §3 ve `skills.rules` (component) işlendi; `odak-sira` adım 2'ye `[ÖNERİ]` ile sıra/birleştirme önerisi eklendi. `checkpoint-commit` ve `arac-disiplini` zaten aynı kapıları taşıdığı için ek değişiklik gerekmedi. `verify` 0 FAIL.
- **İngilizce dosya ve veri yolu geçişi (2026-12-26, T-20261226-06, Q-074):** `scripts/lib/` altındaki 20 Türkçe modül, `tests/` altındaki 24 Türkçe test/yardımcı (`yalit.mjs` → `isolate.mjs`, `topoloji.test.mjs` → `topology.test.mjs`, `gonderim*.mjs` → `push-gate*.mjs` vb.) ve proje veri yolları (`.agents/instructions.md`, `.agents/lessons.md`, `.agents/archive/`, `.agents/ecosystem.json`, `.agents/skill-triggers.json`, `docs/chats/`, `.agentwork/chats/`) İngilizceye taşındı. Projeler için `migrations/0.55.0.mjs` eklendi; `AGENTS.md`, `payload/lite/agents-block.md.tpl`, `templates/project-agents.md` ve `skills/keel-yonetimi/SKILL.md` talimatlarına R4 İngilizce kuralı işlendi.
- **0.53.0 (2026-12-25, sprint 010, kullanıcı onayıyla):** İngilizce komut adları, kapı ve hook düzeltmeleri; iki bağımsız incelemenin on bulgusu kapandı. Windows, Linux ve GitHub CI yeşil. Etiket yerelde ve yerel Gitea'da; GitHub'da yalnız develop var. Projeler henüz 0.53.0'a yükseltilmedi.
- **CI düzeltmesi + kapı onarımı (2026-12-25, T-20261225-01):** GitHub `verify / keel` işi `init.test.mjs:122`'de düşüyordu — `setupGitHooks` git `--show-toplevel` ile hedefi metin olarak karşılaştırıyor, Windows CI'da 8.3 kısa ad (`RUNNER~1`) yüzünden aynı depo farklı sanılıp `core.hooksPath`'e mutlak yol yazılıyordu. Karşılaştırma `git rev-parse --show-cdup`'a taşındı (yol yazımından bağımsız). `f7b59b7` develop'a, `794ab52` merge ile master'a; iki depoda da push, GitHub CI yeşil. `agent.config.json`'daki `sdlc.enforce` bloğu kit→keel geçişinde düşmüştü, eski damgalarıyla geri eklendi; sprint-009 commit bağları T-20261224-17 kanıtına işlendi; 0.52.0 ekosistem taraması (Skills over MCP GA, SDK 2.6.0) kaydedildi. Projelerde upgrade gerekmez — `init.mjs` payload'da yok.
- **Komut adları İngilizce + bakım (2026-12-25, T-20261225-02, T-20261225-03, Q-057):** komut, alt komut ve bayrakların kanonik adı İngilizce; Türkçe adlar `scripts/lib/aliases.mjs` üzerinden çalışır, global `keel` eski proje kopyasına eski adlarla konuşur. Toplu ad değiştirmenin bozduğu dosya alanları (`sdlc.ders`, `yarim.sohbet`), hook günlüğü ve iletiler onarıldı; `--` sonrası seçenek sayılmaz; `step check` süreç sayısı 62 → 22. `tests/topoloji.test.mjs` bu bağları ölçer. `checkpoint --dry-run` test ve boyut kapılarını da koşar; hook eski Keel kopyasını eski adlarla çağırır (T-20261225-04). Bağımsız inceleme (ayrı ajan, `v0.52.0..5c4dc6d`): kapılarda gevşeme yok, komut katmanındaki altı kusur düzeltildi (T-20261225-05). Henüz yayımlanmadı; projeler sonraki sürümle alır.
- **0.51.0 (2026-12-24, ADR 0052, sprint 008):** push, birleştirme ve Trivial kapıları; `keel` komutu Windows'ta; geniş sır taraması; klasörlü spec bağ haritasında.
- **0.44–0.50 (2026-12-17..23):** `keel` markası, bağ haritası (ADR 0029), kodlama kapısı (R36), committer guard (ADR 0034), sohbet kaydı (ADR 0036/0042), adım/kapanış/sürüm kapıları (ADR 0037–0051), `shotocr` aracı, LF `.editorconfig`.
- Daha eski kayıtlar: `docs/handoffs/2026-12-23-context-arsivi.md`.
<!-- @end -->

## Son kararlar (ADR)
<!-- @id:DECISIONS @required:false -->

- Q-092: `step check` paket kapısı thin/attached kipte skill varlığını motorun (keel) `skills/` dizininde arar; projeye skill yazılmadığı için kapı artık yanlış eksik üretmez, eksik motor güncellemesi ister.
- Q-095: `chatHooks` makine ayarı artık okunuyor ve **opt-in** — `settings.json`/alan yoksa ya da `false` ise sohbet hook'ları (`sohbet|chat hook`) kurulmaz, mevcutlar sökülür; açmak için `keel setup --chat-hooks`. Devin host'unun `cmd /c` sarmalayıcısı hook flaşının asıl kaynağı; host güncellemesi olmadan tamamen kesilemez.
- Q-096: 0.34.0 dönemi doküman bozulması tamamen eski kit `init-project.ps1` here-string bug'ıydı; keel'in `{{VAR}}`/`{{ANS:}}` fill yolları saf string-replace, aynı bozulmayı üretemez. R32 `generated-integrity`'ye `\$\(@\{` desen eklendi (profil nesnesi dökümü kontrol karakteri olmadan da yakalanır); adopt.test 8/8.
- Q-097: `chat` hook'u artık özet iskeleti açmaz — yalnız döküm yazar; `(doldurulacak)` iskelet yalnız `chat save`/`close` sırasında oluşur, sahibi aynı akışta doldurur. Özet konumu profile göre: normal projeler `docs/chats/` (git), thin/attached state'e (`.agentwork/chats`). `sohbet.dokum` bayrağı yalnız ham dökümü yönetir. Özet dosyası hiç oluşmamış sohbet `pendingMessages`'ta "(özet yok)" sayılır. Git'te izlenmeyen `-ozet.md` taslak sayılır (eski stub'lar kapı bloklamaz).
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
v0.59.1 çıktı (SPR-018, tag `v0.59.1`, master birleşti, global `keel-kit` 0.59.1). **Q-086–Q-091 tamam** — son ikisi: Q-090 penceresiz hook sarmalayıcısı (`scripts/keel-hidden.py` + pythonw hook komutları, `5ddb807`); Q-091 repo inceltme (`2688010`, `ead92d5`, `ba62a3a`, `c5c4b45`): kit.mjs silindi, kitVersion/kit alias/AGENT_KIT_DIR/KEEL_KIT_DIR/kitDir okumaları kaldırıldı, capability hook-format ve thin/attached `.agents` yazma regresyonları düzeltildi; ps1'ler ürün yüzeyi (11'i payload'da), migrations filo 0.30–0.51 yüzünden gerekli, archive/handoffs denetim kaydı — hepsi korunuyor. Global `keel-kit` hâlâ 0.59.1; Q-086+ değişiklikler `release:local` ya da v0.60.0 ile dağıtılır. v0.60.0 minor sürüm adayı — kullanıcı "şimdilik bekle" dedi; yeniden sorulmadıkça release açılmaz. `origin` (Gitea) push'landı. Eski düzen projeler `keel adopt` ister. Not: Devin Desktop hook anlarında cmd flaşı sürebilir — devin.exe'de `cmd /c start ""` kalıbı var; PostCompaction mem0-reminder hook'u flaş azaltmak için kullanıcı kararıyla kaldırıldı; kesin çözüm host güncellemesi. Açık backlog: thin proje karar-kaydı mekanik borcu fleet geçişiyle kapatıldı (Q-092/Q-093 dahil; her workspace 0–6 bulgu, kalanlar insan/oturum işi — working-guide'deki güncel tablo); bir projenin eski agent.config.json shim'i, bir eski-düzen projenin adopt'u. **Q-095 tamam:** `chatHooks` artık opt-in (varsayılan kapalı — `settings.json` yoksa/false ise sohbet hook'ları kurulmaz, mevcutlar sökülür); fleet genelinde 20 thin proje + keel reposunun 3 hook dosyası `attach`/`ensureChatHooks` ile temizlendi, `open --hook` oturum hook'u duruyor. K-041/K-042 ile kayıtlı. Bilinen sınır: opt-in açık makinelerde Devin `.devin` + `.claude` hook dosyalarını birlikte okuduğundan aynı event iki kez ateşlenebilir (dedupe host tarafı gerekir). **Q-097 tamam (`d2638e3`+`1dc5195`):** chat hook'u özet iskeleti açmaz, yalnız döküm yazar; iskelet `chat save`/`close`'da oluşur. Özet normal projelerde `docs/chats/` (git), thin/attached'de `.agentwork/chats/` (state); `sohbet.dokum` yalnız ham dökümü yönetir. Untracked `-ozet.md` taslak sayılır (legacy stub'lar kapı bloklamaz). Eski `kit.mjs` çağıran 4 repo yeni keel'e geçirildi (3 upgrade + 1 adopt; commit'ler push'suz, ilgili Gitea'da). K-043 ile kayıtlı. **Q-100 tamam:** 3 vendored ürün thin'de. **Q-101:** attach mod geçişi birinci sınıf — id+state korunur, ayak izi hedef kipe çevrilir; dirty ağaç `--allow-dirty` ister; yönetilen projede attach/detach öncesi `~/.keel/backups/` yedeği (`--no-backup`); migrate worktrees'i repo-içi bırakır. K-044. **Q-102 tamam:** 22 thin→attached (converter + yedek + tek commit + push); biri hariç — reposunda keel dışı silmeler var, kendi oturumu halleder; birinin push'u uzak depo izni istiyor. Kalan thin: yalnız o.
<!-- @end -->

## Araştırma notu — harici hook multiplexer (2026-12-28)

Kullanıcının diğer bir Rust projesindeki ADR-0005 (hook-multiplexer karar kaydı) ile ajan hook'ları için canonical event modeli + WASM plugin dispatch uygulanmış: `src/hooks.rs` (ajan stdin/stdout normalize — Claude/Antigravity/Devin-CLI) ve `hook_mux.rs` (priority sırası, blocking event'te fail-fast deny, Stop deferred-until-allow + session loop-guard). Keel için anlamı: `platform-adapter`'ın hook/steering envanteri bu canonical event adlarıyla (`SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `Stop`, `SessionEnd`, `PermissionRequest`) hizalanabilir; Keel Node olduğundan Rust crate doğrudan kullanılmaz — manifest/şema olarak taşınır. Referans repo'lar: `orakulzero/agy-doctor-mux`, `mujakayadan/litemcp`.
