---
name: markdown-docs
description: "Markdown dokümanı yazar ve düzenler: tek h1, sıralı başlıklar, çalışan bağlantılar, dil etiketli kod blokları, kısa paragraflar ve tablo yerine liste tercihi. README, rehber, ADR veya proje dokümanı yazılırken ya da incelenirken kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-12-12
  based_on: "docs-sync"
---

# Markdown Docs — okunur proje dokümanı

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- README, kurulum rehberi, ADR veya teknik not yazılırken
- Doküman incelenirken ya da yeniden düzenlenirken
- Kod değişikliği dokümana işlenirken (`docs-sync` ile birlikte)
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Okur ve amaç (kullanıcı, geliştirici, ajan)
- Projenin doküman düzeni ve dil tercihi
- Varsa doküman sitesi aracı (MkDocs vb.) ve markdownlint ayarı
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. İlk satır tek `#` başlık; altında bir iki cümleyle ne ve kimin için.
2. Başlıklar seviye atlamadan iner; her bölüm tek konu.
3. Komut ve kod, dil etiketli kod bloğunda (ör. bash, json); kopyala-çalıştır olacak biçimde, çıktıyı ayrı blokta.
4. Bağlantılar göreli ve çalışır olsun; bağlantı metni anlamlı ("buraya tıkla" değil).
5. Adımlar numaralı liste, seçenekler madde; geniş tabloyu yalnız gerçekten karşılaştırma varsa kullan.
6. Kontrol: projenin doküman denetimi (`keel.mjs doc-check`), varsa `markdownlint`; bağlantıları ve kod örneklerini dene.
7. Proje README'si serbest yazılmaz: kanonik `README.md` İngilizcedir (`keel.mjs ask readme` → `fill readme`); ek dil opsiyoneldir — ajan kitleden dili kendisi seçer (TR için `ask readme-tr` → `fill readme-tr`), kullanıcıya yalnız hedef Keel'le/dil belirsizse sorar. Zorunlu başlıklar şablonda sabittir, opsiyonel bölümler içerik varsa ajan doldurur.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Güncel `.md` dosyası
- Kırık bağlantısı olmayan, komutları çalışan doküman
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Tek `h1`, sıralı başlıklar
- [ ] Kod blokları dil etiketli
- [ ] Bağlantılar çalışıyor
- [ ] Sır, kişisel bilgi veya iç adres yok
- [ ] Doküman kodla aynı adımda güncellendi
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Kodla çelişen eski talimatı bırakmak
- Uzun paragrafa komut gömmek
- Aynı bilgiyi iki dosyada tutmak (birinden diğerine bağla)
- HTML ile görünüm zorlamak
<!-- @end -->
