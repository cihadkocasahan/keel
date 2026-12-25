<!-- template: sprint | schema: sprint | üretim: scripts/keel.mjs new-template -->
# Sprint — SPR-006 · v0.50.0 kullanıcı onayıyla, iki sistemde yeşil testle ve bağımsız incelemeyle çıkar.

- **Sprint numarası (ör. S1):** SPR-006
- **Sprint hedefi (tek cümle, ölçülebilir):** v0.50.0 kullanıcı onayıyla, iki sistemde yeşil testle ve bağımsız incelemeyle çıkar.
- **Tarih:** 2026-12-23
- **Sorumlu:** ajan (Claude Code) + kullanıcı onayı

## 1. Kapsam
<!-- @id:SCOPE @required:true -->
- Q-035/1 (S): son inceleme düzeltmelerinin yazandan ayrı gözle incelenmesi ve bulguların giderilmesi
- Q-035/2 (S): sürüm numarası, ekosistem kaydı, sürüm notu ve kayıt arşivi; birleştirme, etiket ve gönderim
- Sürüme giren işler iş sırasından tek tek yapıldı (ADR 0042–0051); bu sprint yalnız sürümü kapatır
<!-- @end -->

## 2. Kapasite ve bütçe
<!-- @id:CAPACITY @required:true -->
2 alt dilim (S, S); 1 dal (develop); ikisi sırayla
<!-- @end -->

## 3. Kapılar
<!-- @id:GATES @required:true -->
- `node --test tests/arsiv.test.mjs tests/committer.test.mjs tests/surum.test.mjs tests/sprint.test.mjs` → yeşil
- `node scripts/keel.mjs doc-check --strict` → TAMAM
- `node scripts/keel.mjs alignment-test` → HİZALAMA: TAMAM
- Tüm testler Windows ve Linux'ta ayrıca koşulur; sonuç talimat kaydına yazılır
<!-- @end -->

## 4. Demo
<!-- @id:DEMO @required:true -->
`node scripts/keel.mjs release` → son sürüm etiketi v0.50.0
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
- Kayıt arşivi ilk kez gerçek sürümde çalışır → kapanıştan önce ve sonra kayıt sayısı karşılaştırılır.
- Geri alma: etiket geri çekilmez; sorun çıkarsa 0.50.1 çıkar.
<!-- @end -->

## 6. Bağlar
<!-- @id:REFS @required:false -->
Q-035, ADR-0042, ADR-0043, ADR-0044, ADR-0045, ADR-0046, ADR-0047, ADR-0048, ADR-0049, ADR-0050, ADR-0051
<!-- @end -->
