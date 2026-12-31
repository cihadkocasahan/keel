# CONTEXT — keel

> Canlı durum dosyası. Her oturum açılışında okunur, her dilim kapanışında güncellenir.
> Son güncelleme: 2026-12-31 · Sürüm: 0.64.0

## Şu an neredeyiz
<!-- @id:NOW @required:true -->
- **Bağlı projede oturum kapanışı (2026-12-31, Q-130):** 0.64.0 gerçek bir attached projede iş yapılarak denendi; `keel close`'un takıldığı iki yer ve `open`'ın yanlış önerisi düzeltildi. Yalnız yerel `develop`'ta, yayımlanmadı.
- **v0.64.0 (2026-12-31, SPR-024):** Q-118..Q-129 işleri sürümde; bağımsız incelemenin bulduğu üç önemli `upgrade`/`attach` hatası sürümden önce düzeltildi. 16 bağlı proje 0.64.0'da ve denetimi değişmedi; 15'i kirli ağaç, açık oturum ya da bozuk git kaydı yüzünden bekliyor (Q-127).
- **Güncelleme hatırlatması ve kırık bağlantı onarımı (2026-12-31, Q-128):** `keel update` eski sürümle bağlı projeleri adıyla yazar; attached geçişi `CONTEXT.md` bağlantılarını düz metne çevirir, önceden kırılanları `keel upgrade --fix-links` onarır. Bağlı projede `INDEX.md` sürümü ve bellek notunun yeri düzeltildi. Çalışma ağacı temiz dört projede onarıldı; yedi projede ağaç temizlenince yapılacak (Q-127). Git hook PATH dışındaki kurulum klasörlerine de bakar (Q-129); bağlı projelere `keel upgrade --all` ile gider.
- **Bağlı projelerde `keel upgrade` (2026-12-31, Q-118):** komut thin/attached projede çalışır, `--all` hepsini tarar; 16 temiz proje 0.63.1'e yükseldi, 15'i kirli ağaç, açık oturum ya da bozuk git kaydı yüzünden bekliyor.
- **Kapı ve seçenek denetimi (2026-12-31, ADR 0054–0055, Q-120..Q-126):** tanınmayan seçenek yutulmaz, `<komut> --help` hiçbir şey değiştirmez, ajan kullanıcı adına onay yazamaz, devir 30 satırda kalır. Komutlar daha az Git süreci açar; Linux test koşusu 508 sn'den 364 sn'ye indi. 40 kapı durumu gerçek bir projede denendi.
- **Skill dış kaynak listesi (2026-12-29):** `skills/README.md`'ye "Dış kaynaklar" bölümü eklendi — agentskills.io spec + skill-creation rehberleri (quickstart, best-practices, optimizing-descriptions, evaluating-skills, using-scripts), agent-plugins.org spec, Anthropic resmî deposu, obra/superpowers ve addyosmani/agent-skills, yerel mağaza taraması; `skill-uretici` §7 Kaynaklar'a işaret eklendi. `ee8c19d`, develop → origin push'landı.
- **Harness / Kurulu CLI + Domain Pack + Backup/Setup + Paralel Kuyruk (2026-12-28, ADR 0053, T-20261227-01..03, Q-077..079):** `scripts/lib/harness.mjs`, `pack.mjs`, `backup.mjs` ve `setup.mjs` ile 3 kök (`engineRoot`/`stateRoot`/`projectRoot`) ve `vcs: git|none` ayrıldı; `thin`/`attached` kipleri, `--migrate` kayıpsız geçiş, `attach`/`detach`/`workspaces`/`hook`/`pack`/`deliver`/`export`/`import`/`setup`, `queue claim/assign/release`, `packs/ops-generic/`, `skills/harness-architect/`, `chat hook --bg`, opsiyonel `--chat-hooks`, otomatik `Ajan` tespiti, MCP `cwd` araçları ve `release:local` eklendi. Makinedeki 20 proje `thin` kipine geçirildi, global `keel` npm paketi kuruldu.
- **Proaktif yönlendirme skill'i (2026-12-26):** `skills/is-degerlendirmesi` eklendi — non-trivial işte işe başlamadan değerlendirme bloğu (kapsam/plan/risk/`[ÖNERİ]`/`[RİSK]`/`[KARAR]` etiketleri); advisory, onay kapısı değil. `keel-akis` tablo satırı, `AGENTS.md` §3 ve `skills.rules` (component) işlendi; `odak-sira` adım 2'ye `[ÖNERİ]` ile sıra/birleştirme önerisi eklendi. `checkpoint-commit` ve `arac-disiplini` zaten aynı kapıları taşıdığı için ek değişiklik gerekmedi. `verify` 0 FAIL.
- **İngilizce dosya ve veri yolu geçişi (2026-12-26, T-20261226-06, Q-074):** `scripts/lib/` altındaki 20 Türkçe modül, `tests/` altındaki 24 Türkçe test/yardımcı (`yalit.mjs` → `isolate.mjs`, `topoloji.test.mjs` → `topology.test.mjs`, `gonderim*.mjs` → `push-gate*.mjs` vb.) ve proje veri yolları (`.agents/instructions.md`, `.agents/lessons.md`, `.agents/archive/`, `.agents/ecosystem.json`, `.agents/skill-triggers.json`, `docs/chats/`, `.agentwork/chats/`) İngilizceye taşındı. Projeler için `migrations/0.55.0.mjs` eklendi; `AGENTS.md`, `payload/lite/agents-block.md.tpl`, `templates/project-agents.md` ve `skills/keel-yonetimi/SKILL.md` talimatlarına R4 İngilizce kuralı işlendi.
- Daha eski kayıtlar: `docs/handoffs/2026-12-31-context-arsivi.md` (ve öncesi `2026-12-23-context-arsivi.md`).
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


- [?] Türev skill, temel skill güncellenince nasıl tazelenir: bugün yalnız `extend-skill --force` ile elle; otomatik fark uyarısı gerekli mi?

<!-- @end -->

## Sıradaki adım
<!-- @id:NEXT @required:true -->
Atlanan 15 bağlı projeyi yükselt: `keel upgrade --all --dry-run`; çalışma ağacı kirli ya da açık oturumu olan proje bitince tek tek `keel upgrade <proje>`.
<!-- @end -->

## Araştırma notu — harici hook multiplexer (2026-12-28)

Kullanıcının diğer bir Rust projesindeki ADR-0005 (hook-multiplexer karar kaydı) ile ajan hook'ları için canonical event modeli + WASM plugin dispatch uygulanmış: `src/hooks.rs` (ajan stdin/stdout normalize — Claude/Antigravity/Devin-CLI) ve `hook_mux.rs` (priority sırası, blocking event'te fail-fast deny, Stop deferred-until-allow + session loop-guard). Keel için anlamı: `platform-adapter`'ın hook/steering envanteri bu canonical event adlarıyla (`SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `Stop`, `SessionEnd`, `PermissionRequest`) hizalanabilir; Keel Node olduğundan Rust crate doğrudan kullanılmaz — manifest/şema olarak taşınır. Referans repo'lar: `orakulzero/agy-doctor-mux`, `mujakayadan/litemcp`.
