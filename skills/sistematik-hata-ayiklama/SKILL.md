---
name: sistematik-hata-ayiklama
description: "Herhangi bir hata, test kırılması veya beklenmeyen davranışla karşılaşıldığında, çözüm önermeden ÖNCE kullanılır; kök nedeni bulmadan düzeltme yapmayı yasaklar."
metadata:
  version: 1.0.0
  updated: 2026-12-21
  based_on: obra/superpowers systematic-debugging (MIT)
---

# Sistematik Hata Ayıklama

> Şablon: `templates/skill.md` · Kaynak: obra/superpowers `systematic-debugging` (MIT, Jesse Vincent) — Türkçeye uyarlanmış ve Keel formatına dökülmüş sürüm.

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Test kırılması, üretim hatası, beklenmeyen davranış, performans sorunu, derleme hatası, entegrasyon sorunu — her teknik sorun
- Özellikle: zaman baskısı altında (acil durum tahmini kışkırtır), "tek satırlık hızlı düzeltme" bariz görünüyorsa, birden çok düzeltme denendiyse, önceki düzeltme tutmadıysa, sorunu tam anlamadıysan
- Basit göründüğü için atlama: basit hataların da kök nedeni vardır
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Belirti: hata mesajı, stack trace, test çıktısı, yeniden üretme adımları
- Bağlam: son değişiklikler (`git diff`, `git log`), ortam farkları
- Çok bileşenli sistemde: bileşen sınırlarında hangi verinin geçtiği
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
Dört fazı sırayla tamamla; bir sonrakine geçmeden öncekinin başarı ölçütü sağlanmalı.

**Faz 1 — Kök neden araştırması (hiçbir düzeltmeden önce):**
1. Hata mesajlarını dikkatle oku: stack trace'in tamamı, satır numaraları, dosya yolları, hata kodları — çözüm çoğu zaman mesajın içindedir.
2. Tutarlı yeniden üret: adımları birebir yaz, her seferinde oluyor mu? Olmuyorsa tahmin etme, veri topla.
3. Son değişiklikleri kontrol et: `git diff`, yeni bağımlılıklar, yapılandırma, ortam farkları.
4. Çok bileşenli sistemde (CI→derleme→imza, API→servis→DB) bileşen sınırlarına teşhis kaydı koy: her sınırda giren/çıkan veriyi, ortam değişkenlerinin ulaşıp ulaşmadığını, katman durumunu logla; bir kez çalıştırıp NEREDE kırıldığını göster, sonra o bileşeni incele.
5. Veri akışını geriye izle: kötü değer nerede doğuyor? Onu kim çağırdı? Kaynağı bulana kadar yukarı yürü; semptomda değil kaynakta düzelt.

**Faz 2 — Desen analizi:**
1. Çalışan benzer kodu bul (aynı repoda); kırık olanla arasındaki HER farkı listele — "önemsiz" deme.
2. Uygulanan bir desense referans implementasyonu satır satır oku; tam anla, sonra uygula.
3. Bağımlılıkları anla: hangi bileşen, ayar, ortam varsayımı gerekiyor?

**Faz 3 — Hipotez ve test:**
1. Tek hipotez kur, yaz: "Kök neden X çünkü Y" — belirsiz değil, somut.
2. En küçük değişiklikle test et; seferde tek değişken; birden çok şeyi aynı anda düzeltme.
3. Doğrula: olduysa Faz 4; olmadıysa YENİ hipotez — üstüne düzeltme ekleme.
4. Bilmiyorsan "X'i anlamıyorum" de; uydurma, araştır, sor.

**Faz 4 — Uygulama:**
1. Önce başarısız test/vakayı yaz (en basit yeniden üretim; otomatik test varsa onu, yoksa tek seferlik betik) — düzeltmeden ÖNCE olmalı.
2. Tek düzeltme: kök nedeni gider; "bu arada şunu da" yok, paket refactor yok.
3. Doğrula: test geçiyor mu, başka test kırıldı mı, sorun gerçekten çözüldü mü.
4. Tutmadıysa: 3'ten az denemede Faz 1'e dön; **3+ düzeltme başarısızsa dur** — her düzeltme başka yerde yeni belirti üretiyor ve yamalar büyüyorsa sorun mimaridedir; kullanıcıyla mimariyi sorgulamadan 4. düzeltmeye kalkma.

**Kök neden bulunamazsa** (gerçekten çevresel/zamanlama/dış kaynaklıysa): süreci tamamladığını belgeleyip uygun karşılığı uygula (retry, timeout, net hata mesajı) ve izleme/log ekle. Not: "kök neden yok" vakalarının %95'i eksik araştırmadır.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Kök neden açıklaması (neyin, neden bozuk olduğu)
- Mümkünse önce yazılmış başarısız test/vaka
- Tek değişiklikli düzeltme + doğrulama kanıtı (test çıktısı)
- 3+ başarısız denemede mimari sorgu notu (kullanıcıya sunulan bulgular)
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Hata mesajı ve stack trace tamamen okundu
- [ ] Sorun tutarlı yeniden üretildi (veya veri yetersizliği belgelendi)
- [ ] Kök neden Faz 1–3 tamamlanmadan düzeltme önerilmedi
- [ ] Düzeltme tek değişiklik; "acele" ya da "şans" düzeltmesi yok
- [ ] Başarısız test/vaka düzeltmeden önce yazıldı
- [ ] Doğrulama koşuldu: ilgili test geçiyor, başka test kırılmadı
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- "Şimdi hızlı düzelt, sonra araştırırım" — ilk düzeltme deseni belirler, baştan doğru yap
- Birden çok değişikliği aynı anda uygulayıp test etmek (neyin işe yaradığını izole edemezsin)
- Testi "sonra yazarım" demek — doğrulanmamış düzeltme tutmaz
- "Sanırım X'tir" diye veri akışını izlemeden çözüm önermek
- 2+ başarısız denemeden sonra "bir düzeltme daha" — mimari sorun olabilir
- Referans deseni "kabaca uyarlamak" — kısmi anlama hata garantiler
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
1. obra/superpowers `systematic-debugging` (MIT) — dört faz, demir yasa, rasyonalizasyon tablosu
2. Aynı reponun `root-cause-tracing.md`, `defense-in-depth.md`, `condition-based-waiting.md` notları — Faz 1 veri akışı, katmanlı doğrulama, koşul-bekleme teknikleri SKILL.md içine damıtıldı
3. Keel `audit-triage` — verify/kalite kırmızılarına triage; bu skill genel teknik hatalar içindir, ikisi tamamlayıcı
<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
- `skills/audit-triage/SKILL.md` — doğrulama kapısı hataları için
- `skills/test-gudumlu-gelistirme/SKILL.md` — Faz 4'teki başarısız test adımı için
- Kaynak depo: https://github.com/obra/superpowers (MIT)
<!-- @end -->
