---
name: saas-urun-akislari
description: "Çok müşterili bir hizmetin (SaaS) müşteri paneli ve yönetim paneli akışlarını eksiksiz kurar: roller, liste süzme ve etiketleme, hedefli duyuru, deneme süresi, onaylı hata raporu, destek erişimi, cihaz ya da üye ayrılışı ve hesap kapatma. Yönetim paneli, müşteri listesi, duyuru, rol, abonelik ya da kaldırma akışı tasarlanır veya yazılırken kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-12-30
  based_on: arayuz-metni, guvenlik-sikilastirma
---

# SaaS Ürün Akışları — hesap, yönetim ve ayrılış

> Şablon: `templates/skill.md` · Üretim: `scripts/keel.mjs new-skill` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Müşteri paneli ya da yönetim paneli tasarlanırken veya eksikleri aranırken
- Liste, süzgeç, etiket, toplu işlem ve kayıtlı görünüm istenirken
- Duyuru, pencere, e-posta gibi hedefli iletişim kurulurken
- Üye, cihaz, bağlı uygulama, paket ya da hesap sona ererken
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Kullanıcı tipleri: hesap sahibi, kurum rolleri, süreli konuk, hizmetin kendi ekibi
- Paketler, sınırlar ve ücretsiz kullanım süresi
- Hangi verinin tutulduğu ve tutulmadığı (karar kaydı)
- Arka uçta bugün var olan işlemler
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Yaşam döngüsünü çıkar: tanıma, üyelik, ilk kurulum, günlük kullanım, sınıra gelme, ödeme sorunu, ayrılış. Her durumda kişinin ne gördüğünü ve sonraki adımını yaz.
2. Rolleri yetki tablosuna dök. En az yetkiyi varsayılan yap; hizmet ekibinin rolleri müşteri rollerinden ayrıdır.
3. Hizmet ekibi müşterinin içeriğini görmez; yalnız durum ve hesap bilgisi görünür. Erişim müşterinin izniyle, süreli ve kayıtlı açılır.
4. Her büyüyen listeye arama, süzgeç, sıralama, sonuç sayısı ve süzgeçleri temizleme koy. Sık kullanılan süzgeç birleşimi adla kaydedilir. Etiket elle verilen anlamdır; sistemin bildiği durum süzgeçtir, etikete kopyalanmaz.
5. Toplu işlemde seçim sayısını göster; seçim çubuğu listeyi oynatmaz. Süzgeç değişince görünmeyen seçim bırakılmaz.
6. Gruplama sürükle bırakla yapılıyorsa aynı iş düğmeyle de yapılabilsin. Grup erişim belirliyorsa ve taşıma erişimi genişletiyorsa önce sor, kime açılacağını yaz.
7. Duyuruda hedef, koşul, yer, başlangıç, bitiş ve sıklık seçilir; yayımlamadan önce kaç kişiye uyduğu görünür. Pencere yalnız önemli haber içindir, aynı anda tek çıkar, kişi başına sınırı vardır. Kampanya e-postası yalnız izin verene gider ve ayrılma bağlantısı taşır.
8. Sonucu sayıyla göster: gördü, kapattı, düğmeye bastı. Kişi listesini yalnız onay istenen duyuruda (sözleşme, güvenlik) tut.
9. Hata raporunu göndermeden önce içeriğini göster ve onay al; yönetimde aynı hatalar birleşir, sürüm ve etkilenen sayısı görünür.
10. Ayrılış akışını üç başlıkla kur: ne kapanır, ne kalır, kişiye ne düşer. Nedeni sor; satış, kayıp ve taşıma farklı adımlar ister.
11. Uzaktaki uç çevrimdışıysa erişimi sunucuda hemen kapat, uçtaki temizliği ilk bağlanışa bırak ve bekleyen durumu göster.
12. Kurumdan ayrılan üyenin işleri birine devredilir; tek sahip devretmeden ayrılamaz. Paket bitince veri silinmez, sınırı aşan kısım bekler.
    Hesap silinirken sıra: yeni iş durur, erişim veren anahtarlar iptal edilir, uçlar kesilir, oturumlar en son kapanır. Kimlik önce doğrulanır, hesap geri alınabilir bir süre bekler, sonra kalıcı silinir.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Rol ve yetki tablosu, yaşam döngüsü ve ayrılış durumları
- Müşteri ve yönetim ekranları (dolu, boş, süren, hatalı, yetkisiz)
- Arka uçta karşılığı olmayan işlemlerin ayrı listesi
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Her rolün göremediği yer nedeniyle birlikte anlatılıyor
- [ ] Süzgeçte sonuç yokken temizleme yolu var
- [ ] Sürükle bırakın klavye ve dokunma karşılığı var
- [ ] Duyuru kapatılınca aynı kişiye yeniden çıkmıyor; bitiş başlangıçtan önce olamıyor
- [ ] Ayrılışta anahtar, oturum, bekleyen onay ve zamanlanmış işler kapanıyor
- [ ] Sahipsiz kurum, görünmeyen seçim ve sessizce genişleyen erişim oluşmuyor
- [ ] Yönetim işlemleri gerekçesiyle kayda geçiyor
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Müşteri içeriğini yönetim panelinde göstermek
- Herkese pencere açmak; küçük yeniliği pencereyle duyurmak
- Kimin neyi gördüğünü gerekmediği hâlde kişi kişi saklamak
- Kaldırma onayını "Emin misiniz?" ile geçiştirmek
- Mockup'ta görünen ama arka uçta olmayan işlemi hazır saymak
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
- Uzaktan cihaz yönetimi ürününün müşteri ve yönetim paneli çalışması — süzgeç, grup, duyuru ve ayrılış akışları
- `guvenlik-sikilastirma` — en az yetki ve iptal ilkeleri
<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
- `skills/guvenlik-sikilastirma/SKILL.md`
- `skills/api-tasarimi/SKILL.md`
- `skills/arayuz-metni/SKILL.md`
<!-- @end -->

## 9. Platform & uzak makine
<!-- @id:PLATFORM @required:false -->
- (platform-nötr ya da tek platform)
<!-- @end -->
