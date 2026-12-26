<!-- template: sprint | schema: sprint | üretim: scripts/keel.mjs new-template -->
# Sprint — SPR-014 · v0.56.0 sürümü: is-degerlendirmesi skill'i, CI düzeltmeleri (ee4f752) ve tam yerel test paketi iyileştirmesi (--test-concurrency=4 + linux -- npm test) master'a etiketlenir.

- **Sprint numarası (ör. S1):** SPR-014
- **Sprint hedefi (tek cümle, ölçülebilir):** `is-degerlendirmesi` skill'i, `ee4f752` CI düzeltmeleri ve yerel tam test iyileştirmesi `v0.56.0` olarak `master`'a birleştirilip etiketlenir; tüm 404 test yerelde Ubuntu Docker'da yeşil.
- **Tarih:** 2026-12-27
- **Sorumlu:** ajan (Antigravity) + kullanıcı

## 1. Kapsam
<!-- @id:SCOPE @required:true -->
- `ff413a8` / `T-20261226-09`: `is-degerlendirmesi` skill'i (lite + full payload)
- `ee4f752`: `close.mjs` İngilizce durum dosyası filtresi, `.agents/rules/skills.rules` `ortam-kurulum` açıklaması, `payload/payload.json` `is-degerlendirmesi` + `@profile:full`, lite `AGENTS.md` (<7800 B) ve `CONTEXT.md` (<16 KB) boyut sınırları
- Yerel tam test paketi iyileştirmesi: `package.json` `--test-concurrency=4`, `keel-yonetimi` §10 tam `keel.mjs linux -- npm test` kuralı, ders kaydı
<!-- @end -->

## 2. Kapasite ve bütçe
<!-- @id:CAPACITY @required:true -->
Küçük kapsam: 1 skill + 4 hedefli CI düzeltmesi + test koşu iyileştirmesi; tam 404 test Ubuntu Docker'da koşulur.
<!-- @end -->

## 3. Kapılar
<!-- @id:GATES @required:true -->
- `node scripts/keel.mjs verify --strict` → 0 FAIL, 0 WARN
- `node scripts/keel.mjs doc-check` → TAMAM
- Yerel Ubuntu Docker tam paket: `keel.mjs linux -- npm test` (404/404 PASS)
- GitHub Actions Run #51998713453: Ubuntu Linux (1m22s) + Windows (8m4s) 404/404 PASS
- Sürüm şartları (ADR 0041): kullanıcı onayı, kanıt, numara
<!-- @end -->

## 4. Demo
<!-- @id:DEMO @required:true -->
`git tag v0.56.0` `master`'da, `origin` ve `github` üzerinde senkron.
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
- Yeni göç yok; yalnız `package.json` test concurrency ve `keel-yonetimi` kuralı eklendi. Geri alma: `v0.56.0` etiketi silinir.
<!-- @end -->
