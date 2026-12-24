---
name: api-tasarimi
description: "REST/GraphQL uçları, modül sınırları, tip kontratları veya ön yüz-arka yüz sınırı tasarlanırken kullanılır; yanlış kullanımı zorlaştıran kararlı arayüzler kurar."
metadata:
  version: 1.0.0
  updated: 2026-12-21
  based_on: addyosmani/agent-skills api-and-interface-design (MIT)
---

# API ve Arayüz Tasarımı

> Şablon: `templates/skill.md` · Kaynak: addyosmani/agent-skills `api-and-interface-design` (MIT, Addy Osmani) — Türkçeye uyarlanmış ve Keel formatına dökülmüş sürüm.

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Yeni API endpoint'leri tasarlanırken
- Takımlar/modüller arası sınır ve kontrat tanımlarken
- Bileşen prop arayüzleri oluştururken
- API şeklini belirleyen veritabanı şeması kurulurken
- Mevcut public arayüzü değiştirirken
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Arayüzün tüketicileri ve kullanım senaryoları
- Mevcut kontratlar (varsa) ve kırılma toleransı
- Domain modeli / varlıklar
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
**Temel ilkeler:**

- **Hyrum Yasası:** Yeterli sayıda kullanıcı olduğunda, sistemin gözlemlenebilir TÜM davranışlarına biri bağımlı olur — belgelenmemiş tuhaflıklar, hata metni, zamanlama, sıralama dahil. Tasarım sonucu: her public davranış potansiyel taahhüttür; implementasyon detayını sızdırma; kullanıcının görebildiğine bağımlı olacağını varsay; deprecated'ı tasarım anında planla; testler tek başına yetmez.
- **Tek-Sürüm Kuralı:** aynı bağımlılık/API'nin birden çok sürümünü tüketiciye dayatma; mümkünse genişlet, çatallanma.

**Altı prensip:**
1. **Önce kontrat:** arayüzü implemente etmeden önce tanımla — kontrat spec'tir, implementasyon onu izler.
2. **Tutarlı hata semantiği:** tek strateji her yerde — REST'te HTTP kodu + tek hata şekli (`{ error: { code, message, details? } }`); eşleme: 400 geçersiz veri, 401 auth yok, 403 yetki yok, 404 yok, 409 çakışma, 422 semantik geçersiz, 500 sunucu (iç detay asla). Karıştırma: kimi throw, kimi null, kimi `{error}` dönerse tüketici tahmin edemez.
3. **Sınırda doğrula, içeride güven:** doğrulama yalnız sistem kenarında (route handler, form, üçüncü parti yanıt parse — HER ZAMAN güvenilmez say, env yükleme). Ortak tip kontratı olan iç fonksiyonlar arasında ve kendi DB'nden gelen veride doğrulama YOK.
4. **Değiştirmek yerine ekle:** mevcut alanı kırma; yeni alanı opsiyonel ekle. `PATCH` ile kısmi güncelleme.
5. **Tahmin edilebilir adlandırma:** REST çoğul isim, fiil yok (`GET /api/tasks`); query param camelCase; response alanları camelCase; boolean `is/has/can` öneki; enum UPPER_SNAKE.
6. **Idempotency-Key'i gerçekten uygula:** anahtar kabul etmek kontrat, karşılamak implementasyondur. Anahtar niyetten türetilir (denemeden değil): client bir kez üretip retry'da aynı kullanır ya da değişmez kimlikten türetilir (`charge:v1:${orderId}`) — asla `randomUUID()`/timestamp/deneme başına yeni değer. Atomik claim: check-then-act race'dir; unique constraint kazananı seçsin. Aynı anahtar + farklı gövde → yüksek sesle 422. Uçuş-halindeki duplicate için bilinçli strateji seç (409 / sınırlı bekleme / 202+status URL) — "takıldı gibi" diye ikinciyi geçirme. Her çağrının üç sonucu var: başarı, hata, BİLİNMEYEN (timeout ≠ uygulanmadı) — niyeti çağrıdan önce kaydet. Retention'ı en uzun retry zincirine göre ayarla (DLQ replay + dispute penceresi dahil).

**REST desenleri:** listeleme `GET /api/tasks` (filtre query param), oluşturma `POST`, tekil `GET /:id`, kısmi güncelleme `PATCH`, silme `DELETE`; alt kaynak `/api/tasks/:id/comments`; sayfalama `?page&pageSize` + `pagination` bloğu; filtre `?status=&assignee=`; liste uçlarında sayfalama zorunlu.

**Tip desenleri (TS örneği, ilke evrensel):** varyantlar için discriminated union (`{type:'pending'}|{type:'in_progress',assignee,...}` → type narrowing); Input/Output ayrımı (client ne verir vs sistem ne döner — sunucu-üretimli alanlar output'ta); ID'ler için branded type (`TaskId`/`UserId` karışmaz).
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Tanımlanmış kontrat: tipli input/output şemaları + tek hata formatı
- Adlandırma ve davranış kuralları (hata kodları, sayfalama şekli, idempotency politikası)
- Değişiklikte geriye uyumluluk kararı (ekleme/opsiyonel alan)
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Her uç tipli input/output şemasına sahip; dokümantasyon/tipler implementasyonla birlikte commit'lendi
- [ ] Hata yanıtları tek format; durum kodu eşlemesi tutarlı
- [ ] Doğrulama yalnız sınırda; üçüncü parti yanıtlar doğrulanıyor
- [ ] Liste uçları sayfalı; yeni alanlar eklemeli+opsiyonel
- [ ] State değiştiren uçlar idempotency-key'i uyguluyor ya da retry-güvensiz olarak belgelenmiş
- [ ] Anahtar atomik claim + unique constraint; farklı gövdeyle tekrar kullanım hata veriyor
- [ ] Retention, en uzun retry yolundan uzun
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- "Dokümantasyonu sonra yazarız" — tipler dokümantasyondur; önce tanımla
- "Şimdilik sayfalama gerekmez" — 100+ öğede gerekecek; baştan koy
- "PUT yeter, PATCH karmaşık" — PUT her seferinde tam nesne ister; istemci PATCH ister
- "Versiyonlamayı gerekince yaparız" — versiyonsuz kırılma tüketiciyi kırar; baştan genişletilebilir tasarla
- "Kimse belgelenmemiş davranışı kullanmaz" — Hyrum Yasası: gözlemlenebilir her şey taahhüttür
- "İki sürümü birlikte taşırız" — bakım maliyetini katlar, elmas bağımlılık sorunu yaratır
- "Idempotency-Key header'ını kabul etmek yeter" — anahtarı saklamadan kabul kâğıt üstünde güvencedir
- "Kuyruk exactly-once garantiler" — consumer crash'inde broker ack ile yan etki tek transaction'da değildir; at-least-once + idempotent işle tasarla
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
1. addyosmani/agent-skills `api-and-interface-design` (MIT) — Hyrum/tek-sürüm, idempotency uygulama detayları, REST/TS desenleri
2. Keel `guvenlik-sikilastirma` — sınırda doğrulama ve SSRF kontrolleri
3. Keel `spec-to-slices` / `plan-to-spec` — kontratın dilim zincirine oturması
<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
- `skills/guvenlik-sikilastirma/SKILL.md` — sınır doğrulama detayı
- Arayüz kararları iş planı/spec sürecine `specs/` altında işlenir
- Kaynak depo: https://github.com/addyosmani/agent-skills (MIT)
<!-- @end -->
