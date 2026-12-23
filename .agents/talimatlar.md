# Talimat defteri

> Kullanıcı talimatlarının niyet kaydı. Ajan işe başlamadan önce her talimatı buraya yazar: söylenen, anlaşılan, plan ve bitti ölçütü (`kit.mjs talimat add`).
> İş bitince kayda sonuç ve kanıt eklenir (`talimat done`). Commit ve CHANGELOG satırı kimliği (`T-YYYYMMDD-NN`) taşır.
> Söylenen alanı kullanıcının sözünün niyet aktarımıdır (kelime kelime alıntı değil); sır, token, parola ve kişisel yol yazılmaz.

## T-20261223-28 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** Evet, sürümü çıkar
- **Anlaşılan:** v0.50.0 çıksın: develop GitHub'a gitsin, testler yeşilse master'a birleşip etiketlensin
- **Plan:** son düzeltmelerin incelemesi, numara, ekosistem kaydı, sprint 006, CI, sprint close
- **Bitti ölçütü:** v0.50.0 etiketi iki uzak depoda, CI yeşil
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 13:10
- **Sonuç:** v0.50.0 çıktı: master ve etiket iki uzak depoda
- **Kanıt:** sprint 006; CI 51307586646, 51310596589; f0b4b7b

## T-20261223-29 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** niye giriş yapmıyorsun apimiz de olmsı gerek; ok mi
- **Anlaşılan:** Düşen GitHub testinin günlüğünü oku, nedenini bul ve düzelt
- **Düzeltme:** 2026-12-23: yeniden açıldı — tam testte eski commit'i sorma beklentisi bozuldu; başlangıç anı saniye sınırına taşındı (önceki durum: bitti, Neden bulundu ve düzeltildi; kanıt: tests/adim.test.mjs; GitHub iş 158492608561)
- **Plan:** gh ile günlük, beforeSince, sınır anı testi
- **Bitti ölçütü:** Test eski kodda kırmızı, yenide yeşil
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 14:09
- **Sonuç:** Neden bulundu, iki yönlü düzeltildi
- **Kanıt:** tests/adim.test.mjs, tests/is-birimi.test.mjs

## T-20261223-30 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** GitHub'da düşen test neden düştü, düzelt
- **Anlaşılan:** Tam test, full profilin Keel'in kendi kayıtlarını kopyaladığını gösterdi; kopyalanmasın, eski ürünler temizlensin
- **Plan:** payload local listesi, upgrade retire kuralı, test
- **Bitti ölçütü:** Yeni full projede Keel kaydı yok; ürünün yazdığı kayıt yükseltmede kalıyor
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 14:49
- **Sonuç:** Kayıtlar kopyalanmıyor, eski ürün temizleniyor
- **Kanıt:** 16a9c21; tests/init-full.test.mjs

## T-20261223-31 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** readme de bir kısım var birbirine girmiş; sc falan da al bence readme de olsun; deneme ve demo html var ondan da al
- **Anlaşılan:** README şemasındaki binişme düzelsin, gerçek çıktı görüntüleri eklensin; demo HTML'in hangisi olduğu sorulacak
- **Plan:** mermaid yerine SVG, deneme projesinden iki çıktı
- **Bitti ölçütü:** Şema ve görüntüler iki README'de de düzgün
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 14:52
- **Sonuç:** Şema ve görüntüler iki README'de; demo HTML'in yeri kullanıcıya soruldu
- **Kanıt:** d5e368e

## T-20261223-32 · açık

- **Tarih:** 2026-12-23
- **Söylenen:** Evet, sürümü çıkar
- **Anlaşılan:** v0.50.1 çıksın: develop gönderilsin, testler yeşilse master'a birleşip etiketlensin
- **Plan:** inceleme, numara, sprint 007, CI, sprint close
- **Bitti ölçütü:** v0.50.1 etiketi iki uzak depoda, CI yeşil
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 15:22
