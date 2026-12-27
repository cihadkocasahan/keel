<!-- template: sprint | schema: sprint | üretim: scripts/keel.mjs new-template -->
# Sprint — SPR-016 · v0.58.0 sürümü: Kurulu CLI / Harness çalışma zamanı (thin, attached, --migrate), Domain Pack motoru (ops-generic, vcs:none, deliver), export/import, setup, chat hook --bg, otomatik Ajan tespiti ve paralel queue orkestrasyonu.

- **Sprint numarası (ör. S1):** SPR-016
- **Sprint hedefi (tek cümle, ölçülebilir):** ADR 0053 ve bağlantılı tüm harness/pack/backup/setup/parallel-queue özellikleri `v0.58.0` olarak `master` dalına birleştirilip etiketlenir; 413/413 test ve `verify --strict` yeşil.
- **Tarih:** 2026-12-28
- **Sorumlu:** ajan (Antigravity) + kullanıcı

## 1. Kapsam
<!-- @id:SCOPE @required:true -->
- `5822055` / `c03473b` / `T-20261227-01` / `Q-077`: Kurulu CLI / Harness (`thin`, `attached`, `--migrate`, `attach`/`detach`/`workspaces`/`hook`), Domain Pack motoru (`pack`/`deliver`/`vcs:none`/`ops-generic`), `skills/harness-architect/SKILL.md`, MCP `cwd` + `keel_workspaces`/`keel_workspace_info`, `docs/adr/0053-harness-runtime.md`, `docs/harness-runtime.md`
- `e36cbe5`, `0ef58dc`, `da18966`, `66acbaa`, `8140342`: `release:local`, temiz npm tarball filtresi, `sameContent(Buffer)` + `profile=full` geçişi, README kurulum modları, `work-unit`/`sprint`/`archive` `stateRoot` hook düzeltmesi
- `3d2b9c6` / `T-20261227-02` / `Q-078`: `keel export`/`import` ve etkileşimli/parametreli `keel setup`
- `50b7e92`, `2105afc`: `keel chat hook --bg`, opsiyonel `--chat-hooks`/`--no-chat-hooks`, otomatik `Ajan` tespiti
- `b8d288a` / `T-20261227-03` / `Q-079`: paralel `queue claim/assign/release` ve `mail.mjs` (`stateRoot` + `assign`)
- `f3e8b4d`, `7475761`: `AGENTS.md`, `mcp/README.md`, `mkdocs.yml`, `CHANGELOG.md`, `CONTEXT.md`, `INDEX.md` senkronizasyonu
<!-- @end -->

## 2. Kapasite ve bütçe
<!-- @id:CAPACITY @required:true -->
Kod, test ve doküman işleri tamamlandı (413 pass, 0 fail, 2 skipped). Yalnız sürüm kapanışı ve yerel `master` merge + etiket koşulur.
<!-- @end -->

## 3. Kapılar
<!-- @id:GATES @required:true -->
- `node scripts/keel.mjs verify --strict` → 0 FAIL, 0 WARN
- `node scripts/keel.mjs doc-check` → TAMAM
- `node scripts/keel.mjs step secrets` → TEMİZ
- Tam test süiti (`step run -- npm.cmd test`) → 413/413 PASS
- Sürüm şartları (ADR 0041): kullanıcı onayı, kanıt, numara
<!-- @end -->

## 4. Demo
<!-- @id:DEMO @required:true -->
`git tag v0.58.0` yerel `master` dalında; `npm run release:local` ile global `keel` `0.58.0` olarak kurulu.
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
- `lite`/`full` projeler `stateRoot === projectRoot` geriye dönük uyumuyla korunur. Geri alma: `v0.58.0` etiketi silinir, `master` önceki merge öncesine alınır.
<!-- @end -->
