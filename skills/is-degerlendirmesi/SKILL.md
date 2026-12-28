---
name: is-degerlendirmesi
description: "Non-trivial işte (belirsiz kapsam, 3+ dosya, yeni özellik, mimari seçim) işe başlamadan kısa değerlendirme bloğu üretir: kapsam, gereksinim soruları, önerilen plan, riskler, alternatifler ve [ÖNERİ]/[RİSK]/[KARAR] etiketleri. Kullanıcı 'nasıl ilerleyelim', 'plan çıkar', büyük istek geldiğinde ya da agent'ın proaktif yönlendirmesi gerektiğinde kullanılır."
metadata:
  version: 0.1.0
  updated: "2026-12-26"
  based_on: "-"
---

# İş Değerlendirmesi — proaktif yönlendirme

> Amaç: Modelin kendi inisiyatifini zayıf olan oturumlarda bile "gereksinimi çıkar, plan öner, riski söyle" davranışını standartlaştırmak. Blok **advisory**'dir: soruları cevaplamaz, engellemez; kullanıcı düzeltirse yol değişir.

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- İş non-trivial ise: 3+ dosya, yeni özellik, refactor, mimari seçim, belirsiz kapsam
- Kullanıcı "nasıl yapalım", "plan çıkar", "neler gerekir" dediğinde (kesif-gorusmesi'nin ürün kararı versiyonu değil, iş düzeyi değerlendirme)
- Mevcut işe devam ederken "daha iyi bir yol var mı" sorusu doğduğunda
- Küçük tek-dosya düzeltmelerde ve salt-okunur sorularda **kullanılmaz** — blok gürültü olur
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Kullanıcının isteği (olduğu gibi)
- Hızlı keşif: `git status`, ilgili dizin/dosya listesi, `CONTEXT.md`/queue durumu
- Gerektiğinde `keel.mjs queue` — istek mevcut bir işin parçası mı?
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. İsteği tek cümlelik kapsamla yeniden yaz; net değilse `Kapsam: belirsiz` işaretle.
2. Hızlı keşif yap (en fazla ~5 araç çağrısı): etkilenen dosya/dizin, mevcut desen, bağımlılıklar. Uzun araştırma bu aşamada yapılmaz — `repo-research` ayrı iş.
3. Değerlendirme bloğunu aşağıdaki biçimde yaz (kullanıcıya görünen metin, Türkçe):

```text
Değerlendirme:
- Kapsam: net | belirsiz
- Gereksinim soruları: (varsa, tek mesajda — yoksa satırı atla)
- Önerilen plan: 3-5 madde, sıra ve doğrulama komutuyla
- Riskler: (varsa; geri alınamazlık, kırılganlık, bağımlılık)
- Alternatifler: (daha basit/ucuz yol varsa tek satır)
- Etiketler: [ÖNERİ] [RİSK] [KARAR] — yalnız gereken yerde
```

4. `[KARAR]` etiketi yalnız kullanıcıya ait kararlarda (kapsam, öncelik, ürün tercihi, geri alınamaz işlem) kullanılır; `[ÖNERİ]` agent'ın teknik tercihi, `[RİSK]` potansiyel sorun.
5. Kullanıcı düzeltirse sırayı `odak-sira` ile güncelle; onaylarsa planı iş bölümüne geç.
6. Blok yazıldıktan sonra işe devam et — blok onay beklemez; belirsiz kritik noktada tek `[KARAR]` sorusu sorulabilir, gerisi varsayımla ilerler (AGENTS.md §7).
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Kullanıcıya görünen tek değerlendirme bloğu (yukarıdaki biçim)
- Gerekirse `keel.mjs queue` güncellemesi (istek mevcut işe bağlıysa)
- Onaylanan plan → `coding-work-plan`/`plan-to-spec` zincirine girdi olabilir; zorunlu değil
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Blok 10 satırı geçmiyor (kısa tutulur; uzun analiz `repo-research`'e gider)
- [ ] Her risk/öneri tek cümle; genel geçer tavsiye yok
- [ ] `[KARAR]` yalnız kullanıcı kararı için; teknik seçimler `[ÖNERİ]` ile kendim halledilir
- [ ] Küçük işte blok yazılmadı
- [ ] Blok sonrası iş durmadı — uygulamaya geçildi ya da tek `[KARAR]` sorusu soruldu
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Bloku onay kapısı yapmak (kullanıcı cevap vermezse iş durmasın)
- Her küçük istekte blok basmak — eşiği "non-trivial"de tut, yoksa gürültü
- Araştırmayı blok içine taşımak — keşif ~5 çağrı, derin analiz ayrı skill
- Planı kesin söz gibi yazmak — "önerilen", "taslak" dili kullan; kullanıcı değiştirebilir
- Aynı bloğu commit mesajı veya dokümana kopyalamak — tek kaynak sohbet çıktısı
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
- Bu Keel'in kendi birikimi: AGENTS.md §7 (Dur ve sor) + R9 odak disiplini + `odak-sira`/`kesif-gorusmesi` ayrımı (ürün kararı ≠ iş değerlendirmesi)
- Kullanıcı geri bildirimi (2026-12-26): "keel bana 'gereksinim çıkar, plan öner, şunu da ekle' gibi yönlendirme versin" — zayıf inisiyatifli modeller için proaktif katman
<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
- `skills/odak-sira/SKILL.md` — sıra ve öncelik disiplini
- `skills/kesif-gorusmesi/SKILL.md` — ürün/özellik karar görüşmesi (daha ağır, karar günlüklü)
<!-- @profile:full -->
- `skills/coding-work-plan/SKILL.md` — onaylanan planın dilimleme zinciri
<!-- @end-profile -->
<!-- @end -->

## 9. Platform & uzak makine
<!-- @id:PLATFORM @required:false -->
- (platform-nötr ya da tek platform)
<!-- @end -->
