<!-- template: sprint | schema: sprint | üretim: scripts/keel.mjs new-template -->
# Sprint — SPR-011 · Sistem-analiz (K-013) bulguları kapanır: paket metadatası düzeltilir, MCP hata zarfı netleşir, Devin ham döküm riski dokümante edilir, hook sürüm karışımı test edilir.

- **Sprint numarası (ör. S1):** SPR-011
- **Sprint hedefi (tek cümle, ölçülebilir):** Sistem-analiz (K-013) bulguları kapanır: paket metadatası düzeltilir, MCP hata zarfı netleşir, Devin ham döküm riski dokümante edilir, hook sürüm karışımı test edilir.
- **Tarih:** 2026-12-25
- **Sorumlu:** ajan (Devin) + kullanıcı

## 1. Kapsam
<!-- @id:SCOPE @required:true -->
- Q-063 (S): package.json bayat metin ve repository.url placeholder
- Q-064 (S): MCP spawnSync timeout'unda açık hata zarfı
- Q-065 (S): Devin history_*.md maskesiz kaynak riski dokümante
- Q-066 (S): hook sürüm karışımı davranış farkı test/doküman
<!-- @end -->

## 2. Kapasite ve bütçe
<!-- @id:CAPACITY @required:true -->
4 iş; tamamı S sınıfı, tek dalda sırayla
<!-- @end -->

## 3. Kapılar
<!-- @id:GATES @required:true -->
- `npm test` → 0 fail (testler `tests/yalit.mjs` ile yalıtılır; çıplak `node --test` makine committer kaydını görür)
- `node scripts/keel.mjs doc-check` → TAMAM
- `node scripts/keel.mjs verify --strict` → 0 FAIL
<!-- @end -->

## 4. Demo
<!-- @id:DEMO @required:true -->
`npm test` ve `node scripts/keel.mjs verify --strict` yeşil; `keel.mjs upgrade <proje> --dry-run` planında beklenmeyen manual yok
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
- package.json metin değişikliği npm paket içeriğini etkileyebilir: publish öncesi kontrol
- MCP hata zarfı eski istemcileri kırabilir: geriye uyumlu alan ekle
- Geri alma: bulgular küçük; tek tek commit'lenir
<!-- @end -->

## 6. Bağlar
<!-- @id:REFS @required:false -->
Q-063, Q-064, Q-065, Q-066, K-013, ADR-0015, ADR-0036
<!-- @end -->
