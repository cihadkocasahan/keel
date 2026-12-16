---
name: json-yaml
description: "JSON ve YAML yapılandırma dosyası yazar ve inceler: şema doğrulama, tutarlı girinti, YAML tuzakları (norway, tırnaksız sürüm), sırların dışarıda tutulması ve makineyle düzenleme. CI, Docker Compose, uygulama ayarı veya veri dosyası değişirken kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-12-12
  based_on: "(kök skill)"
---

# JSON / YAML — doğru yapılandırma

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Uygulama ayarı, CI iş akışı, Compose veya Kubernetes dosyası değişirken
- JSON/YAML ayrıştırma hatası çözülürken
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Dosyayı okuyan araç ve varsa JSON Schema'sı
- Projenin biçim kuralı (girinti, anahtar sırası, satır sonu)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Dosyayı okuyan aracın şemasını bul; değişikliği şemaya göre yap (JSON'da `$schema`, YAML'da editör şeması).
2. JSON'u elle değil ayrıştırıp yaz (`jq`, `node -e`, Python `json`); yorum ve sondaki virgül JSON'da geçersizdir.
3. YAML'da belirsiz değeri tırnakla: `"no"`, `"on"`, `"1.10"`, `"08"`, saat ve ülke kodları; girinti boşlukla, sekme yok.
4. Sır yazma: değer yerine ortam değişkeni ya da gizli kayıt adı (`${{ secrets.X }}`, `.env` dışarıda).
5. Mevcut girinti, anahtar sırası, satır sonu ve sondaki yeni satırı koru; ilgisiz satırı yeniden biçimleme.
6. Doğrula: `jq . dosya.json`, `yamllint` (kuruluysa) ya da aracın kendi doğrulaması (`docker compose config`).
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Geçerli, şemaya uyan dosya
- Yalnız gerekli satırlarda diff
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Ayrıştırıcı hatasız okuyor
- [ ] Belirsiz YAML değerleri tırnaklı
- [ ] Sır yok
- [ ] Biçim ve satır sonu korunmuş
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- JSON'u metin değiştirme (sed) ile düzenlemek
- YAML çapa/takma adla (`&`, `*`) okunmaz yapı kurmak
- Kilit dosyası (`package-lock.json` vb.) elle düzenlemek
<!-- @end -->
