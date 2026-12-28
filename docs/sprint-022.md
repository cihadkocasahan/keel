<!-- template: sprint | schema: sprint | üretim: scripts/keel.mjs new-template -->
# Sprint — SPR-022 · v0.62.0 ara sürüm: keel setup'a PowerShell execution policy denetimi (npm shim/keel.ps1 sorunu) ve RemoteSigned öneri/uygulama akışı.

- **Sprint numarası (ör. S1):** SPR-022
- **Sprint hedefi (tek cümle, ölçülebilir):** v0.62.0 ara sürüm: keel setup'a PowerShell execution policy denetimi (npm shim/keel.ps1 sorunu) ve RemoteSigned öneri/uygulama akışı.
- **Tarih:** 2026-12-29
- **Sorumlu:** ajan (Devin) + kullanıcı

## 1. Kapsam
<!-- @id:SCOPE @required:true -->
- feat(setup): Windows + npm shim algılanınca effective execution policy sorgulanır; Restricted/Undefined/AllSigned ise interaktif soruya RemoteSigned/CurrentUser ayarı, --ps-policy remote-signed ile onaysız uygulama, uygulanmazsa çıktıya elle komut; --json'da psPolicy alanı (978da45, Q-105, T-20261228-17)
- docs: README EN+TR setup bölümüne --ps-policy örneği
- test: backup-setup.test.mjs'e psPolicy raporlama doğrulaması
<!-- @end -->

## 2. Kapasite ve bütçe
<!-- @id:CAPACITY @required:true -->
1 küçük özellik + docs + test; tek dal
<!-- @end -->

## 3. Kapılar
<!-- @id:GATES @required:true -->
- `node scripts/keel.mjs verify --strict` → 0 FAIL, 0 WARN
- `node scripts/keel.mjs doc-check` → TAMAM
- `node scripts/keel.mjs step secrets` → TEMİZ
- `step run` test kanıtı → PASS
- Sürüm şartları (ADR 0041): kullanıcı onayı, kanıt, numara, ekosistem taraması
<!-- @end -->

## 4. Demo
<!-- @id:DEMO @required:true -->
`git tag v0.62.0` master'da; kısıtlı policy'li Windows makinede `keel setup` sorar/uygular, `setup --json` psPolicy döner; `npm run release:local` global keel 0.62.0 olur.
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
- setup.mjs kullanıcı makinesinde powershell.exe spawn'ı (~yüzlerce ms) ve CurrentUser registry yazımı yalnız onay/flag ile; policy zaten uygunsa hiçbir şey yazılmaz. Geri alma: `v0.62.0` etiketi silinir, master önceki merge öncesine alınır; policy değişikliği `Set-ExecutionPolicy Restricted -Scope CurrentUser` ile döner.
<!-- @end -->

## 6. Bağlar
<!-- @id:REFS @required:false -->
Q-105, T-20261228-17, ADR-0041
<!-- @end -->
