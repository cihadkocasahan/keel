<!-- template: adr | schema: adr | üretim: node scripts/keel.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0054 — Kapı düzeltmeleri: oturumlu CHANGELOG, genişleyen kapsam, küçük iş sınırı

- **Tarih:** 2026-12-31
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Belge kapısı kod commit'inde CHANGELOG istiyor, oturumlu checkpoint onu reddediyordu; oturum satırı taşıyan son 60 commit'in 59'u bu yüzden oturumsuz atıldı. Kapsam sonradan büyümüyor, heartbeat --scope sessizce yok sayılıyordu; iş büyüyünce oturum kapatılıp açılıyordu. Küçük iş istisnası 2026-12-23'ten beri 142 commit'te kullanıldı: 108'i chore ve docs kaydıydı, ama 5'i feat'ti ve istisna test kanıtı kapısını da geçiyordu.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Oturum ağaçta tekse CHANGELOG.md ve INDEX.md kapsam istemeden commit'e girer; feat ve fix kodunda CHANGELOG oturumda da zorunludur. Ağaç paylaşılıyorsa ya da oturum izoleyse eski yasak sürer. session heartbeat --scope kapsama ekler, başka aktif oturumla çakışırsa durur. Trivial istisnası feat kodunda geçmez ve test kanıtını geçmez; 100 satır sınırı kalır (ADR 0052).
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
Sınırı 50 satıra indirmek: ölçülen düzeltmelerin çoğu zaten altındaydı, asıl açığı kapatmıyordu. CHANGELOG'u her oturumda serbest bırakmak: paralel oturumun satırı karışır. Kapsamı kaldırmak: paralel çalışmanın kilidi kaybolur.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
Oturum açık çalışmak artık ek commit istemez. Küçük kod düzeltmesi step run kanıtı ya da --no-tests gerekçesi ister. commit-msg hook'u feat kuralını uygular; test kanıtını yalnız checkpoint ölçer. Kurulu projeler değişikliği yeni sürümle alır.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
(bağ yok — kimlikleri virgülle yaz: iş Q-…, sprint SPR-…, karar ADR-…, spec SPEC-…, plan PLAN-…, hikâye STORY-…)
<!-- @end -->
