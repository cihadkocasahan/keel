<!-- template: sprint | schema: sprint | üretim: scripts/keel.mjs new-template -->
# Sprint — SPR-009 · v0.52.0 kit→keel tam geçişi kullanıcı onayıyla ve iki sistemde yeşil testle çıkar.

- **Sprint numarası (ör. S1):** SPR-009
- **Sprint hedefi (tek cümle, ölçülebilir):** v0.52.0 kit→keel tam geçişi kullanıcı onayıyla ve iki sistemde yeşil testle çıkar.
- **Tarih:** 2026-12-25
- **Sorumlu:** ajan (Devin) + kullanıcı onayı

## 1. Kapsam
<!-- @id:SCOPE @required:true -->
- Q-055 (L): kit→keel tam geçişi — scripts/keel.mjs kanonik, kit.mjs shim; lock/blok/künye/env çift adla okunur; migrations/0.52.0.mjs proje metinlerini çevirir
<!-- @end -->

## 2. Kapasite ve bütçe
<!-- @id:CAPACITY @required:true -->
1 alt dilim (L); 2 dal (rebrand/keel → develop birleşti); sürüm adımı kaldı
<!-- @end -->

## 3. Kapılar
<!-- @id:GATES @required:true -->
- `npm test` → 386/386 yeşil
- `node scripts/keel.mjs verify --strict` → 0 FAIL 0 WARN
- `node scripts/keel.mjs linux -- "npm test"` → yeşil
- Gerçek kit.lock.json projelerinde upgrade denemesi → verify 0 FAIL
<!-- @end -->

## 4. Demo
<!-- @id:DEMO @required:true -->
Eski kit.lock.json taşıyan projede `node .agents/bin/kit.mjs upgrade` → keel.lock.json yazılır, proje metinleri keel adlarına dökülür, verify 0 FAIL
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
- Metin çevirisinde yanlış pozitif: CHANGELOG, docs/adr ve .agents/arsiv taranmaz; lite projede skills/keel-akis yoksa skill adlarına dokunulmaz
- Eski kit.mjs shim ve kit.lock.json okumaya devam eder; downgrade gerekmez
- Geri alma: etiket geri çekilmez; sorun çıkarsa 0.52.1 çıkar
<!-- @end -->

## 6. Bağlar
<!-- @id:REFS @required:false -->
Q-055, T-20261224-16, ADR-0032
<!-- @end -->
