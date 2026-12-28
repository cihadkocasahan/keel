<!-- template: sprint | schema: sprint | üretim: scripts/keel.mjs new-template -->
# Sprint — SPR-018 · v0.59.1 yamalı sürüm: thin/attached profil düzeltmeleri (Q-082–Q-085), oturum log dizini düzeltmesi ve yaşayan dokümanların İngilizce'ye çevrilmesi develop üzerinden master'a çıkar.

- **Sprint numarası (ör. S1):** SPR-018
- **Sprint hedefi (tek cümle, ölçülebilir):** v0.59.1 yamalı sürüm: thin/attached profil düzeltmeleri (Q-082–Q-085), oturum log dizini düzeltmesi ve yaşayan dokümanların İngilizce'ye çevrilmesi develop üzerinden master'a çıkar.
- **Tarih:** 2026-12-28
- **Sorumlu:** ajan (Devin) + kullanıcı

## 1. Kapsam
<!-- @id:SCOPE @required:true -->
- Q-082 (M): thin/attached künye çözümü tüm script modüllerine — cardFor/cardFileFor + stateFileFor/stateRootFor; step check thin|attached kabul eder (T-20261228-03)
- Q-083 (S): capability decide/addAbility kullanıcı onaylı kararı ezemez (T-20261228-04)
- Q-084 (S): resolveMode ENGINE_ROOT fallback — thin projede mod çözülür, step apply kapıları state'e işlenir (T-20261228-04)
- Q-085 (S): findBlock öznitelikli keel:begin tanır; conform aynı tolerans (T-20261228-04)
- session.mjs: oturum log dizini stateRoot'a düzeltmesi (inceleme bulgusu)
- Yaşayan dokümanlar EN + EN dosya adları; README sürüm örnekleri v0.59.0 (trivial)
<!-- @end -->

## 2. Kapasite ve bütçe
<!-- @id:CAPACITY @required:true -->
1 büyük + 3 küçük düzeltme + docs; tamamı develop'da birleşik, tek dal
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
`git tag v0.59.1` yerel `master` dalında; `npm run release:local` ile global `keel` `0.59.1` olarak kurulu; thin projeler shim olmadan çalışır.
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
- İnce düzeltmeler mevcut davranışı legacy projelerde değiştirmez (testlerle sabit); thin/attached çözümlemesi stateRoot dışına yazmaz (ikinci göz incelemesi temiz). Geri alma: `v0.59.1` etiketi silinir, `master` önceki merge öncesine alınır.
<!-- @end -->

## 6. Bağlar
<!-- @id:REFS @required:false -->
Q-082, Q-083, Q-084, Q-085, T-20261228-03, T-20261228-04, ADR-0037, ADR-0039, ADR-0041, ADR-0053
<!-- @end -->
