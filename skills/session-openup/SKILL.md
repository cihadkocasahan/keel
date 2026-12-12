---
name: session-openup
description: "Her oturumun başında çalışır: sözleşmeyi, canlı durumu ve son devri okur; doğrulamayı ölçer; hangi katmanda ne yapılacağını dört satırlık açılış raporuna indirir. 'Nerede kaldık', 'bugün ne yapıyoruz' sorusunda veya devir teslimden sonra kullanılır."
version: 0.1.0
updated: 2026-11-15
based_on: kit-yonetimi
---

# Session Openup — oturum açılış ritüeli

> Şablon: `templates/skill.md` · Üretim: `scripts/new-skill.ps1` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Her oturum açılışında, ilk eylem olarak
- Başka bir ajandan devir teslim (handoff) alındığında
- "Nerede kaldık / bugün ne yapıyoruz" sorusu geldiğinde
- Dünkü işin yarıda kaldığından şüphelenildiğinde
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `AGENTS.md` (sözleşme)
- `CONTEXT.md` (canlı durum) — yoksa bu bir FAIL'dir, önce oluştur
- `.agents/claims.md` (paralel oturum sahiplenmeleri, varsa)
- `.agents/adapters/README.md` (kayıtlı runtime adaptörleri, varsa)
- `docs/handoff.md` (varsa son devir)
- `.agents/VERSION` + `agent.config.json` (künye)
- Çalışma dizini: kit kökü / proje / kit kopyası
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. `AGENTS.md` §1 okuma sırasını uygula: bu skill → `kit-yonetimi` → `CONTEXT.md` → `.agents/workflows/lifecycle.md`. Hızlı özet için `node scripts/kit.mjs open` çalıştır; `.agents/claims.md` ve `.agents/adapters/README.md` dosyalarını kontrol et. Kendi runtime'ın için özel ihtiyaç varsa adaptör tablosuna işle.
2. `.agents/kit-alignment.json` varsa Git durumuyla karşılaştır. Açık kit farklarını koru ve orkestrasyon dosyasındaki commit kuralını uygula. Başlangıç ölçümü al: `.\scripts\verify.ps1`. FAIL varsa yeni işe başlama; "başlangıç kırmızı" olarak raporla ve önce onu düzelt.
3. `CONTEXT.md` → "Şu an neredeyiz" + "Sıradaki adım" + "Açık sorular" bölümlerini oku; tek cümleye indir. Bayatsa (aşama uyuşmuyor) önce `CONTEXT.md`'yi düzelt.
4. İşe özel devir kimliği verildiyse `node scripts/kit.mjs context open --handoff-id <kimlik>` ile kaydı oku ve orkestrasyon kurallarındaki devralmayı uygula. Proje geneli açılışında `docs/handoff.md` dosyasını oku. Araç seçimi için `.agents/workflows/orchestration.md` ve varsa `tools/README.md` dosyasını kontrol et.
5. Katmanı ve sürümü doğrula: `agent.config.json` → `kind` (kit/project) ve `kitVersion` = `.agents/VERSION`.
6. Açılış raporunu yaz (dört satır):
   `Bugün:` tek cümle · `Katman:` designer|kit|proje · `Etkilenecek dosyalar:` 1-3 yol · `İlk komut:` kopyala-çalıştır
7. Riskleri ekle: açık sorular, kırmızı verify, süresi geçmiş künye. Yoksa "risk yok" yaz.
8. Onay beklemeden devam et — açılış adımı yalnızca rapor üretir, dosya değiştirmez.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Dört satırlık açılış raporu (Bugün / Katman / Etkilenecek dosyalar / İlk komut) + risk listesi
- Gerekiyorsa `CONTEXT.md` tazeliği düzeltmesi (yalnızca aşama uyuşmuyorsa)
- Başka dosya değişmez
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] `verify.ps1` çalıştırıldı ve sonucu raporlandı
- [ ] `CONTEXT.md` + `docs/handoff.md` okundu (yoksa not edildi)
- [ ] Katman ve künye sürümü doğrulandı
- [ ] "İlk komut" kopyala-çalıştır biçiminde yazıldı
- [ ] Açık sorular listelendi
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- `verify` çalıştırmadan işe başlamak
- `CONTEXT.md`'yi okumadan plan yapmak
- "Nerede kaldık" sorusuna tahminle cevap vermek (handoff/CHANGELOG'a bakmadan)
- Açılışta kod veya şablon değiştirmek (açılış adımı salt-okunur)
- Dört satırlık rapor yerine paragraf yazmak
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
- Bu kitin akışı: `.agents/workflows/lifecycle.md` §1 openup + `docs/handoff.md` şablonu
- Anthropic SKILL.md standardı — https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview — "ne zaman kullanılır" alanının tetikleyici olarak kullanımı
- agent-conventions kiti (bu makinede kurulu `session-openup` skill'i) — AGENTS.md + CONTEXT.md okuma sırası fikri
<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
- `.agents/workflows/lifecycle.md`
- `skills/kit-yonetimi/SKILL.md`
- `templates/handoff.md`
<!-- @end -->
