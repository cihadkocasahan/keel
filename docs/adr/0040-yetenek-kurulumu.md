<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0040 — Yetenek kurulumu: önce ajan karar verir, dış kaynak kullanıcıya sorulur

- **Tarih:** 2026-12-23
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Kit paketleri algılıyor ve keşif eksik ekibi öneriyordu; ama skill, plugin, MCP, ekip, persona, alt ajan ve hook için hangi kaynağa hangi sırayla bakılacağı ve neyin kullanıcıya sorulacağı yazılı değildi. Aynı projede farklı ajan araçları farklı kurulum yapabiliyordu.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
`kit.mjs yetenek` yetenek alanlarının kararını `.agents/capabilities.json` içinde tutar; karar araçtan bağımsızdır, adaptör yalnız nereye yazılacağını söyler. "Gerekmiyor" da gerekçeli bir karardır.

Kaynak sırası bağlayıcıdır: proje → kit → makine → projede üretim → resmî → topluluk. İlk dördünde ajan kendi karar verir ve gerekçesini yazar. Son ikisi dış kaynaktır: kullanıcı onayı, adres, sabit sürüm ya da commit ve lisans olmadan kaydedilmez. Yetki, ücret ve geri alınması zor kurulum da kullanıcıya sorulur.

**Alanlar:** skill, plugin, MCP, ekip, persona, alt ajan, hook, talimat dosyası, komut, bellek, bilgi kaynağı, model, izin, zamanlanmış iş, CI ajanı, değerlendirme, bütçe, gözlem, ajanlar arası iletişim, tedarik zinciri. Liste kapalı değildir: proje kendi başlığını ekler; kitin her sürümünden önce ajan güncel kaynakları tarar ve sonucu `.agents/ekosistem.json` dosyasına yazar, kayıt yoksa sürüm çıkmaz. Araçta karşılığı olmayan alan "yok" ve gerekçeyle yazılır.

**Ara denetim:** karar verilirken projede ölçülen izler (teknoloji, veritabanı, LLM bağımlılığı, CI…) kayda girer. Sonradan yeni iz çıkarsa yalnız o alan yeniden açılır: açılışta ve checkpoint'te görünür, kapanışta ve sürümde durdurur.

`adim` denetimi karar verilmemiş alanı ve projede bulunan ama kaydı olmayan MCP sunucusu, plugin, hook ve alt ajanı kapanışta ve sürümde durdurur.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **Her şeyi kullanıcıya sormak:** başlangıcı yavaşlatır, çoğu karar geri alınabilir.
- **Kitin eklentileri kendisinin indirmesi:** tedarik zinciri riski taşır; kit yalnız kararı ve kaydı yönetir.
- **Araç başına ayrı liste:** araçlar arasında sapma üretir.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Olumlu: hangi ajan çalışırsa çalışsın aynı karar defterini okur.
- Olumsuz: ilk oturumda her alan için kısa karar yazılır.
- Sınır: kullanıcı profilindeki (proje dışı) eklentiler okunmaz; onay sözünün gerçekten kullanıcıdan geldiğini kod ölçemez.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
(bağ yok — kimlikleri virgülle yaz: iş Q-…, sprint SPR-…, karar ADR-…, spec SPEC-…, plan PLAN-…, hikâye STORY-…)
<!-- @end -->
