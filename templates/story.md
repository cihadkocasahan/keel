<!-- template: story | şema yok — builder/analyst elle veya ajanla doldurur -->
# Story — {{ANS:STORY_TITLE}}

- **Tarih:** {{ANS:DATE}}
- **İlgili spec:** {{ANS:SPEC_PATH}}
- **Durum:** taslak

## 1. Hikâye
<!-- @id:STORY @required:true -->
(doldurulacak: `<rol>` olarak `<ihtiyaç>` istiyorum, böylece `<fayda>`)
<!-- @end -->

## 2. Kabul kriterleri
<!-- @id:AC_LIST @required:true -->
(doldurulacak: her satır `AC-NN: doğrulanabilir koşul`)
<!-- @end -->

## 3. Teknik notlar
<!-- @id:NOTES @required:false -->
(doldurulacak: dosya/sınıf işaretleri, dikkat edilecek kırılgan noktalar)
<!-- @end -->

## 4. Bağımlılıklar
<!-- @id:DEPS @required:false -->
(doldurulacak: önce bitmesi gereken story/dilim)
<!-- @end -->

## 5. Bitirme kriteri
<!-- @id:DOD @required:true @static:true -->
- [ ] Testler yeşil
- [ ] `node scripts/keel.mjs verify` → 0 FAIL
- [ ] `CONTEXT.md` güncel
<!-- @end -->

## 6. Bağlar
<!-- @id:REFS @required:false -->
(bağ yok — kimlikleri virgülle yaz: iş Q-…, sprint SPR-…, karar ADR-…, spec SPEC-…, plan PLAN-…, hikâye STORY-…)
<!-- @end -->
