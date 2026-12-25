<!-- template: sprint | schema: sprint | üretim: scripts/keel.mjs new-template -->
# Sprint — SPR-010 · v0.53.0 İngilizce komut adları ve kapı düzeltmeleriyle, kullanıcı onayıyla ve iki sistemde yeşil testle çıkar.

- **Sprint numarası (ör. S1):** SPR-010
- **Sprint hedefi (tek cümle, ölçülebilir):** v0.53.0 İngilizce komut adları ve kapı düzeltmeleriyle, kullanıcı onayıyla ve iki sistemde yeşil testle çıkar.
- **Tarih:** 2026-12-25
- **Sorumlu:** ajan (Claude Code) + kullanıcı onayı

## 1. Kapsam
<!-- @id:SCOPE @required:true -->
- Q-057 (L): komut, alt komut ve bayrakların kanonik adı İngilizce; Türkçe adlar takma ad
- Q-058 (S): hook ve kapı incelemesinin üç bulgusu
- Q-059 (S): bağımsız incelemenin altı bulgusu
- Q-060 (S): sürüm adımı
<!-- @end -->

## 2. Kapasite ve bütçe
<!-- @id:CAPACITY @required:true -->
4 iş; kod develop'ta bitti, sürüm adımı kaldı
<!-- @end -->

## 3. Kapılar
<!-- @id:GATES @required:true -->
- `node scripts/keel.mjs linux -- "npm test"` → yeşil
- `node scripts/keel.mjs doc-check` → TAMAM
- `node scripts/keel.mjs step secrets` → TEMİZ
- Windows takımı: step run kanıtı ve GitHub CI (elle doğrulanır)
<!-- @end -->

## 4. Demo
<!-- @id:DEMO @required:true -->
0.52.0 projesinde global `keel step check`, `keel close --dry-run` ve eski `keel kapat --dry-run` çalışır; `keel.mjs upgrade <proje>` sonrası verify 0 FAIL
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
- Eski proje kopyası yeni adları bilmez: global komut çevirir, hook kopyaya bakar
- Araç hook'u bilerek `sohbet hook` adıyla kalır
- Geri alma: etiket geri çekilmez; sorun çıkarsa 0.53.1 çıkar
<!-- @end -->

## 6. Bağlar
<!-- @id:REFS @required:false -->
Q-057, Q-058, Q-059, Q-060, T-20261225-02, T-20261225-03, T-20261225-04, T-20261225-05, ADR-0037, ADR-0052
<!-- @end -->
