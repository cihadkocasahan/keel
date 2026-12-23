<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0036 — Sohbet kaydı: yerel döküm, git'te özet

- **Tarih:** 2026-12-23
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Plan oturumlarında kararlar konuşularak alınır. Talimat defteri (ADR 0027) tek tek istekleri tutar; konuşmanın akışını, vazgeçilen fikirleri ve önerilerle kararların ayrımını tutmaz. Araç bağlamı sıkıştırınca bu bilgi kaybolur. 2026-12-23'te bir ürün planı sohbeti elle dökülüp özetlendi ve kullanıcı yöntemin kite eklenmesini istedi.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
`kit.mjs sohbet kaydet` aracın ham kaydından okunur döküm çıkarır, her mesajın dosyada olduğunu geri okuyarak denetler ve altı bölümlü özet iskeleti açar. Özet `docs/sohbet/` altında git'e girer, döküm varsayılan olarak git dışı çalışma alanında kalır; künyede `sohbet.dokum: "git"` ile git'e alınır. Dökümde komut çıktısı ve dosya içeriği yoktur; sır, e-posta, IP ve kullanıcı klasörü maskelenir. Özetin nasıl yazılacağını `sohbet-kaydi` skill'i anlatır. Doldurulmamış özet kapanışı durdurur. Talimat kaydına `Düzeltme` ve `Sohbet` (oturum, saat) alanları eklenir.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **Yalnız skill:** ajan adımı unutabilir, eksik mesajı ölçemez.
- **Dökümü hep git'e almak:** kişisel söz ve maskelenmeyen sır depoya girebilir (ADR 0027 kuralı da söylenenin kelimesi kelimesine yazılmasını istemez).
- **Ham `.jsonl` dosyasını kopyalamak:** komut çıktılarındaki sırları taşır, insan okuyamaz.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Olumlu: yeni oturum son özeti `open` raporunda görür; karar ile öneri karışmaz.
- Olumsuz: ham kayıt okuyucusu yalnız Claude Code içindir ve biçimi araç sürümüyle değişebilir; diğer araçlarda yalnız özet yazılır.
- Risk: maske kalıba dayanır, düz kelimeden oluşan parolayı tanımaz. Bu yüzden döküm varsayılan olarak yereldir.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
(bağ yok — kimlikleri virgülle yaz: iş Q-…, sprint SPR-…, karar ADR-…, spec SPEC-…, plan PLAN-…, hikâye STORY-…)
<!-- @end -->
