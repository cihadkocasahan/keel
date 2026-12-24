<!-- template: sprint | schema: sprint | üretim: scripts/keel.mjs new-template -->
# Sprint — SPR-008 · v0.51.0 sürümü kullanıcı onayıyla ve iki sistemde yeşil testle çıkar.

- **Sprint numarası (ör. S1):** SPR-008
- **Sprint hedefi (tek cümle, ölçülebilir):** v0.51.0 sürümü kullanıcı onayıyla ve iki sistemde yeşil testle çıkar.
- **Tarih:** 2026-12-24
- **Sorumlu:** ajan (Claude Code) + kullanıcı onayı

## 1. Kapsam
<!-- @id:SCOPE @required:true -->
- Q-040 (S): klasörlü spec ve plan bağ haritasında
- Q-043 (M): `keel` komutu Windows'ta; bilinen anahtar biçimleri commit'e girmez
- Q-045 (S): Trivial istisnası en çok 100 kod satırı
- Q-046 (M): push öncesi ayrışma ve sır kontrolü
- Q-049 (S): birleştirmede sır taraması
- Q-044, Q-051 (M): bağımsız incelemeler ve düzeltmeleri
<!-- @end -->

## 2. Kapasite ve bütçe
<!-- @id:CAPACITY @required:true -->
6 alt dilim (S, M, S, M, S, M); 1 dal (develop); hepsi bitti, sürüm adımı kaldı
<!-- @end -->

## 3. Kapılar
<!-- @id:GATES @required:true -->
- `node --test tests/gonderim.test.mjs tests/gonderim-kenar.test.mjs tests/sir.test.mjs tests/install.test.mjs` → yeşil
- `node scripts/keel.mjs doc-check --strict` → TAMAM
- `node scripts/keel.mjs alignment-test` → HİZALAMA: TAMAM
- Tüm testler Windows ve Linux'ta ayrıca koşulur; sonuç talimat kaydına yazılır
<!-- @end -->

## 4. Demo
<!-- @id:DEMO @required:true -->
Uzakta bizde olmayan commit varken `git push --force origin develop` → `[BLOCKED] push:` ve uzak dal değişmez
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
- Projenin kendi `pre-push` dosyası varsa yükseltme onu arşive kaldırır → rapor söyler; dosya `.githooks/pre-push.local` olarak geri konur.
- Yeni uzak depoya ilk push bütün geçmişi tarar; eski örnek anahtar orada durur.
- Geri alma: etiket geri çekilmez; sorun çıkarsa 0.51.1 çıkar.
<!-- @end -->

## 6. Bağlar
<!-- @id:REFS @required:false -->
Q-040, Q-043, Q-044, Q-045, Q-046, Q-049, Q-051, ADR-0021, ADR-0029, ADR-0052
<!-- @end -->
