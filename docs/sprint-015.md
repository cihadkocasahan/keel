<!-- template: sprint | schema: sprint | üretim: scripts/keel.mjs new-template -->
# Sprint — SPR-015 · v0.57.0 sürümü: 3 yeni MCP aracı (keel_open, keel_queue, keel_step_check), EN-default README.md + README.tr.md ve docs senkronizasyonu master'a etiketlenir.

- **Sprint numarası (ör. S1):** SPR-015
- **Sprint hedefi (tek cümle, ölçülebilir):** `202875f` + `d426163` (MCP + EN-default README + docs senkronu) `v0.57.0` olarak `master`'a birleştirilip etiketlenir; tüm 404 test yeşil.
- **Tarih:** 2026-12-27
- **Sorumlu:** ajan (Antigravity) + kullanıcı

## 1. Kapsam
<!-- @id:SCOPE @required:true -->
- `202875f` / `T-20261226-10` / `Q-076`: `mcp/keel-server.mjs` (`os.homedir()` + `keel_open`, `keel_queue`, `keel_step_check`), `mcp/README.md` EN, kök `README.md` (EN kanonik, `Getting Started` + `Documentation`) + `README.tr.md` (TR ikincil), `docs/calisma-duzeni.md` senkronizasyonu
- `d426163`: `tests/step.test.mjs` `README.tr.md` düzeltmesi
<!-- @end -->

## 2. Kapasite ve bütçe
<!-- @id:CAPACITY @required:true -->
Kod ve doküman işleri tamamlandı; GitHub Actions Run #52026608017 (8m37s, Ubuntu + Windows) yeşil. Yalnız sürüm kapanışı koşulur.
<!-- @end -->

## 3. Kapılar
<!-- @id:GATES @required:true -->
- `node scripts/keel.mjs verify --strict` → 0 FAIL, 0 WARN
- `node scripts/keel.mjs doc-check` → TAMAM
- GitHub Actions Run #52026608017: Ubuntu + Windows 404/404 PASS
- Yerel Ubuntu Docker tam paket: `keel.mjs linux -- npm test`
- Sürüm şartları (ADR 0041): kullanıcı onayı, kanıt, numara
<!-- @end -->

## 4. Demo
<!-- @id:DEMO @required:true -->
`git tag v0.57.0` `master`'da, `origin` ve `github` üzerinde senkron.
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
- Yalnız salt-okunur 3 yeni MCP aracı ve doküman/README düzeni; yeni göç yok. Geri alma: `v0.57.0` etiketi silinir.
<!-- @end -->
