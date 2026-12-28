<!-- template: sprint | schema: sprint | üretim: scripts/keel.mjs new-template -->
# Sprint — SPR-017 · v0.59.0 sürümü: keel update komutu, committer ekip üyesi izin listesi ve harness migrate/yol düzeltmeleri develop üzerinden master'a çıkar.

- **Sprint numarası (ör. S1):** SPR-017
- **Sprint hedefi (tek cümle, ölçülebilir):** v0.59.0 sürümü: keel update komutu, committer ekip üyesi izin listesi ve harness migrate/yol düzeltmeleri develop üzerinden master'a çıkar.
- **Tarih:** 2026-12-28
- **Sorumlu:** ajan (Devin) + kullanıcı

## 1. Kapsam
<!-- @id:SCOPE @required:true -->
- Q-080 (M): keel update komutu — GitHub latest-tag, --branch, --local, --dry-run (T-20261228-01)
- Q-081 (M): committer ekip üyesi izin listesi — --add-member/--remove-member/--list-members, ajan ekleyemez (T-20261228-02)
- Harness --migrate eski dosya temizliği + normPath 8.3 yol düzeltmesi (trivial)
- README/calisma-duzeni 3-kök harness hizalaması ve kırık bağlantı düzeltmesi (trivial)
<!-- @end -->

## 2. Kapasite ve bütçe
<!-- @id:CAPACITY @required:true -->
2 özellik + 2 düzeltme; tamamı develop'da birleşik, tek dal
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
`git tag v0.59.0` yerel `master` dalında; `npm run release:local` ile global `keel` `0.59.0` olarak kurulu.
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
- members allowlist yalnız makine düzeyi keel yapılandırmasında tutulur; repo'ya sır/kişisel veri girmez. Geri alma: `v0.59.0` etiketi silinir, `master` önceki merge öncesine alınır.
<!-- @end -->

## 6. Bağlar
<!-- @id:REFS @required:false -->
Q-080, Q-081, T-20261228-01, T-20261228-02, ADR-0034, ADR-0041, ADR-0053
<!-- @end -->
