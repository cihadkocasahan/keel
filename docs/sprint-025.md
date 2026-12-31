<!-- template: sprint | schema: sprint | üretim: scripts/keel.mjs new-template -->
# Sprint — SPR-025 · v0.64.1 yama sürümü: bağlı projede oturum sonuna kadar kapanır ve önerilen komutlar çalışır.

- **Sprint numarası (ör. S1):** SPR-025
- **Sprint hedefi (tek cümle, ölçülebilir):** v0.64.1 yama sürümü: bağlı projede oturum sonuna kadar kapanır ve önerilen komutlar çalışır.
- **Tarih:** 2026-12-31
- **Sorumlu:** ajan (claude-code) + kullanıcı

## 1. Kapsam
<!-- @id:SCOPE @required:true -->
- fix(close): bağlı projede `keel close` doc-check ve durum notu adımında takılmaz (Q-130)
- fix(open): bağlı sürüm kurulu Keel ile karşılaştırılır; komutlar `keel` adıyla önerilir (Q-130)
<!-- @end -->

## 2. Kapasite ve bütçe
<!-- @id:CAPACITY @required:true -->
Q-130; tek dal
<!-- @end -->

## 3. Kapılar
<!-- @id:GATES @required:true -->
- `node scripts/keel.mjs verify --strict` → 0 FAIL, 0 WARN
- `node scripts/keel.mjs linux -- "node --import ./tests/isolate.mjs --test tests/committer.test.mjs tests/update.test.mjs"` → YEŞİL (tam paket 3dac9a6'da yeşil: 474 geçti, 0 düştü)
- `node scripts/keel.mjs release` → onay, kanıt ve numara tamam
- `gh run list --branch develop` → success
<!-- @end -->

## 4. Demo
<!-- @id:DEMO @required:true -->
Bağlı bir projede `keel close` → `KAPAT: TAMAM`.
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
- Geri alma: `keel update --tag v0.64.0`, sonra `keel upgrade --all`.
<!-- @end -->

## 6. Bağlar
<!-- @id:REFS @required:false -->
Q-130, T-20261231-19, T-20261231-20
<!-- @end -->
