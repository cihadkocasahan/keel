<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0049 — Yetenek denemeleri: skill seçimi, MCP bağlantısı, dış skill taraması

- **Tarih:** 2026-12-23
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Eksik tablosu (ADR 0044) üç değerli boşluk gösteriyordu: doğru anda doğru skill'in seçildiği hiç ölçülmemişti, ürünün MCP sunucusu denenmiyordu, dışarıdan gelen skill'in içeriğine bakılmıyordu.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
- **Skill seçimi:** `kit.mjs yetenek dene skill` kullanıcı ağzından cümleleri ve skill açıklamalarını yazdırır; işi bilmeyen yeni bir ajan seçer, `--cevap` ile Keel ölçer. Keel model çağırmaz. Sorular `.agents/skill-triggers.json` dosyasındadır; ürün kendi sorularını yazar.
- **MCP:** `yetenek dene mcp` projede tanımlı stdio sunucuyu başlatır, önce yeni sonra eski protokolle araç listesini ister, kapatır.
- **Dış skill:** `yetenek tara <klasör>` indirip çalıştırma, talimat ezme, gizli karakter, kimlik dosyası gibi kalıpları satırıyla gösterir.
- **Yazılmayanlar:** persona üreticisi (dört rol yetiyor) ve hook üreticisi (kod çalıştırır, elle ve onayla yazılır).
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **Keel'in modeli çağırması:** anahtar, maliyet ve bağımlılık getirir; kit bir ajan değildir.
- **Kelime eşleştirmesiyle skill seçimi ölçmek:** ajanın gerçek seçimini göstermez.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Olumlu: ilk denemede yeni bir ajan 20 cümlenin 20'sinde doğru skill'i seçti.
- Olumsuz: skill denemesi bir ajan koşusu harcar; bu yüzden elle, açıklamalar değişince koşulur.
- Sınır: 20 cümle azdır ve açık yazılmıştır; gerçek konuşmada, işin ortasında seçim daha zordur. Tarama yalnız bilinen kalıpları tanır; temiz sonuç güvence değildir. MCP denemesi araçları çağırmaz.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
- Q-033, ADR-0040, ADR-0044
<!-- @end -->
