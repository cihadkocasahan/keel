# ADR 0009 — Skill hiyerarşisi: kapsam, kompozisyon, türetme, delegasyon

- **Tarih:** 2026-11-16
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Sık sorulan soru: "skill'in alt skill'i olur mu, alt ajanı olur mu, biri diğerini kapsar mı?" Bu karışıklık iki hataya yol açıyor: (1) SKILL.md içine "alt skill'i çağır" talimatı yazmak — platform hangi skill'i yükleyeceğini garanti etmez; (2) ekibi miras sanıp bir üyeyi güncelleyince diğerlerinin de değişmesini beklemek. Platform taraması (`research/2026-11-16-platform-dortlu.md`, `research/2026-11-16-platform-editorler.md`) ve 1.202 skill'lik yerel envanter (`research/2026-11-16-local-skill-envanteri.md`) gösteriyor ki ortada dört ayrı eksen var ve bunlar tek bir "hiyerarşi" gibi konuşulduğunda karışıyor.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Dört eksen ayrı adlandırılır ve karıştırılmaz. (a) **Kapsam**: bir skill klasörü kaynak taşır — `references/` (koşullu doküman), `scripts/` (deterministik kod), `assets/` (üretimde kullanılan dosya). Bunlar alt skill değil, dosyadır; giriş dosyası `SKILL.md`'dir. (b) **Kompozisyon**: ekip (`TEAM.md`) üyeleri listeler; üyelik çoktan-çoğadır, miras yoktur. Üye skill tekil kalır ve ekipten bağımsız çalışır. (c) **Türetme**: `extend-skill` temel skill'in gövdesini kopyalar, üstüne `## 0. Türetim` ve `## 9. Bu projede geçerli olanlar` bloklarını ekler. Bu ebeveyn-çocuk ilişkisidir ama canlı bağ değildir: statik kopyadır, temel değişince kendiliğinden güncellenmez. (d) **Delegasyon**: alt ajan (subagent) çalışma zamanı birimidir; ajan bir skill'i yürütürken işi alt ajana devredebilir. Skill ajan sahiplenmez; ajan skill yükler. Yön: ajan → skill → (gerekirse) alt ajan → skill.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
1) Her şeyi tek "süper skill" içinde toplamak: kapsam şişer, seçim zorlaşır; kanonik skill-creator "ajan zaten yetenekli" der, gereksiz içerik zarar verir. 2) Skill'lerin birbirini doğrudan çağırmasına izin vermek: platform yükleme sırası garanti değil, çağrı kırılgan olur. 3) Ekibi miras olarak kurmak: bir üyenin değişmesi diğerlerini etkiler, test edilemez. 4) Türevi canlı bağ (symlink/junction) yapmak: `sync-kit` kopya mantığı ve platform keşfi ile çakışır.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
Olumlu: "alt skill" diye bir kavram yok; dört eksen ayrı adlandırıldığı için yanlış çağrı ve yanlış güncelleme beklentisi biter. Türev skill'in bayatlaması açık soru olarak kalır (`extend-skill -Force`). Olumsuz: kavram sayısı arttı; ajan dört terimi bilmek zorunda. Geri dönüş maliyeti düşük: terim kartları silinir, ADR yerini aldı olarak işaretlenir.
<!-- @end -->
