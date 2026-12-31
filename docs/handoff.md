<!-- template: handoff | şema: handoff (veya project) | üretim: scripts/fill.ps1 -Schema handoff -->
# Handoff — Keel

- **Date:** 2026-12-29
- **Last work:** docs(skills): external skill resources in skills/README.md (`ee8c19d`, pushed to origin/develop)
- **State:** `v0.59.0` released on `master` (tag `v0.59.0`); `develop` carries the thin-profile fix (Q-082); push to `origin` pending until local Gitea is back.
## 1. Done
<!-- @id:DONE @required:true -->
- 2026-12-28 — feat(harness): 3-root CLI harness (`thin`/`attached`/`--migrate`), Domain Pack engine (`pack`/`deliver`/`vcs:none`/`ops-generic`), `harness-architect` skill, `export`/`import`, interactive/parameterized `setup`, `chat hook --bg`, auto client attribution (`Ajan`), MCP `cwd` tools, parallel `queue claim/assign/release` (ADR 0053, T-20261227-01..03, Q-077..079). 20 local projects migrated to `thin` harness; 413/413 tests PASS.
- `ask`/`fill` Node'da: `scripts/lib/{ask,fill}.mjs`, `keel.mjs ask|fill`; `ask.ps1`/`fill.ps1` ince sarmalayıcı; 14 şemada PowerShell ile bayt bayt eşitlik ölçüldü; `tests/fill.test.mjs`.
- Projeden yükseltme: `util.mjs` `findKeel`/`isKeelRoot`/`keelVersionAt`/`versionNewer`; `keel.mjs` projede `upgrade`/`adopt` Keel'de çalıştırır (`viaKeel`); Keel'deki `upgrade` CLI kilitsiz projede `adopt`; `open` `Keel güncellemesi` satırı; yönetilen blokta yükseltme komutu; `project-bootstrap` Mod D, `session-bootstrap` adım 5–6; `tests/self-upgrade.test.mjs`.
- Dilim 5: `.gitkeep` dosyaları silindi, `/projects/` ve `/keels/` `.gitignore`'da; `sync-keel.ps1` lite dalı `keel.mjs upgrade|adopt --json` çağırıp özetler, `-DryRun` fark varsa 2; `upgrade.mjs` planı `index` alanı taşır ve uygularken `INDEX.md`'yi üretir; `index.mjs` kopya bölümü ve `projects/`, `keels/` satırları kalktı; CI kopya döngüleri kalktı; ADR 0001/0006 durum satırı 0016'ya bağlandı.
- Dilim 4: `scripts/lib/adopt.mjs` + `keel.mjs adopt`; `upgrade.mjs` verilen kilit ve AGENTS metniyle plan çıkarabiliyor (adopt dry-run); `manifest.mjs` `liteTransform`; fikstür `tests/fixtures/lite-0.34.0` ve `tests/adopt.test.mjs` (5 test); CI `fetch-depth: 0`.
- Dilim 3: `scripts/lib/upgrade.mjs` + `keel.mjs upgrade`; `migrations/0.35.0.mjs` (proje metinlerinde yol çevirisi, `align.mjs` `rewriteProjectText`); kilit ve künye yazımı; `tests/upgrade.test.mjs` (karar tablosu, dry-run, ret durumları, CLI). 0.34.0 Keel'le kurulmuş kilitli proje yükseltildi: 74 değişiklik, 2 manual, `verify` TAMAM, ikinci çalıştırma yalnız manual satırlarını gösterdi.
- Dilim 2b son kısım: yük şeması 2 (`lite.files` hedef → kaynak, `lite.retired`); lite kopya `.agents/bin/`; projeye giden `.md` metinlerinde Keel yolları çevrilir; `AGENTS.md` yönetilen blok (`payload/lite/agents-block.md.tpl`, `scripts/lib/block.mjs`); `migrateLayout` eski düzeni taşır; `keel.mjs memory-sink`; `index.ps1` ince sarmalayıcı, `tests/index-parity.ps1` kalktı; `sync-keel.ps1` lite kopyaları Node'a devreder. Eski düzende kurulan bir proje taşındı ve `verify` TAMAM verdi.
- Dilim 2b üçüncü kısım: `keel.mjs doc-check|docs-site|session-retro|project-workflow`; dört `.ps1` ince sarmalayıcı, çıktıları eski PowerShell sürümüyle karşılaştırıldı; `context close`, `checkpoint` ve `init --docs` PowerShell başlatmıyor (yalnız `memory-sink` kaldı); 10 yeni Node testi (toplam 52).
- Dilim 2b ikinci kısım: `keel.mjs session|checkpoint|context`; `session.ps1`, `checkpoint.ps1`, `sync-context.ps1` ince sarmalayıcı (argümanlar tek base64 JSON olarak geçer); proje kilidi Node'da geçici klasörde; `_lib.ps1`'den dört yardımcı kalktı; 16 yeni Node testi (toplam 42).
- Dilim 2b ilk kısım: `payload/payload.json` + `payload/lite/*.tpl`; `keel.mjs init --align` mevcut projeyi hizalar ve hizalama kaydını yazar; `init-project.ps1` lite her durumda Node'a devreder; `-Legacy` ve `tests/init-parity.ps1` kalktı, `tests/init.test.mjs` eklendi; full init ekibi `keel.mjs workflow-init` ile yazar.
- Dilim 2a: `7b868a5` (INDEX Node'da), `c4fd6c6` (lite init Node'da, ortak lite şablonları, bugün `payload/lite/*.tpl`), ardından CI düzeltmesi (INDEX `docs/team` satırı, Node 22), `init-project.ps1` varsayılanı lite + Node'a devir, `tests/init-parity.ps1` (boş, Rust, Python, `--git`).
- Linux `pwsh` 7.7 ile geçenler: verify -Strict, index -Check, flow, project-workflow, alignment, verify-parity, evals, self-test, Node testleri (2b sonrası: 26/26).
- Geçmiş `67e4fff` ile Keel 0.34.0'da temiz başladı; eski 39 commit ve demo projesi depo dışında bundle olarak arşivli.
- `scripts/workflow.ps1` PowerShell girişi eklendi. Windows PowerShell 5.1’de Init Lite/Full, hizalama ve tırnaklı Türkçe kanıt aktarımı geçti. `List` komutu dış kopyalarda doğrulandı.
- 12 dış proje doğrulandı (proje adları bilinçli olarak genelleştirildi): lite, full ve eski sürüm örnekleri dahil. Son `DryRun` fark bulmadı.
- Handoff pilotunda Keel ve relay adımları tamamlandı. Node testleri 4/4, Init Lite/Full, hizalama, yeniden üretim ve MCP sorgusu geçti.
- 2026-12-12 — feat: separate clones share sessions through a remote ref and session branches (ADR 0026)
- 2026-12-13 — fix: stop leaking team gate ledger into new projects; harden mem0 stdio spawn and tmp cleanup on Windows
- 2026-12-17 — chore: LF satır sonu, `.editorconfig` projelere seed; develop → master merge
- 2026-12-17 — feat: generated link graph for queue, sprint, ADR and spec (ADR 0029)
- 2026-12-17 — feat: encoding integrity gate with baseline for existing debt (ADR 0030)
- 2026-12-17 — feat: release build size standard per stack (ADR 0031)
- 2026-12-17 — feat: rename the Keel to Keel with legacy name compatibility (ADR 0032)
- 2026-12-17 — fix: full init skips the Keel's own sprint docs; plan Q-007..Q-011 (ADR 0033)
- 2026-12-17 — fix: give git calls a 64 MB buffer so large work trees do not break checkpoint
- 2026-12-17 — 13 proje 0.47.0'a yükseltildi (eski 0.34.0 projelerde commit'siz Keel kalıntısı önce ayrı commit'lendi), hepsi Gitea'da; Q-006 kapandı
- 2026-12-17 — chore: session close - all projects on Keel 0.47.0, next Q-007
- 2026-12-19 — Add shotocr tool: URL/image to OCR text via headless browser + Windows.Media.Ocr
- 2026-12-19 — shotocr: add --dom and --layout modes, isolate browser profile for reliable headless runs
- 2026-12-21 — feat: komut-ciktisi-ayristirma skill (base paket; Anthropic cmd-output-parser'ın Node portu); 12 proje upgrade edilip commit'lendi; v0.47.0 tag
- 2026-12-21 — Public yayın: repo `github.com/cihadkocasahan/keel` (public, MIT); history tek kimlikte, Conventional Commits + `(ADR|SPR|sprint)` referansı standardı; commit-msg hook'u talimat kapısını checkpoint dışına taşıdı (yalnız `sdlc.enforce` açık projelerde)
- 2026-12-21 — CI düzeltmesi: `.githooks/commit-msg` CRLF → LF (Linux shebang kırılması bootstrap commit'i blokluyordu) + hook'un sdlc koşulsuzluğu giderildi; verify develop+master yeşil
- 2026-12-22 — feat(Keel): committer guard — agents commit as user, not as themselves (ADR 0034)
- 2026-12-22 — 15 ürün reposu 0.47.0'a yükseltildi; Keel dosyaları `keel.lock.json` kümesiyle seçilip `chore(Keel): upgrade to 0.47.0` + `keel.lock.json sync` commit'leriyle Gitea'ya push'landı; bir projeye `keel:begin/end` bloğu, bir betiğe BOM eklendi
, 15 repodan `github` remote'u kaldırıldı; keel geçmişi (develop+master+3 tag) Conventional Commits İngilizce'ye normalize edilip force-push edildi — tüm SHA'lar değişti, eski clone'lar reset ister
- 2026-12-22 — `.githooks/commit-msg` ajan imzası/trailer'ı artık uyarı değil commit'i durdurur (ADR 0034 güncellendi); ürünler bir sonraki `upgrade` ile alır; develop → master merge + push
- 2026-12-22 — docs: session close — committer guard rollout, gitea push, github cleanup, history normalize
- 2026-12-22 — fix(hooks): commit-msg blocks agent signature trailers instead of warning (ADR 0034)
- 2026-12-22 — docs(handoff): record commit-msg block change and develop-master merge
- 2026-12-22 — feat(sessions): commit traceability trailers, stale-session open report, session resume/show (Q-007, ADR 0033)
- 2026-12-22 — feat(verify): i18n hardcoded-string WARN rule (Q-015, R38)
- 2026-12-22 — feat(open): deterministic work-mode decision (Q-010)
- 2026-12-22 — feat(Keel): dirty-write guard for upgrade and adopt, scoped verify gate for selective commits (Q-012, ADR 0035)
- 2026-12-22 — feat(Keel): runtime decision/approval ledger — karar command, onay-scoped critical gate, open list (Q-008)
- 2026-12-22 — docs(context): record Q-008 distribution to products
- 2026-12-22 — feat(session): code-name ids, close-means-push, R14 open-session reminder
- 2026-12-22 — docs(handoff): close session — queue Q-016, lifecycle distribution note
- 2026-12-22 — feat(session): inter-session mailbox — send/ask/inbox/reply over .agents/sessions/mail.jsonl, heartbeat/start/checkpoint surface, release --to handover (Q-009, ADR 0033 SPR-004 stage 1)
- 2026-12-23 — feat: enforce steps, choices, docs and session closing (ADR 0036-0040)
- 2026-12-23 — chore(release): 0.48.3
- 2026-12-23 — feat: gate work units, closed requests and releases (ADR 0041)
- 2026-12-23 — docs: record work-unit and release gates, prepare 0.49.0 (ADR 0041, SPR-005)
- 2026-12-23 — [milestone sprint-005] chore: close sprint 005
- 2026-12-23 — docs: record user approval for v0.49.0 (ADR 0041)
- 2026-12-23 — [milestone sprint-005] chore(release): 0.49.0
- 2026-12-23 — fix: refresh INDEX.md after writing the milestone note
- 2026-12-23 — docs: record the finished work plan and the next step
- 2026-12-23 — feat: measure the start-up load and shorten help (ADR 0048)
- 2026-12-23 — docs: record the finished work and the pending release decision
- 2026-12-23 — fix: keep masking out of ordinary words and approve identities by name
- 2026-12-23 — docs(plan): open sprint 006 for the 0.50.0 release
- 2026-12-23 — [milestone sprint-006] chore: close sprint 006
- 2026-12-23 — fix: do not skip a commit made in the second the gates opened
- 2026-12-23 — fix: write a project README on full installs and prepare 0.50.1
- 2026-12-23 — docs: update the chat summary for the 0.50.1 release
- 2026-12-23 — [milestone sprint-007] chore: close sprint 007
- 2026-12-24 — fix: install the keel command on Windows and block known key formats at commit
- 2026-12-24 — fix: close the secret scan and keel command gaps found in review
- 2026-12-24 — feat: cap the trivial exception and guard pushes and merges
- 2026-12-24 — fix: keep the hook executable bit in checkpoint commits on Windows
- 2026-12-24 — test: measure scan speed in CPU time and close the gate records
- 2026-12-24 — fix: close the push, merge and checkpoint gaps found in review
- 2026-12-24 — fix: close the second round of gate review findings
- 2026-12-24 — docs: close the gate review records
- 2026-12-24 — docs: prepare the 0.51.0 release plan
- 2026-12-24 — chore: set the Keel version to 0.51.0 and open sprint 008
- 2026-12-24 — docs: record the ecosystem scan for 0.51.0
- 2026-12-24 — [milestone sprint-008] chore: close sprint 008
- 2026-12-24 — docs: record the 0.51.0 release
- 2026-12-24 — docs: rebuild the README around topology and process flow
- 2026-12-24 — test: keep keel.mjs subprocesses from writing the real bag trace (Q-047)
- 2026-12-25 — [milestone sprint-009] chore: close sprint 009
- 2026-12-25 — fix(init): core.hooksPath karşılaştırması `git rev-parse --show-cdup` ile (Windows 8.3 kısa ad `RUNNER~1` CI hatası); develop→master merge, GitHub CI yeşil
- 2026-12-25 — chore: agent.config.json `sdlc.enforce` bloğu geri eklendi (kit→keel geçişinde düşmüştü); sprint-009 commit'leri T-20261224-17 kanıtına bağlandı; 0.52.0 ekosistem taraması kaydedildi; Q-057 (komut adları İngilizce) kuyruğa girdi
- 2026-12-25 — chore(release): prepare 0.53.0 and open sprint 010
- 2026-12-25 — [milestone sprint-010] chore: close sprint 010
- 2026-12-26 — chore(release): prepare 0.54.0
- 2026-12-26 — [milestone sprint-012] chore: close sprint 012
- 2026-12-26 — chore(release): close sprint 012 — v0.54.0
- 2026-12-26 — refactor: rename Turkish lib, test, and data files to English with 0.55.0 migration
- 2026-12-26 — feat(upgrade): skip archiving unmodified retired files and prune old upgrade archives (keep 3)
- 2026-12-26 — chore(release): prepare v0.55.0 and SPR-013
- 2026-12-26 — chore(release): close T-20261226-08 before v0.55.0 tag
- 2026-12-26 — chore(release): record 0.55.0 ecosystem scan
- 2026-12-26 — docs(sprint): fix SPR-013 gate line formatting
- 2026-12-26 — [milestone sprint-013] chore: close sprint 013
- 2026-12-26 — fix(sprint): include English archive and instructions paths in sprint close commit
- 2026-12-26 — fix(ci): fix close.mjs English state paths, skills.rules, lite payload, and CONTEXT size
- 2026-12-26 — chore(release): prepare v0.55.1 and SPR-014
- 2026-12-27 — chore(release): add test concurrency limit, full-suite linux rule, and prepare v0.56.0
- 2026-12-27 — [milestone sprint-014] chore: close sprint 014
- 2026-12-27 — feat(mcp,docs): add 3 read-only MCP tools, switch README to EN default + README.tr.md, and sync docs
- 2026-12-27 — test(step): expect README.tr.md in userDocGap after EN-default README switch
- 2026-12-27 — chore(release): prepare v0.57.0 and SPR-015
- 2026-12-27 — [milestone sprint-015] chore: close sprint 015
- 2026-12-27 — docs(chat): save v0.55.0-v0.57.0 session summary
- 2026-12-27 — docs(chat): save v0.55.0-v057.0 session summary
- 2026-12-28 — [milestone sprint-016] chore: close sprint 016
- 2026-12-28 — [milestone sprint-017] chore: close sprint 017
- 2026-12-28 — [milestone sprint-018] chore: close sprint 018
- 2026-12-28 — feat(hooks): windowless pythonw hook launcher (Q-090)
- 2026-12-28 — chore: Q-091 kapanis kayitlari ve oturum durumu
- 2026-12-28 — fix(step): check pack skills against engine root in thin/attached modes
- 2026-12-28 — docs: record thin-project fleet decision pass results
- 2026-12-28 — feat(hooks): honor chatHooks=false machine setting for chat hooks
- 2026-12-28 — feat(hooks): chatHooks opt-in — default off, fleet chat hooks stripped
- 2026-12-28 — [milestone sprint-019] chore: close sprint 019
- 2026-12-28 — [milestone sprint-020] chore: close sprint 020
- 2026-12-29 — [milestone sprint-021] chore: close sprint 021
- 2026-12-29 — [milestone sprint-022] chore: close sprint 022
- 2026-12-29 — docs(skills): "Dış kaynaklar" section in skills/README.md (agentskills.io spec + skill-creation guides, agent-plugins.org, community repos, local scout); skill-uretici sources pointer; commit ee8c19d on develop, pushed
- 2026-12-31 — docs(context): archive stale now-bullets to handoffs (Q-113, T-20261231-05)
- 2026-12-31 — [milestone sprint-023] chore: close sprint 023
- 2026-12-31 — fix(hooks): windowless wscript+keel-hidden.js launcher, no Python needed (Q-116)
<!-- @end -->
## 2. Work in progress
<!-- @id:WIP @required:true -->
- CHANGELOG has no separate headings for releases between 0.34.0 and 0.48.3; all sit under `[0.48.3]` with intermediate numbers inside the items.
- Pending user decisions in external projects: legacy `scripts/*.ps1` Keel copies (deletion candidates), some projects have an open Devin session, `branchStrategy` differences (working on master), stale absolute-path references and uncommitted trees mixed with other work (names generalized).
- Keel gaps in queue: Q-013 (stale sourceKeel path — to evaluate), `queue done Q-NNN` does not work on the active item.
- Q-016 added (to evaluate): dead/orphan space scan — codedna dead-code + knip/vulture.
<!-- @end -->
## 3. Next command
<!-- @id:NEXT @required:true -->
v0.59.1 çıktı (SPR-018, tag `v0.59.1`, master birleşti, global `keel-kit` 0.59.1). **Q-086–Q-091 tamam** — son ikisi: Q-090 penceresiz hook sarmalayıcısı (`scripts/keel-hidden.py` + pythonw hook komutları, `5ddb807`); Q-091 repo inceltme (`2688010`, `ead92d5`, `ba62a3a`, `c5c4b45`): kit.mjs silindi, kitVersion/kit alias/AGENT_KIT_DIR/KEEL_KIT_DIR/kitDir okumaları kaldırıldı, capability hook-format ve thin/attached `.agents` yazma regresyonları düzeltildi; ps1'ler ürün yüzeyi (11'i payload'da), migrations filo 0.30–0.51 yüzünden gerekli, archive/handoffs denetim kaydı — hepsi korunuyor. Global `keel-kit` hâlâ 0.59.1; Q-086+ değişiklikler `release:local` ya da v0.60.0 ile dağıtılır. v0.60.0 minor sürüm adayı — kullanıcı "şimdilik bekle" dedi; yeniden sorulmadıkça release açılmaz. `origin` (Gitea) push'landı. Eski düzen projeler `keel adopt` ister. Not: Devin Desktop hook anlarında cmd flaşı sürebilir — devin.exe'de `cmd /c start ""` kalıbı var; PostCompaction mem0-reminder hook'u flaş azaltmak için kullanıcı kararıyla kaldırıldı; kesin çözüm host güncellemesi. Açık backlog: thin proje karar-kaydı mekanik borcu fleet geçişiyle kapatıldı (Q-092/Q-093 dahil; her workspace 0–6 bulgu, kalanlar insan/oturum işi — working-guide'deki güncel tablo); bir projenin eski agent.config.json shim'i, bir eski-düzen projenin adopt'u. **Q-095 tamam:** `chatHooks` artık opt-in (varsayılan kapalı — `settings.json` yoksa/false ise sohbet hook'ları kurulmaz, mevcutlar sökülür); fleet genelinde 20 thin proje + keel reposunun 3 hook dosyası `attach`/`ensureChatHooks` ile temizlendi, `open --hook` oturum hook'u duruyor. K-041/K-042 ile kayıtlı. Bilinen sınır: opt-in açık makinelerde Devin `.devin` + `.claude` hook dosyalarını birlikte okuduğundan aynı event iki kez ateşlenebilir (dedupe host tarafı gerekir). **Q-097 tamam (`d2638e3`+`1dc5195`):** chat hook'u özet iskeleti açmaz, yalnız döküm yazar; iskelet `chat save`/`close`'da oluşur. Özet normal projelerde `docs/chats/` (git), thin/attached'de `.agentwork/chats/` (state); `sohbet.dokum` yalnız ham dökümü yönetir. Untracked `-ozet.md` taslak sayılır (legacy stub'lar kapı bloklamaz). Eski `kit.mjs` çağıran 4 repo yeni keel'e geçirildi (3 upgrade + 1 adopt; commit'ler push'suz, ilgili Gitea'da). K-043 ile kayıtlı. **Q-100 tamam:** 3 vendored ürün thin'de. **Q-101:** attach mod geçişi birinci sınıf — id+state korunur, ayak izi hedef kipe çevrilir; dirty ağaç `--allow-dirty` ister; yönetilen projede attach/detach öncesi `~/.keel/backups/` yedeği (`--no-backup`); migrate worktrees'i repo-içi bırakır. K-044. **Q-102 tamam:** 22 thin→attached (converter + yedek + tek commit + push); biri hariç — reposunda keel dışı silmeler var, kendi oturumu halleder; birinin push'u uzak depo izni istiyor. Kalan thin: yalnız o.
<!-- @end -->
## 4. Traps
<!-- @id:TRAPS @required:false -->
- In bulk renames the file fields (`sdlc.ders`, `yarim.sohbet`), shell `$$` and Turkish payloads stay unchanged; the mapping lives only in `scripts/lib/aliases.mjs`, audited by `tests/topoloji.test.mjs`.
- On Windows, if an external path is filtered with `-Only`, normalize it with `Resolve-Path`. Run records live in the local `.agentwork/workflow-runs/` directory.
- This app's (Claude desktop) `%APPDATA%`/HKCU writes are virtualized: `install` must run in the user's own terminal.
- Line endings: repo is `* -text`; the editor writes LF via `.editorconfig`. On Windows the global `core.autocrlf=true` setting may print a warning; the Keel repo uses local `false`.
<!-- @end -->

## 5. File anchors
<!-- @id:ANCHORS @required:false -->
- [Usage guide](project-workflow.md) and [live state](../CONTEXT.md).
<!-- @end -->
