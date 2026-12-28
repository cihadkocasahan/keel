<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0043 — Komut bağları: komut, skill, kapı ve sonraki adım tek tabloda

- **Tarih:** 2026-12-23
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
İş ile skill arasındaki bağ yalnız metindi: ajan tabloya bakıp doğru skill'i kendisi seçiyor, seçmezse bunu kimse görmüyordu. Kapılar yalnız ölçülebileni durdurur; skill'in düşündürdüğü sorular atlanabiliyordu. Bütün komutlar zaten tek girişten, `kit.mjs` dosyasından geçiyor.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Her komutun skill'i, kapıları ve sonraki adımı tek tabloda durur (`scripts/lib/command-bindings.mjs`) ve `kit.mjs` girişinde uygulanır.

- **Önce:** skill'in kontrol listesi oturumda bir kez basılır; en çok altı kısa satır. Ajanın dosyayı açması beklenmez.
- **Sonra:** komut başarılıysa sonraki adım bir kez söylenir. Son 60 komutun izi `.agentwork/bag.json` dosyasında, yalnız bu bilgisayarda kalır.
- **Sessizlik:** `--json`, `--hook` ve iç çağrıda yazı çıkmaz; yazı stderr'e gider, komutun çıktısı değişmez. Bağlam sıkıştırılınca liste yeniden gösterilir. `KEEL_BAG=0` yazıyı kapatır.
- **Denetim:** her komutun satırı olmalı; skill, kontrol listesi ve kapı gerçekten bulunmalı; her adımın en az bir komutu olmalı. Skill'siz komut gerekçesini yazar.
- **Araçtan bağımsızlık:** bağ komuta bağlıdır, aracın hook'una değil; her araçta aynı çalışır.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **Yalnız hook:** her aracın hook'u farklı, bazılarında yok.
- **Skill'in tamamını basmak:** her komutta gereksiz token harcar.
- **Skill okunmadıysa durdurmak:** okunduğu her araçta ölçülemez; okunması da uygulandığını göstermez.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Olumlu: doğru soru doğru anda ajanın önüne gelir; yeni komut bağsız eklenemez.
- Olumsuz: her skill için oturumda bir kez birkaç satırlık çıktı.
- Sınır: listenin görülmesi uygulandığını kanıtlamaz; son güvence kapıdır. Keel komutu dışındaki işler (düz `git commit`, dosya düzenleme) bu tablodan geçmez.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
- Q-032, Q-020, ADR-0037, ADR-0040
<!-- @end -->
