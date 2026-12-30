---
name: arayuz-metni
description: "Arayüz, tanıtım sayfası, e-posta ve bildirim metnini yazar ya da ayıklar: gereksiz açıklama, küçümseyen anlatım, teknik söz, doğrulanmamış vaat ve diller arası boy farkı temizlenir. Yeni ekran metni, düğme adı, hata mesajı, slogan, SSS ya da çeviri yazılırken; 'anlamsız metin', 'fazla açıklama', 'jargon', 'metinleri düzelt' dendiğinde kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-12-30
  based_on: frontend-design
---

# Arayüz Metni — kısa, doğru ve kullanıcının diliyle yazmak

> Şablon: `templates/skill.md` · Üretim: `scripts/keel.mjs new-skill` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Yeni ekran, düğme, hata, boş durum, bildirim, e-posta ya da tanıtım metni yazılırken
- Kullanıcı bir metni gereksiz, anlaşılmaz, abartılı ya da küçümseyen bulduğunda
- İkinci dil eklenirken veya çeviri uzunluğu yerleşimi kaydırdığında
- Güvenlik, gizlilik, fiyat ya da kapsam hakkında söz verilirken
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Metnin geçtiği ekran ve kişinin o anda yapacağı iş
- Projenin terim listesi (`CONTEXT.md` ya da sözlük) ve hedef diller
- Vaadin dayanağı: kod, karar kaydı ya da ürün sahibinin sözü
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Metnin işini bir cümleyle söyle: ne olduğunu mu bildiriyor, seçim mi istiyor, engel mi açıklıyor. İşi yoksa metni sil.
2. Başlık, ikon ya da düğme zaten söylüyorsa açıklama yazma. Temel bilgisayar bilgisi anlatma; uyarıyı yalnız geri alınamayan iş, para ve güvenlikte bırak.
3. Düğmeye yalnız eylemi yaz ("Çıkış", "Kaydet"). Akış boyunca aynı eylemin adı değişmez; sonuç bildirimi aynı fiili kullanır.
4. Kişinin sözcüğünü seç. İç ad, protokol, kısaltma ve ürünün altyapısında kullanılan teknolojinin adı görünen metne, bildirime ve tanıtıma girmez (rakibe ipucu verir; lisans bildirimi ve kişinin işi için gereken ad dışında); kaçınılmaz terim soru işaretiyle açıklanır.
5. Her cümleyi tek başına oku. Önceki adımı ya da iç kuralı bilmeden anlaşılmıyorsa yeniden yaz.
6. Neyi sunduğunu doğru söyle: başkasının ürününe bağlanma hakkı veriyorsan o ürünü sunuyormuş gibi yazma.
7. Vaadi doğrula. Güvenlik ve gizlilik cümlesinin dayanağını kodda ya da karar kaydında göster; bulamazsan yazma. Uzun açıklamayı Sık sorulanlar'a bağla.
8. Hata metninde ne olduğunu ve ne yapılacağını yaz; suçlama, özür ve kod numarası tek başına yetmez.
9. İki dilde ölç. Uzayan düğme ve menü adını kısalt ya da yerini baştan ayır; dil değişince öğeler oynamaz.
10. Düzelttiğin kalıbın benzerlerini bütün ekranlarda ara ve birlikte düzelt.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Güncellenen çeviri dosyaları (bütün diller aynı adımda)
- Yeni ya da değişen terim varsa projenin sözlüğü
- Doğrulanamayan vaatlerin listesi (`CONTEXT.md` açık sorular)
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Her metnin bir işi var; başlığı tekrar eden açıklama kalmadı
- [ ] Düğme adı ile sonuç bildirimi aynı fiili kullanıyor
- [ ] Bir söz tek anlamda, bir kavram tek sözle geçiyor; başka ürünün menü adı o ürünün güncel yardım sayfasından alındı
- [ ] Görünen metinde iç ad, protokol ya da ajan adı yok
- [ ] Güvenlik, gizlilik ve fiyat cümlelerinin dayanağı var
- [ ] Bütün diller tamam; en dar ve en geniş ekranda taşma ve kayma yok
- [ ] Sık atlanan: yalnız iç kuralı bilenin anladığı cümle ("ikinci cihazda 3. ve 4. adım kalır" gibi)
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Kullanıcıya basit işi ders gibi anlatmak
- Çalışmayan özelliği varmış gibi yazmak; gelecekteki işi "Yakında" etiketsiz göstermek
- Aynı şeye iki ad vermek
- Boşluğu doldurmak için cümle eklemek
- Bir dili düzeltip öbürünü sonraya bırakmak
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
- Ürün arayüzü çalışmalarında kullanıcı düzeltmelerinden çıkan kurallar — hangi metnin silindiği ve neden
- `frontend-design` — kişinin tarafından yazma, etkin çatı ve hata metni ilkeleri
<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
- `skills/frontend-design/SKILL.md`
- `skills/css-core/SKILL.md`
- `.agents/rules/terminology.md`
<!-- @end -->

## 9. Platform & uzak makine
<!-- @id:PLATFORM @required:false -->
- (platform-nötr ya da tek platform)
<!-- @end -->
