---
name: css-core
description: "CSS yazar ve inceler: tasarım değişkenleri, mobil önce düzen (flex/grid), özgüllüğü düşük seçiciler, erişilebilir renk ve odak, açık/koyu tema. Stil dosyası, tema veya duyarlı düzen yazılırken ya da incelenirken kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-12-12
  based_on: "(kök skill)"
---

# CSS Core — sürdürülebilir stil

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Yeni stil dosyası, tema veya bileşen stili yazılırken
- Duyarlı düzen veya taşma sorunu çözülürken
- Stil PR'ı incelenirken
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Projenin stil yöntemi: düz CSS, SCSS, CSS modülü, Tailwind veya CSS-in-JS
- Varsa tasarım değişkenleri (renk, boşluk, yazı ölçeği) ve kırılım noktaları
- Desteklenen tarayıcılar
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Renk, boşluk, yarıçap ve yazı ölçeğini değişken olarak tanımla (`:root { --color-bg: … }`); sabit değeri tekrar yazma.
2. Mobil önce yaz; genişledikçe `@media (min-width: …)` ekle. Tek eksende `flex`, iki eksende `grid`.
3. Seçicileri düşük özgüllükte tut (tek sınıf); kimlik seçici ve `!important` kullanma.
4. Tema: açık/koyu değerleri değişkenlerde topla, `prefers-color-scheme` ya da tema sınıfıyla değiştir.
5. Erişilebilirlik: metin/arka plan kontrastı en az 4.5:1, görünür `:focus-visible`, `prefers-reduced-motion` ile animasyonu azalt.
6. Birim: yazı için `rem`, yerleşim için `%`/`fr`/`min()`/`clamp()`; sabit `px` genişlikten kaçın. Projede stylelint varsa çalıştır.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Değişen stil dosyaları
- Dar ve geniş ekranda kontrol edilmiş görünüm
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Yeni sabit renk yok, değişken kullanılıyor
- [ ] `!important` ve kimlik seçici yok
- [ ] 320 px genişlikte yatay taşma yok
- [ ] Odak görünür, kontrast yeterli
- [ ] Koyu temada okunur
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Sihirli sayılarla konumlandırmak (`top: 37px`)
- Odak halkasını `outline: none` ile kaldırıp yerine bir şey koymamak
- Genel seçiciyle (`div > span`) bileşen dışını etkilemek
- Kullanılmayan stili silmeden yığmak
<!-- @end -->
