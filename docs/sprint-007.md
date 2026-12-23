<!-- template: sprint | schema: sprint | üretim: scripts/kit.mjs new-template -->
# Sprint — SPR-007 · v0.50.1 düzeltme sürümü kullanıcı onayıyla ve iki sistemde yeşil testle çıkar.

- **Sprint numarası (ör. S1):** SPR-007
- **Sprint hedefi (tek cümle, ölçülebilir):** v0.50.1 düzeltme sürümü kullanıcı onayıyla ve iki sistemde yeşil testle çıkar.
- **Tarih:** 2026-12-23
- **Sorumlu:** ajan (Claude Code) + kullanıcı onayı

## 1. Kapsam
<!-- @id:SCOPE @required:true -->
- Q-036 (S): kapıların açıldığı saniyedeki commit denetimden kaçmaz
- Q-037 (S): full kurulum kitin kendi kayıtlarını kopyalamaz
- Q-038 (S): README şeması ve çıktı görüntüleri
<!-- @end -->

## 2. Kapasite ve bütçe
<!-- @id:CAPACITY @required:true -->
3 alt dilim (S, S, S); 1 dal (develop); üçü sırayla
<!-- @end -->

## 3. Kapılar
<!-- @id:GATES @required:true -->
- `node --test tests/init-full.test.mjs tests/adim.test.mjs tests/is-birimi.test.mjs` → yeşil
- `node scripts/kit.mjs doc-check --strict` → TAMAM
- `node scripts/kit.mjs alignment-test` → HİZALAMA: TAMAM
- Tüm testler Windows ve Linux'ta ayrıca koşulur; sonuç talimat kaydına yazılır
<!-- @end -->

## 4. Demo
<!-- @id:DEMO @required:true -->
`node scripts/kit.mjs init "Deneme" --profile full --path <klasör>` → `.agents/` altında kitin arşiv, ders ve sprint kaydı yok, denetim 0 FAIL
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
- 0.50.0 ile kurulan full proje kitin kayıtlarını taşıyor → yükseltme arşive kaldırır, projenin yazdığı kalır.
- Geri alma: etiket geri çekilmez; sorun çıkarsa 0.50.2 çıkar.
<!-- @end -->

## 6. Bağlar
<!-- @id:REFS @required:false -->
Q-036, Q-037, Q-038, ADR-0045, ADR-0050
<!-- @end -->
