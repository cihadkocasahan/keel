<!-- template: sprint | schema: sprint | üretim: scripts/keel.mjs new-template -->
# Sprint — SPR-020 · v0.60.1 yamalı sürüm: checkpoint INDEX kapısının sürüm girdilerinde INDEX.md'yi tazelemesi, ADR/sohbet özetlerindeki eski yol referanslarının onarımı develop üzerinden master'a çıkar.

- **Sprint numarası (ör. S1):** SPR-020
- **Sprint hedefi (tek cümle, ölçülebilir):** v0.60.1 yamalı sürüm: checkpoint INDEX kapısının sürüm girdilerinde INDEX.md'yi tazelemesi, ADR/sohbet özetlerindeki eski yol referanslarının onarımı develop üzerinden master'a çıkar.
- **Tarih:** 2026-12-28
- **Sorumlu:** ajan (Devin) + kullanıcı

## 1. Kapsam
<!-- @id:SCOPE @required:true -->
- fix(checkpoint): INDEX girdileri (.agents/VERSION, templates/, .agents/schemas/, skills/, teams/, docs/adr/, skills*.rules) seçilen commit'lerde INDEX.md tazelenir ve commit'e katılır; izole oturum dalında atlanır (ADR 0025) — a7aa69b tarzı sürüm-hazırlık commit'lerinin CI'ı bayat INDEX ile kırması önlenir (c36daed)
- docs: ADR ve sohbet özetlerindeki kit.mjs dönemi yol referansları onarıldı (43b4525)
- chore(ledger): T-20261228-13/14 + Q-103 kapanış kayıtları (6a5bc86)
- Regresyon testi: tests/checkpoint.test.mjs'e INDEX-tazeleme senaryosu eklendi (14/14 PASS)
<!-- @end -->

## 2. Kapasite ve bütçe
<!-- @id:CAPACITY @required:true -->
1 orta düzeltme + docs onarımı + ledger; tamamı develop'da birleşik, tek dal
<!-- @end -->

## 3. Kapılar
<!-- @id:GATES @required:true -->
- `node scripts/keel.mjs verify --strict` → 0 FAIL, 0 WARN
- `node scripts/keel.mjs doc-check` → TAMAM
- `node scripts/keel.mjs step secrets` → TEMİZ
- Tam test süiti (`step run -- npm.cmd test`) → PASS
- Sürüm şartları (ADR 0041): kullanıcı onayı, kanıt, numara
<!-- @end -->

## 4. Demo
<!-- @id:DEMO @required:true -->
`git tag v0.60.1` yerel `master` dalında; checkpoint commit'i INDEX.md'yi otomatik tazeler; `npm run release:local` ile global `keel` `0.60.1` olarak kurulur.
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
- checkpoint.mjs kapı dosyası: INDEX tazeleme yalnız index girdisi içeren commit'lerde ve izole-oturum dalı dışında çalışır; session-id'li akışta davranış değişmez (testlerle sabit). Geri alma: `v0.60.1` etiketi silinir, `master` önceki merge öncesine alınır.
<!-- @end -->

## 6. Bağlar
<!-- @id:REFS @required:false -->
ADR-0025, ADR-0041, Q-103, T-20261228-13, T-20261228-14
<!-- @end -->
