<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0027 — Talimat defteri

- **Tarih:** 2026-12-14
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Bir oturumda kullanıcı birçok talimat verir; ajan bunları nasıl anladığını ve neye dayanarak ne yaptığını yalnız sohbette bırakır. Sohbet özetlenince, başka ajana devredilince ya da kapanınca "ne istendi, ne anlaşıldı, ne yapıldı" sonradan denetlenemez. Yanlış anlama ancak sonuç görülünce fark edilir. Kullanıcı (proje-f, 2026-12-14) kitle çalışan her ajanın bu kaydı aynı biçimde tutmasını istedi.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Ajan, kullanıcının her talimatını işe başlamadan projenin `talimatlar.md` defterine (`.agents` klasöründe) yazar (`kit.mjs talimat add`). Kayıt dört alan taşır: söylenen, anlaşılan, plan ve bitti ölçütü. Kayıt `T-YYYYMMDD-NN` kimliği alır, isteğe bağlı olarak oturum kimliğini de taşır. Commit kayda `checkpoint --talimat T-…` ile bağlanır; komut kimliği doğrular ve gövdeye `Talimat:` satırı yazar. CHANGELOG satırı kimliği `(T-…)` diye anar. İş bitince kayda sonuç ve kanıt yazılır (`talimat done`), yapılmayacaksa neden (`talimat drop`). Oturuma bağlı açık talimat varken `session end` reddedilir (`--allow-open "<neden>"` ile geçilir). `doc-check` ve `talimat check` üç durumu raporlar: kanıtsız kapanış, CHANGELOG'da defterde olmayan kimlik, hiçbir commit ya da CHANGELOG satırının anmadığı bitmiş talimat. `open` açık talimat sayısını gösterir.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **Oturum kaydına (sessions.json) alan eklemek:** yalnız oturum açan ajanlar yazardı; tek ajanlı işte kayıt olmaz ve kayıt makine biçimindedir, insan okumaz.
- **CHANGELOG'a doğrudan yazmak:** CHANGELOG sonucu anlatır; "ne anlaşıldı" ve "bitti ölçütü" işten önce yazılmalıdır, sürüm notu buna uygun yer değildir.
- **Commit gövdesinde serbest metin:** biçimsizdir, denetlenemez ve iş başlamadan yazılamaz.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Olumlu: her oturum sonradan denetlenebilir (talimat → anlama → commit → kanıt). Yanlış anlama işten önce görünür. Devralan ajan açık talimatları tek komutla görür.
- Olumsuz: her talimatta ek bir komut gerekir. Defter, sohbetteki söz ile kayıt arasında ajanın dürüstlüğüne dayanır; kanıt alanı bunu kısmen dengeler.
- Defter yoksa denetimler sessizdir. Eski projeler bozulmaz, ilk `talimat add` ile defter başlar. Geri dönüş: dosya ve komut kaldırılır, başka hiçbir şey ona bağımlı değildir.
<!-- @end -->
