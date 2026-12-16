---
name: html-core
description: "HTML sayfası ve şablonu yazar ve inceler: anlamsal etiketler, erişilebilir formlar, başlık sırası, meta ve performans temelleri. Statik sayfa, e-posta dışı web şablonu veya sunucu tarafı HTML yazılırken ya da incelenirken kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-12-12
  based_on: "(kök skill)"
---

# HTML Core — anlamsal ve erişilebilir işaretleme

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Yeni sayfa veya şablon yazılırken
- Erişilebilirlik ya da SEO denetimi yapılırken
- Başka çatıdaki bileşenin ürettiği HTML incelenirken
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Sayfanın amacı ve içerik yapısı
- Şablon motoru (düz HTML, Jinja, Razor, JSX vb.)
- Hedef tarayıcılar ve dil (`lang`)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. İskelet: `<!doctype html>`, `<html lang="…">`, `<meta charset="utf-8">`, `<meta name="viewport" content="width=device-width, initial-scale=1">`, anlamlı `<title>`.
2. Yapıyı anlamsal etiketlerle kur: `header`, `nav`, `main` (sayfada bir tane), `article`, `section`, `footer`.
3. Başlıklar sırayla iner (`h1` bir tane, seviye atlamadan).
4. Formlar: her alana `label for`, doğru `type` (`email`, `number`, `date`), `required`/`autocomplete`; hata mesajı alanla ilişkili.
5. Görsellere anlamlı `alt` (süs görselde boş `alt=""`), boyut (`width`/`height`) ve gerekiyorsa `loading="lazy"`.
6. Doğrula: W3C doğrulayıcı ya da projenin linter'ı; klavyeyle sekme sırasını elle dene.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Geçerli, anlamsal HTML
- Erişilebilirlik notu (atlanan veya bilinçli istisna varsa)
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] `lang`, `charset`, `viewport`, `title` var
- [ ] Tek `main`, sıralı başlıklar
- [ ] Her form alanının etiketi var
- [ ] Görsellerin `alt` metni var
- [ ] Satır içi stil ve satır içi olay işleyicisi (`onclick=`) yok
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Düzen için tablo kullanmak
- Tıklanabilir öğeyi `div`/`span` ile yapmak
- Rengi tek bilgi kanalı yapmak
- Kullanıcı girdisini kaçışsız şablona basmak
<!-- @end -->
