<!-- template: sprint | schema: sprint | üretim: scripts/keel.mjs new-template -->
# Sprint — {{ANS:SPRINT_NO}} · {{ANS:GOAL}}

- **Sprint numarası (ör. S1):** {{ANS:SPRINT_NO}}
- **Sprint hedefi (tek cümle, ölçülebilir):** {{ANS:GOAL}}
- **Tarih:** {{ANS:DATE}}
- **Sorumlu:** {{ANS:OWNER}}

## 1. Kapsam
<!-- @id:SCOPE @required:true -->
(doldurulacak: her satır: dilim no — dosya/davranış)
<!-- @end -->

## 2. Kapasite ve bütçe
<!-- @id:CAPACITY @required:true -->
(doldurulacak: S = ≤3 tur/≤2 dosya, M = ≤6 tur/≤5 dosya)
<!-- @end -->

## 3. Kapılar
<!-- @id:GATES @required:true -->
(doldurulacak: her satır: - `komut` → beklenen; komutsuz satır elle not sayılır, kapı değildir)
<!-- @end -->

## 4. Demo
<!-- @id:DEMO @required:true -->
(doldurulacak: tek komut; çıktıdan kopyalanabilir)
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
(doldurulacak: risk — etki — geri alma)
<!-- @end -->

## 6. Bağlar
<!-- @id:REFS @required:false -->
(bağ yok — kimlikleri virgülle yaz: iş Q-…, sprint SPR-…, karar ADR-…, spec SPEC-…, plan PLAN-…, hikâye STORY-…)
<!-- @end -->
