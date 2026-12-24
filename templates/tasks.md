<!-- template: tasks | schema: tasks | üretim: node scripts/keel.mjs new-template -->
# Uygulama Planı — {{ANS:FEATURE}}

- **Proje adı:** {{ANS:PROJECT_NAME}}
- **Dilim / özellik adı:** {{ANS:FEATURE}}
- **Kaynak spec yolu:** {{ANS:SPEC_PATH}}
- **Tarih:** {{ANS:DATE}}

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
(doldurulacak: spec yolu + dilim numarası + neden bu kırılım)
<!-- @end -->

## 2. Alt dilimler
<!-- @id:SLICES @required:true -->
(doldurulacak: her satır: 1 | src/x.rs | ... | cargo test x | S)
<!-- @end -->

## 3. Sıra ve bağımlılık
<!-- @id:ORDER @required:true -->
(doldurulacak: 1 → 2 → 3; her satırda 'önce: N' veya 'bağımsız')
<!-- @end -->

## 4. AC eşlemesi
<!-- @id:VERIFY @required:true -->
(doldurulacak: AC-01 → alt dilim 1 → komut)
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
(doldurulacak: risk — etki — geri alma)
<!-- @end -->

## 6. Bağlar
<!-- @id:REFS @required:false -->
(bağ yok — kimlikleri virgülle yaz: iş Q-…, sprint SPR-…, karar ADR-…, spec SPEC-…, plan PLAN-…, hikâye STORY-…)
<!-- @end -->
