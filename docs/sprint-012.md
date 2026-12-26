<!-- template: sprint | schema: sprint | üretim: scripts/keel.mjs new-template -->
# Sprint — SPR-012 · v0.54.0 sürüm sprint'i: SPR-011 bulguları, sistem-analiz skill'i, Devin transkript kaydı, committer otomatik kayıt ve Q-070 verify kapsam düzeltmesiyle biriken [Unreleased] işi etiketlenir.

- **Sprint numarası (ör. S1):** SPR-012
- **Sprint hedefi (tek cümle, ölçülebilir):** [Unreleased]'daki 10 madde v0.54.0 olarak master'a tag'lenir; kapılar yeşil.
- **Tarih:** 2026-12-26
- **Sorumlu:** ajan (Devin) + kullanıcı

## 1. Kapsam
<!-- @id:SCOPE @required:true -->
- SPR-011 kapanışı (Q-063..Q-066): package.json kimliği, MCP timeout zarfı, Devin döküm dokümanı, hook sürüm notu
- T-20261225-08/Q-061: sistem-analiz skill'i (base pack, E0-E8)
- T-20261225-09: Devin sohbet transkript kaydı + `.devin/hooks.v1.json`
- T-20261225-10/Q-067: committer otomatik makine kaydı + `queue add --file`
- Q-070: verify `.gitignore`+`verify.ignore` kapsamı + `verify.ignore` seed düzeltmesi (de7b6e8)
- Skill betik dili standardı: `analiz.py`→`analiz.mjs` (T-20261226-02)
<!-- @end -->

## 2. Kapasite ve bütçe
<!-- @id:CAPACITY @required:true -->
İşlerin tamamı önceki sprint/oturumlarda bitmiş; bu sprint yalnız sürüm kapılarını koşar
<!-- @end -->

## 3. Kapılar
<!-- @id:GATES @required:true -->
- `npm test` → 0 fail
- `node scripts/keel.mjs doc-check` → TAMAM
- `node scripts/keel.mjs verify --strict` → 0 FAIL
- `node scripts/keel.mjs linux -- "node --test tests/committer.test.mjs tests/queue.test.mjs"` → YEŞİL
- Sürüm şartları (ADR 0041): kullanıcı onayı K-015, kanıt, numara, inceleme
<!-- @end -->

## 4. Demo
<!-- @id:DEMO @required:true -->
`git tag v0.54.0` master'da; CHANGELOG `[0.54.0]` bölümü dolu; filo `keel.mjs upgrade` ile alır
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
- committer otomatik kaydı yeni makine davranışı: testle sabitlendi, acil geçiş KEEL_ALLOW_AGENT_COMMITTER=1
- verify.ignore seed yeni dosya: mevcut projeler upgrade'de alır, içerik denetimlerini yalnız daraltır
- Geri alma: tag silinip master eski haline döner; develop etkilenmez
<!-- @end -->
