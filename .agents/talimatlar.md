# Talimat defteri

> Kullanıcı talimatlarının niyet kaydı. Ajan işe başlamadan önce her talimatı buraya yazar: söylenen, anlaşılan, plan ve bitti ölçütü (`kit.mjs talimat add`).
> İş bitince kayda sonuç ve kanıt eklenir (`talimat done`). Commit ve CHANGELOG satırı kimliği (`T-YYYYMMDD-NN`) taşır.
> Söylenen alanı kullanıcının sözünün niyet aktarımıdır (kelime kelime alıntı değil); sır, token, parola ve kişisel yol yazılmaz.

## T-20261223-32 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** Evet, sürümü çıkar
- **Anlaşılan:** v0.50.1 çıksın: develop gönderilsin, testler yeşilse master'a birleşip etiketlensin
- **Plan:** inceleme, numara, sprint 007, CI, sprint close
- **Bitti ölçütü:** v0.50.1 etiketi iki uzak depoda, CI yeşil
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 15:22
- **Sonuç:** v0.50.1 yayımlandı: develop, master ve etiket iki uzak depoda
- **Kanıt:** 5cb1cf2; CI 51339081694 yeşil; linux ve windows 347/347

## T-20261224-01 · bitti

- **Tarih:** 2026-12-24
- **Söylenen:** Spec hattını onar: yol uyuşmazlığını düzelt, testini yaz; yeni kapı ekleme
- **Anlaşılan:** Harita, skill'lerin yazdığı specs/NNN-ad/spec.md ve tasks.md dosyalarını görsün; eski yollar çalışmaya devam etsin; yeni kapı eklenmesin
- **Plan:** Önce başarısız test, sonra graph.mjs, sonra belge ve gerçek projede salt okunur deneme
- **Bitti ölçütü:** Yeni testler ve tüm testler yeşil, verify 0 FAIL, klasörlü spec kullanan projede kopuk bağ çıkmıyor
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** fbf5fa9a · 2026-12-24 05:42
- **Sonuç:** Klasörlü spec ve planlar bağ haritasında; yeni kapı yok
- **Kanıt:** 9a6965f; 348/348 Windows; verify 0 FAIL

## T-20261224-02 · bitti

- **Tarih:** 2026-12-24
- **Söylenen:** Eskiden beri eklenenleri koddan bakarak akış şemasına dök; sahipsiz ve kırık olanları, yapılandırmaları gerçekle karşılaştır
- **Anlaşılan:** Komut, modül, hook, kapı, skill, kural, şablon ve ayar bağları koddan çıkarılır, belgelerle karşılaştırılır; bu turda yalnız tespit, silme yok
- **Plan:** Çağrı haritası, sahipsiz taraması, yazılı kural ile davranış karşılaştırması, rapor
- **Bitti ölçütü:** Her bulgu dosya ve satırla ya da koşulan komutla kanıtlı
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** fbf5fa9a · 2026-12-24 05:50
- **Sonuç:** Akış koddan çıkarıldı, kırık ve sahipsiz yerler kullanıcıya listelendi; düzeltme ayrı iş
- **Kanıt:** Geçici projelerde kural ihlali denemeleri ve modül taraması; rapor sohbette

## T-20261224-03 · bitti

- **Tarih:** 2026-12-24
- **Söylenen:** Spec onarımını commit et, sonra keel komutunu ve sır açığını düzelt; push yok
- **Anlaşılan:** install Windows'ta da keel komutunu yazar ve bu bilgisayarda kurulur; pre-commit bilinen anahtar biçimlerini her projede durdurur; install kayıtlı kimliği silmez
- **Plan:** Önce test, sonra gizli.mjs, hook ve install.mjs, sonra belge
- **Bitti ölçütü:** Tüm testler yeşil, keel yeni terminalde çalışır, sahte anahtar içeren commit durur
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** fbf5fa9a · 2026-12-24 06:03
- **Sonuç:** keel Windows'ta kurulu ve bulunulan projeyi hedefliyor; bilinen anahtar biçimleri commit'te duruyor; push yapılmadı
- **Kanıt:** 0ace3db; 356/356 Windows; geçici projede sahte anahtar durdu

## T-20261224-04 · bitti

- **Tarih:** 2026-12-24
- **Söylenen:** Ayrı bir ajan sır kapısını incelesin, bulguları düzelt; sürüm çıkarma
- **Anlaşılan:** 9a6965f..0ace3db arası değişiklik yazmayan bir ajanca incelenir; doğrulanan bulgular düzeltilir; push ve sürüm yok
- **Plan:** Salt okunur inceleme, bulguyu yeniden üret, test, düzeltme
- **Bitti ölçütü:** Doğrulanan her bulgu testli düzeltildi ya da gerekçeyle bırakıldı; tüm testler yeşil
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** fbf5fa9a · 2026-12-24 06:24
- **Sonuç:** İki tur bağımsız inceleme; doğrulanan bulgular düzeltildi, kalan üçü sırada; sürüm ve push yok
- **Kanıt:** 068b25a; 366/366 Windows

## T-20261224-05 · bitti

- **Tarih:** 2026-12-24
- **Söylenen:** Testleri yerel Linux konteynerinde koş, çıkanı düzelt; push yok
- **Anlaşılan:** Commit edilmiş hâl Linux'ta tüm testlerden geçer; çıkan sorun düzeltilir
- **Plan:** kit.mjs linux ile tam koşu, düzeltme, yeniden koşu
- **Bitti ölçütü:** Linux koşusu yeşil
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** fbf5fa9a · 2026-12-24 06:56
- **Sonuç:** Linux koşusu yeşil, düzeltme gerekmedi; push yok
- **Kanıt:** a2af397; 366/366 Ubuntu 22.04 Node 24; gerçek kurulum ve commit denemesi

## T-20261224-06 · bitti

- **Tarih:** 2026-12-24
- **Söylenen:** Linux testi kapanışı: testten sızan x kaydını temizle
- **Anlaşılan:** Q-048 x düzeltmeden önceki test koşusunun yan ürünü; sıradan çıkarılır
- **Plan:** queue drop, commit
- **Bitti ölçütü:** Sıra boş, denetim temiz
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** fbf5fa9a · 2026-12-24 06:59
- **Sonuç:** Q-048 bırakıldı; sızıntı düzeltilmiş kodda tekrarlamıyor
- **Kanıt:** tests/install.test.mjs 19/19, kuyruk değişmedi

## T-20261224-07 · bitti

- **Tarih:** 2026-12-24
- **Söylenen:** Kalan kırıklar: Trivial istisnası, push kontrolü, merge taraması; push yapma
- **Anlaşılan:** Trivial yalnız küçük kod değişikliğinde geçer; push uzak depo ilerideyken ve gönderilecek commit'te sır varken durur; merge ile gelen sır commit olmadan durur. Push ve sürüm yok
- **Plan:** Trivial eşiği ölçülerek; pre-push hook; birleştirmede tarama; iki sistemde test
- **Bitti ölçütü:** Üç kapı gerçek git ile sınandı, Windows ve Linux testleri yeşil
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** fbf5fa9a · 2026-12-24 07:01
- **Sonuç:** Trivial sınırı, push kapısı, merge taraması ve hook izni; push yok
- **Kanıt:** e192799, d2d3351; Linux 373/373; Windows 372/373, düşen hız testi yükten, işlemci süresine çevrilip yeniden geçti; 20 gerçek gönderimde yanlış alarm yok

## T-20261224-08 · bitti

- **Tarih:** 2026-12-24
- **Söylenen:** Ayrı bir ajan yeni kapıları kırmaya çalışsın, bulguları düzelt; push yapma
- **Anlaşılan:** f24d2f0..b1d6583 arası yazmayan bir ajanca incelenir; doğrulanan bulgular düzeltilir; push ve sürüm yok
- **Plan:** Salt okunur inceleme, bulguyu yeniden üret, test, düzeltme
- **Bitti ölçütü:** Doğrulanan her bulgu testli düzeltildi ya da gerekçeyle bırakıldı; iki sistemde testler yeşil
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** fbf5fa9a · 2026-12-24 10:51
- **Sonuç:** İki tur bağımsız inceleme; doğrulanan bulgular düzeltildi; sürüm ve push yok
- **Kanıt:** inceleme: c0f984d, 33f5eaa; linux: 383 geçti 1 atlandı; Windows 384/384; 0.49.0 ve 0.50.1'den yükseltme denendi

## T-20261224-09 · bitti

- **Tarih:** 2026-12-24
- **Söylenen:** Sürümü hazırla; onaysız etiketleme, push yapma
- **Anlaşılan:** Sürüm şartları toplanır, belgeler ve sprint planı hazırlanır, numara önerilir; VERSION, onay kaydı, etiket ve push kullanıcının onayından sonra
- **Plan:** Yükseltme denemesi, CONTEXT ve CHANGELOG, sprint 008 planı, hizalama testi
- **Bitti ölçütü:** Eksik şart olarak yalnız onay ve ona bağlı adımlar kalır
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** fbf5fa9a · 2026-12-24 11:37
- **Sonuç:** Sürüm belgeleri hazır; onay, VERSION, CI, etiket ve push kullanıcıyı bekliyor
- **Kanıt:** surum: yalnız onay ve numara eksik; 19 projede yükseltme denemesi 0 manual; alignment-test TAMAM

## T-20261224-10 · açık

- **Tarih:** 2026-12-24
- **Söylenen:** Onaylıyorum, çıkar: develop'u gönder, CI yeşilse master'a birleştirip etiketle ve ikisini gönder
- **Anlaşılan:** v0.51.0 çıksın; CI kırmızıysa dur ve bildir
- **Plan:** develop push, CI, sprint close 008, master ve etiket push
- **Bitti ölçütü:** v0.51.0 etiketi iki uzak depoda, CI yeşil
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** fbf5fa9a · 2026-12-24 11:39
