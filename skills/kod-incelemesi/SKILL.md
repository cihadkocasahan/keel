---
name: kod-incelemesi
description: "Herhangi bir değişikliği merge etmeden önce, kendi/başka ajan/insan yazımı fark etmez; doğruluk, okunabilirlik, mimari, güvenlik ve performans eksenlerinde çok boyutlu kod incelemesi yapar."
metadata:
  version: 1.0.0
  updated: 2026-12-21
  based_on: addyosmani/agent-skills code-review-and-quality (MIT)
---

# Kod İncelemesi ve Kalite

> Şablon: `templates/skill.md` · Kaynak: addyosmani/agent-skills `code-review-and-quality` (MIT, Addy Osmani) — Türkçeye uyarlanmış ve Keel formatına dökülmüş sürüm.

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Herhangi bir PR/değişiklik merge edilmeden önce — istisna yok
- Özellik implementasyonu bittikten sonra
- Başka bir ajan/modelin ürettiği kodu değerlendirmek gerektiğinde
- Mevcut kodu refactor ederken
- Herhangi bir hata düzeltmesinden sonra (düzeltmeyi VE regresyon testini birlikte incele)
- Diff veya PR inline yapıştırıldığında — "hızlı bakarım" dese bile
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- İncelenecek değişiklik: diff/PR + neyi başarması gerektiği (spec, görev, hata raporu)
- Reponun standartları: AGENTS.md, `.agents/rules/`, mevcut konvansiyonlar
- Doğrulama kanıtı: hangi testler koşuldu, build geçti mi
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
**Onay standardı:** Değişiklik genel kod sağlığını kesinlikle iyileştiriyorsa onayla — mükemmel olması gerekmez. "Ben olsam farklı yazardım" diye bloklama; repo konvansiyonlarına uyuyorsa ve iyileştiriyorsa onayla.

**Beş eksen — her inceleme beşini de değerlendirir:**
1. **Doğruluk:** spec'e uyuyor mu; edge-case'ler (null, boş, sınır) ve hata yolları ele alınmış mı; testler doğru şeyi mi test ediyor; off-by-one, race condition var mı?
2. **Okunabilirlik/Sadelik:** başkası yazar açıklamadan anlar mı; isimler açıklayıcı mı; iç içe ternary/derin callback yok mu; 1000 satır yerine 100 satırla olur mu; soyutlama karmaşıklığı hak ediyor mu (3. kullanım öncesi genelleme yapma); alakasız akışa yamalı koşul eklenmesi tasarım kokusudur — kendi helper/state/policy'sine taşı; aynı şekle tekrar koşullar eksik model/dispatcher işaretidir.
3. **Mimari:** mevcut desenlere uyuyor mu; modül sınırları temiz mi; paylaşılması gereken tekrar var mı; bağımlılık yönü doğru mu (döngüsel yok); refactor karmaşıklığı azaltıyor mu yoksa başka yere mi taşıyor — okuyucunun tutması gereken kavram sayısı azaldı mı; özellik mantığı shared modüle sızıyor mu; tip sınırları açık mı (gereksiz `any`/cast/sessiz fallback şüpheli).
4. **Güvenlik:** girdi doğrulanıyor mu; secret kodda/logda/VCS'te yok mu; auth kontrolü var mı; SQL parametreli mi; XSS'e karşı çıktı encode mu; dış kaynak verisi güvenilmez mi.
5. **Performans:** N+1, sınırsız döngü/fetch, async olması gereken senkron iş, UI'da gereksiz re-render, sayfalama eksikliği, sıcak yolda büyük nesne.

**İnceleme süreci:**
1. **Bağlamı anla:** bu değişiklik neyi, neden yapıyor; hangi spec'i karşılıyor.
2. **Önce testleri incele:** davranışı mı yoksa implementasyonu mu test ediyor; edge-case var mı; isimler açıklayıcı mı. Deneyle doğrula: eklenen bir koşulu ters çevir (negasyonu kaldır, `&&`↔`||`), paketi koş, dosyayı geri yükle — yeşil kalan mutasyon bulgudur, eksik testin adını ver.
3. **Implementasyonu beş eksenle gez.**
4. **Bulguları kategorize et:** her bulguyu bildirmeden önce çağıranlar/guard'lar/testlerle çürütmeyi dene; tabanda zaten var olan kusuru regresyondan ayır; sıfır bulgu geçerli sonuçtur, bulgu uydurma. Önem sırasına göre yaz: doğruluk+güvenlik önce, yapısal gerileme sonra, kozmetik en son. Az ama yüksek inançlı yorum > uzun liste. Etiketler: *(öneksiz)* = merge öncesi zorunlu; **Critical:** = merge'i bloklar; **Nit:** = opsiyonel; **Optional/Consider:** = öneri; **FYI** = bilgi.
5. **Doğrulamayı doğrula:** hangi testler koşuldu, build geçti mi, elle doğrulama var mı; checkout temiz ve incelenen ref'te mi (`git status --short` boş, HEAD = PR head) — kirli çalışma ağacından kanıt alma.

**Yapısal çare öner:** "karmaşık" demek yetmez; adlandırılmış yeniden yapılandırma öner (koşul zinciri → tipli model/dispatcher, duplicate dalları tek akışa indirgeme, orkestrasyon↔iş mantığını ayırma, canonical helper'ı kullanma, pass-through wrapper silme, yardımcı çıkarma/dosya bölme). Karmaşıklığı dağıtan değil azaltan çareyi seç.

**Değişiklik boyutu:** ~100 satır iyi, ~300 tek mantıksal değişiklikse kabul, ~1000 → böl. Dosya boyutuna da bak (~1000 toplam satır sinyal, sert sınır değil): şişen dosyada önce parçala. Refactor ile özellik işini AYRI gönder; dev bağımlılığını tek tek yükselt.

**Bağımlılık disiplini:** yeni bağımlılık öncesi mevcut stack çözemez mi, boyut, bakım, `npm audit`, lisans; yükseltme changelog okunarak, paket başına ayrı, testlerle, lockfile diff'i incelenerek yapılır.

**Ölü kod hijyeni:** refactor sonrası yetim kodu listele ve silmeden ÖNCE sor.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Beş eksenli bulgu listesi (önem sıralı, etiketli)
- Her Required/Critical bulgu için adlandırılmış yapısal çare önerisi
- Hüküm: Onayla / Değişiklik iste — gerekçesiyle
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Bağlam ve spec anlaşıldı; değişikliğin amacını tek cümlede söyleyebiliyorum
- [ ] Testler önce incelendi; mutasyon deneyi yapıldı (varsa)
- [ ] Beş eksenin hepsi değerlendirildi
- [ ] Bulgular önem sıralı ve etiketli; bulgu uydurulmadı
- [ ] Doğrulama hikâyesi kontrol edildi; checkout'un temiz ve doğru ref'te olduğu teyit edildi
- [ ] Bağımlılık değişikliği varsa changelog + lockfile diff'i incelendi
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Kanıtsız "LGTM" — inceleme yapılmadığını belli eder
- Gerçek sorunu "küçük endişe" diye yumuşatmak
- "Sonra temizlerim" kabul etmek — sonra hiç gelmez; merge öncesi şart koş
- Yalnız testlerin geçtiğine bakıp diğer eksenleri atlamak
- Refactor'ın karmaşıklığı azaltmadığını, sadece taşıdığını görmezden gelmek
- Toplu "bump deps" PR'ını changelog'suz ve paketsiz izole onaylamak
- Yazarın tamamlamasına izin verip incelemeyi özensiz yapmak (hızlı geri bildirim > hızlı onay)
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
1. addyosmani/agent-skills `code-review-and-quality` (MIT) — beş eksen, etiket şeması, mutasyon deneyi, bağımlılık disiplini, rasyonalizasyon tablosu
2. Keel `quality-review` — Keel/araç katmanına özgü denetim; bu skill genel kod incelemesidir, ikisi tamamlayıcı
3. Keel `checkpoint-commit` + `dal-stratejisi` — inceleme çıktısının işlendiği akış
<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
- `skills/quality-review/SKILL.md` — Keel kalite denetimi
- `skills/guvenlik-sikilastirma/SKILL.md` — güvenlik ekseninin ayrıntısı
- Kaynak depo: https://github.com/addyosmani/agent-skills (MIT)
<!-- @end -->
