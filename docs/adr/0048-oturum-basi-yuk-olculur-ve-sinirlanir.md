<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0048 — Oturum başı yük ölçülür ve sınırlanır

- **Tarih:** 2026-12-23
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Kullanıcı Keel'in token harcayıp harcamadığını sordu; ölçüm yoktu. Ölçülünce: yeni bir üründe oturum başı yaklaşık 19 KB metin okunuyor. Keel'in kendi deposunda 58 KB; bunun 25 KB'ı biriken `CONTEXT.md`. En çok yazan komut `help` (11 KB). `verify`, `queue`, `graph`, `index` ve `doc-check` zaten 0,3 KB altında.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
- **Ölçüm:** `kit.mjs yuk` oturum başında okunan üç kaynağı ölçer: `AGENTS.md` (16 KB), `CONTEXT.md` (16 KB), skill açıklamaları (24 KB). Sınır aşılınca açılış tek satır çözüm yazar; aşılmadıkça hiçbir şey yazmaz.
- **`help`:** varsayılan kısa liste; `help <kelime>` ayrıntı, `help --tam` hepsi.
- **`CONTEXT.md`:** biten işin kaydı arşive gider, bugün ve sıradaki adım kalır.
- **Çıktı kuralı:** sık kullanılan denetim komutu yeşilde 1 KB'ı aşmaz; test bunu taze bir üründe ölçer.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **Token sayacı kütüphanesi:** bağımlılık getirir, her modelde farklı sayar; bayt karşılaştırma için yeter.
- **Sınırı kapı yapmak:** uzun belge işi durdurmaz; uyarı yeter.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Olumlu: yük büyürse açılışta görülür.
- Olumsuz: tüm yardım metnini isteyen `--tam` yazar.
- Sınır: token sayısı bayttan tahmindir. Oturum içindeki dosya okumaları ve aracın kendi sistem metni ölçülmez.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
- Q-019, ADR-0019, ADR-0026
<!-- @end -->
