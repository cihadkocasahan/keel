---
name: docker-core
description: "Dockerfile ve Docker Compose yazar ve inceler: çok aşamalı derleme, sabit sürümlü taban imaj, katman önbelleği, root olmayan kullanıcı, .dockerignore, sağlık kontrolü ve sırların imaja girmemesi. Konteyner imajı veya Compose servisi değişirken kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-12-12
  based_on: "json-yaml"
---

# Docker Core — küçük ve güvenli imaj

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Dockerfile veya Compose dosyası yazılırken ya da değişirken
- İmaj büyüklüğü, derleme süresi veya konteyner açılış hatası incelenirken
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Uygulamanın derleme ve çalışma komutları, dinlediği port
- Hedef mimari (amd64/arm64) ve çalışacağı ortam
- Gereken ortam değişkenleri ve sırlar (adları, değerleri değil)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Taban imajı sürümüyle sabitle (`node:22-alpine`, `python:3.12-slim`); `latest` kullanma.
2. Çok aşamalı derle: derleme aracı ilk aşamada kalsın, son imaja yalnız çalışma çıktısı girsin.
3. Önbellek için önce bağımlılık dosyalarını kopyala ve kur, sonra kaynak kodu.
4. `.dockerignore` ile `.git`, `node_modules`, `.env`, derleme çıktısını dışarıda tut.
5. Root olmayan kullanıcıyla çalıştır (`USER app`); `HEALTHCHECK` ya da Compose `healthcheck` ekle.
6. Sırrı imaja yazma: çalışma anında ortam değişkeni veya Compose `secrets`; derlemede `--secret`. Sonra `docker build` ve `docker compose config` ile doğrula.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Derlenen imaj ve çalışan konteyner
- Güncel `.dockerignore` ve Compose dosyası
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Taban imaj sürümü sabit
- [ ] Son imajda derleme aracı ve kaynak kod yok
- [ ] Root olmayan kullanıcı
- [ ] İmajda sır yok (`docker history` temiz)
- [ ] Sağlık kontrolü var
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- `ADD` ile uzak URL indirmek (yerine doğrulanmış `curl` + sağlama)
- Her komut için ayrı `RUN` katmanı ve temizlenmeyen paket önbelleği
- Konteyneri `--privileged` ya da Docker soketi bağlı çalıştırmak
- Veritabanı verisini adsız birime bırakmak
<!-- @end -->
