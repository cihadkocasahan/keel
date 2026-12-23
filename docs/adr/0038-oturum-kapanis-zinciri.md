<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0038 — Oturum kapanış zinciri ve yarım kalan oturum

- **Tarih:** 2026-12-23
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
"Oturumu kapat" isteğinin neleri kapsadığı skill metninde dağınıktı; adımlar elle sürüldüğü için biri atlanabiliyordu. Oturum hiç kapatılmadan biterse sohbetin dökümü ve yarım iş sonraki ajana görünmüyordu.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
`kit.mjs kapat` tek komuttur ve sırası sabittir: denetim → talimat → iş commit'i → birleştir ve oturum kaydı → sohbet → durum dosyaları → durum commit'i → gönder. Kırmızı halkada durur; aynı komut kaldığı yerden sürer, denetim her çağrıda baştan koşar.

Zincir iş dalında biter. Sürüm dalına birleştirme ve etiket `sprint close` ya da milestone işidir. Gönderme yalnız yerel ağdaki depoya kendiliğinden yapılır; internetteki depo `--push <ad>` ya da künyede `kapat.push` ister. Force-push yoktur.

**Yarım oturum:** her checkpoint oturum sinyalini ve sohbet dökümünü yeniler. Yeni sohbet kapatılmamış oturumun üstüne açılırsa rapor bunu söyler; `adim devral --note` ya da `kapat` denmeden checkpoint geçmez. Ajan yalnız kendi oturumunu kapatır; başkasınınki `--id` ister.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **Skill'de sıralı liste:** vardı, adımlar atlandı.
- **Dökümü yalnız kapanışta almak:** yarım kalan oturumda kayıp olur.
- **Kapanışta bütün depolara göndermek:** internetteki paylaşım kullanıcının ayrı kararıdır.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Olumlu: kapanışın kapsamı ölçülür ve kesintiden sonra sürer.
- Olumsuz: `git commit` ile ilerleyip hiç checkpoint koşmayan oturumda döküm yalnız kapanışta yenilenir.
- Sınır: özetin doğruluğunu kod ölçemez; yalnız yazıldığını ve bölümlerin dolduğunu görür.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
(bağ yok — kimlikleri virgülle yaz: iş Q-…, sprint SPR-…, karar ADR-…, spec SPEC-…, plan PLAN-…, hikâye STORY-…)
<!-- @end -->
