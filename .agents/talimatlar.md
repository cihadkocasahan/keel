# Talimat defteri

> Kullanıcı talimatlarının niyet kaydı. Ajan işe başlamadan önce her talimatı buraya yazar: söylenen, anlaşılan, plan ve bitti ölçütü (`kit.mjs talimat add`).
> İş bitince kayda sonuç ve kanıt eklenir (`talimat done`). Commit ve CHANGELOG satırı kimliği (`T-YYYYMMDD-NN`) taşır.
> Söylenen alanı kullanıcının sözünün niyet aktarımıdır (kelime kelime alıntı değil); sır, token, parola ve kişisel yol yazılmaz.

## T-20261221-01 · bitti

- **Tarih:** 2026-12-21
- **Söylenen:** SkillHub entegrasyonu kitten tamamen kaldırılacak
- **Anlaşılan:** SkillHub tüm canlı katmandan (skill'ler, şema, brief'ler, SOURCES, şablon, CONTEXT) çıkarılacak; tarihî anmalar kalacak
- **Plan:** repo-research/kit-yonetimi skill'leri, research şeması + brief'ler, SOURCES karışımları, project-agents R8, CONTEXT güncellenecek; verify + index
- **Bitti ölçütü:** git grep SkillHub yalnız CHANGELOG + eski handoff'ta; verify 0 FAIL
- **Sonuç:** SkillHub tüm canlı katmandan çıkarıldı (commit e4088c5)
- **Kanıt:** git grep SkillHub → yalnız CHANGELOG + 2026-12-05 handoff; verify 0 FAIL

## T-20261221-02 · bitti

- **Tarih:** 2026-12-21
- **Söylenen:** Kişisel depo linki taşıyan skill'ler çıkarılıp popüler kaynaklardan genel skill'ler kategorilere göre eklenecek
- **Anlaşılan:** Kişisel repo linkli 2 skill + delphi/pascal paketleri çıksın; MIT'li popüler kaynaklardan (superpowers, agent-skills) 5 genel skill base pakete Türkçe uyarlanarak eklensin
- **Plan:** skills.rules, payload, PACKS, algılama, README, mod packs temizlenecek; 5 skill + LICENSE/NOTICE; detectPacks .mjs bug'ı fix
- **Bitti ölçütü:** verify 0 FAIL, testler yeşil, INDEX güncel
- **Sonuç:** 2 skill + 2 paket kaldırıldı, 5 community skill eklendi, detectPacks bug'ı fix (commit 5cbe032)
- **Kanıt:** 220/220 test, verify 0 FAIL

## T-20261221-03 · bitti

- **Tarih:** 2026-12-21
- **Söylenen:** README Türkçe ve İngilizce, amaç/yapı/kullanım anlatımlı, logolu ve lisanslı olacak
- **Anlaşılan:** README.md TR + README.en.md EN, logo.svg, LICENSE eklenecek
- **Plan:** logo SVG tasarımı, iki README, AGENTS.md §4 haritası, CONTEXT notu
- **Bitti ölçütü:** verify + alignment-test temiz, commit
- **Sonuç:** README.md TR + README.en.md EN + assets/logo.svg + LICENSE; commit 76b361d
- **Kanıt:** verify 0 FAIL, alignment-test TAMAM

## T-20261221-04 · bitti

- **Tarih:** 2026-12-21
- **Söylenen:** Git geçmişi yeniden yazılıp tüm commit kimlikleri tek geliştirici kimliğine alınacak
- **Anlaşılan:** 97 commit'in author+committer'ı deponun sahibi olacak; force-push
- **Plan:** git filter-repo --mailmap, remote geri ekle, force-push develop/master/tag
- **Bitti ölçütü:** ls-remote yeni SHA'lar, tek kimlik
- **Sonuç:** 97 commit tek kimlik, tagger dahil; mesajlardaki bot imzaları söküldü; Conventional Commits normalize; force-push yapıldı
- **Kanıt:** git log tek yazar, ls-remote yeni SHA'lar

## T-20261221-05 · bitti

- **Tarih:** 2026-12-21
- **Söylenen:** Commit mesajı standardı (tip + çapraz referans), agent dal açma kuralı ve CHANGELOG/handoff düzeni tanımlanacak
- **Anlaşılan:** Conventional Commits zorunlu + type(scope): summary + (ADR/SPR/sprint) referansları; agent dal açmaz; CHANGELOG/handoff düzenli pattern
- **Plan:** checkpoint-commit SKILL.md + checkpoint.mjs UYARI + dal-stratejisi maddesi; CHANGELOG/CONTEXT/queue çapraz ref
- **Bitti ölçütü:** verify 0 FAIL, commit'ler push'lu
- **Sonuç:** checkpoint-commit + checkpoint.mjs UYARI + dal-stratejisi 2b maddesi; CHANGELOG/CONTEXT/queue güncellendi; push'lu
- **Kanıt:** verify 0 FAIL; commit'ler develop+master'da

## T-20261221-06 · bitti

- **Tarih:** 2026-12-21
- **Söylenen:** Talimat kapısı güçlendirilsin; eski mesajlarda kişisel bilgi/diyalog olmasın
- **Anlaşılan:** commit-msg hook ile feat/fix/refactor/perf commit'leri talimat izsiz kalamasın; defterdeki söylenen alanları niyet aktarımına çevrilecek
- **Plan:** commit-msg hook + payload lite eşlemesi; talimatlar.md ve user-profile.md temizliği; CHANGELOG
- **Bitti ölçütü:** hook feat commit'siz izi bloklar, talimatlı geçirir; verify 0 FAIL
- **Sonuç:** commit-msg hook eklendi, payload lite eşlemesi, defter/user-profile temizlendi; hook kendi feat commit'ini bile bloklayıp Talimat trailer'ıyla geçirdi
- **Kanıt:** hook testi rc1/rc0/rc0, hooks.test 4/4, verify 0 FAIL

## T-20261223-01 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** Sohbeti kayıpsız özet ve tam döküm olarak kaydetme tarzı kite eklensin; ne dendi, ne anlaşıldı adım adım izlensin
- **Anlaşılan:** Komut + skill + kapanış uyarısı; döküm varsayılan olarak yerelde, özet git'te; deftere düzeltme alanı
- **Plan:** sohbet.mjs, talimat duzelt, kapanış uyarısı, sohbet-kaydi skill'i, ADR, testler
- **Bitti ölçütü:** testler ve verify yeşil, gerçek bir sohbet kaydedildi
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** sohbet komutu, sohbet-kaydi skill'i, defterde Düzeltme ve Sohbet alanları, kapanış denetimi
- **Kanıt:** ADR 0036, tests/sohbet.test.mjs

## T-20261223-02 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** Keel'de her adım kesin uygulanıyor mu, bazıları atlanıyor mu kontrol edilip düzeltilsin; sonra bilgisayardaki diğer Keel ürünleri yükseltilsin
- **Anlaşılan:** Zorunlu adımların hangisini kapı zorluyor, hangisi atlanabiliyor çıkar; atlanabilenlere denetim ekle; ardından ürünleri kirli dosyaya dokunmadan yükselt
- **Plan:** adım-kapı tablosu, geçmiş kanıtı, eksik kapılar + test, birleştirme, ürün başına önizleme ve yükseltme
- **Bitti ölçütü:** tablodaki zorunlu adımların kapısı ya da gerekçesi var; ürünler verify 0 FAIL
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** adım ve seçim kapıları eklendi; 15 proje 0.48.1'e yükseltildi, 1 etkin proje ile 2 eski sürüm ve 1 referans proje bekliyor
- **Kanıt:** 0.48.1 göçü, tests/upgrade.test.mjs, 49 test dosyası yeşil, ürünlerde verify 0 FAIL

## T-20261223-03 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** Oturumu kapat zinciri net ve sıkı olsun; yarım kalan oturumda döküm ara adımlarda yönetilsin; belgeler (README dahil) denetime girsin; herkese açık kit proje adı ve kişisel bilgi taşımasın, gerekirse geçmiş yeniden yazılsın; skill, plugin, ekip, hook ve ekosistemdeki diğer ihtiyaçlara ajan karar versin, ihtiyaç sonradan çıkarsa yeniden değerlendirsin
- **Anlaşılan:** kapat komutu, yarım oturum kapısı, belge ve paylaşım kapısı, yetenek kararları; güncel dosyalar ve git geçmişi temizlenir, force-push onaylı
- **Plan:** ADR 0038, 0039, 0040; testler; commit; yedek ve geçmiş temizliği; gönderme
- **Bitti ölçütü:** testler yeşil, adim gizli ve gizli gecmis temiz, uzaklar yerelle aynı
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** a8553b74 · 2026-12-23 04:51
- **Sonuç:** kapat zinciri, yarım oturum kapısı, belge ve paylaşım kapısı, yetenek kararları; dosyalar temizlendi, geçmiş temizliği ayrı adımda
- **Kanıt:** ADR 0038-0040, tests/adim.test.mjs, tests/kapat.test.mjs

## T-20261223-04 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** develop master'a birleştirilip v0.48.3 etiketiyle GitHub'a ve Gitea'ya gönderilsin; önce Keel'de oturum açılıp Keel'in kendi denetimleri yapılsın
- **Anlaşılan:** Oturum açılır, tüm denetim ve testler koşar; yeşilse CHANGELOG ve durum dosyaları 0.48.3'e gelir, develop master'a birleşir, v0.48.3 etiketi atılır, iki uzağa normal push yapılır
- **Plan:** denetim ve testler, sürüm commit'i, --no-ff birleştirme, etiket, push, CI denetimi, kapat zinciri
- **Bitti ölçütü:** develop, master ve v0.48.3 iki uzakta yerelle aynı; develop CI yeşil; çalışma ağacı temiz
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 05:50
- **Sonuç:** 0.48.3 çıktı: develop master'a birleşti (f09ff4c), v0.48.3 etiketi iki uzakta; bayat bir oturum kaydı bırakıldı
- **Kanıt:** sürüm commit'i 0371986; 280/280 test; verify, doc-check, index, gizli temiz; develop CI 51233780214 yeşil

## T-20261223-05 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** eksikleri tamamlayalım ok; ama az önce yapılan iş neden sprint dışı ve Keel'in yapısından ayrı oldu, açık mı var
- **Anlaşılan:** Plan ve sürüm açıkları kapıyla kapansın: iş birimi zorunlu, kapalı talimata commit yok, sürüm kuralı yazılı, açılış yayımlanmamış işi gösterir; bu iş de baştan sona Keel akışıyla yürür
- **Plan:** kuyruk ve sprint kaydı, ADR 0041, kapılar ve testleri, lite yük ve göç, skill ve kılavuz, 0.48.x için geriye dönük kayıt, sprint kapanışı sürümsüz
- **Bitti ölçütü:** her kapının kapısız kırmızı testi var; tüm testler ve verify --strict yeşil; commit'ler develop'ta ve yerel depoda; master, etiket ve GitHub'a gönderme yok
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 06:14
- **Sonuç:** İş birimi, kapalı talimat ve sürüm kapıları; açılışta yayımlanmamış iş; 0.49.0 göçü. Sürüm kullanıcı onayı bekliyor
- **Kanıt:** 0fdad65, 290/290 test, her kapı kapısız kopyada kırmızı

## T-20261223-06 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** Az önceki yapılanlar neden sprint dışı, neden Keel'in yapısından ayrı; açık mı var
- **Anlaşılan:** 0.48.0-0.48.3 sürümleri Keel'in kendi planlama düzeni dışında çıktı; atlananlar geçmiş yeniden yazılmadan tek kayıtta dursun
- **Plan:** Atlanan adımları ve nedenlerini bu kayda yaz, commit geçmişine dokunma
- **Bitti ölçütü:** Atlananlar ve nedenleri tek kayıtta
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 06:30
- **Sonuç:** Geriye dönük tek kayıt. Atlananlar: 0.48.0, 0.48.1, 0.48.2 ve 0.48.3 için iş sırası kaydı ve sprint açılmadı; ba63acd ve e6474e5 kapanmış T-20261223-02 kaydına bağlandı; install --list ve Node denetimi gibi ayrı istekler aynı kayda yazıldı; sürüm numaraları yazılı kural olmadan seçildi. Neden: iş sırası adımı yalnız uyarıydı, commit-msg yalnız kimliğin biçimine bakıyordu, sürüm kuralı yoktu. Kapılar 0.49.0'da eklendi, geçmiş değiştirilmedi
- **Kanıt:** ba63acd, e6474e5, ADR 0041

## T-20261223-07 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** AI/LLM gözünden kendi açından terminolojiyi ele alıp kaydedebilirsin
- **Anlaşılan:** Miras kurgusunda ajanın Keel ile ürünü karıştırmaması için terimler sözlüğe yazılsın; kind değeri kit/project kalsın
- **Düzeltme:** 2026-12-23: yeniden açıldı — aynı sözlük işine durum kartı eklendi (önceki durum: bitti, Beş terim ve adlandırma kuralları eklendi; kart/künye çelişkisi sözlükte giderildi. Kimlik kurallarının kodu Q-020'de; kanıt: .agents/rules/terminology.md)
- **Plan:** terminology.md'ye ürün, künye, miras, uyarlama, iş birimi kartları ve ajan için adlandırma kuralları
- **Bitti ölçütü:** sözlük güncel, verify --strict temiz
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 06:57
- **Sonuç:** Altı terim ve adlandırma kuralları; kimlik ve durum denetiminin kodu Q-020'de
- **Kanıt:** c95de3c

## T-20261223-08 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** epey ekleme yaptık, işler bitince Keel'i doğrulamalıyız
- **Anlaşılan:** 0.49.0 adayı uçtan uca doğrulansın; bulunan hatalar düzeltilsin
- **Plan:** Tüm testler, denetimler, altı durum denemesi, bağımsız inceleme
- **Bitti ölçütü:** Testler ve denetimler yeşil, altı durum denendi, inceleme bulguları düzeltildi ya da sıraya yazıldı
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 07:00
- **Sonuç:** 292/292 test, denetimler temiz, altı durum denendi, on inceleme bulgusunun dokuzu kodda düzeltildi, biri belgede sınır olarak yazıldı; new-kit eksiği giderildi
- **Kanıt:** 94355dd

## T-20261223-09 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** Evet, sürümü çıkar
- **Anlaşılan:** v0.49.0 master'a birleşsin, etiketlensin, GitHub'a ve yerel depoya normal push ile gitsin
- **Düzeltme:** 2026-12-23: yeniden açıldı — CI Linux'ta kırmızı: aynı saniyede atılan commit amend sanılıyor; düzeltme bu sürüme girer (önceki durum: bitti, Kullanıcı v0.49.0'ı onayladı; onay karar günlüğünde, sürüm sprint close 005 ile çıkar; kanıt: docs/decisions.md, surum/v0.49.0)
- **Plan:** Onayı kaydet, develop'ı gönder, CI yeşilse sprint close 005 --tag v0.49.0, push
- **Bitti ölçütü:** Etiket ve master iki uzak depoda, CI yeşil
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 07:48
- **Sonuç:** Kullanıcı v0.49.0'ı onayladı; CI'da çıkan aynı saniye hatası düzeltildi
- **Kanıt:** docs/decisions.md, surum/v0.49.0; Windows ve Linux testleri

## T-20261223-10 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** tüm eksikleri tamamlarsın iş planına göre; hook ile basabilir miyiz transkripte; farklılarsa onlar da ona göre davransın
- **Anlaşılan:** Konuşulan eksikler iş planına yazılsın ve sırayla bitsin; ilk iş sohbet kaydının hook ile otomatikleşmesi ve eski özetin kapanışta yakalanması, her araç adaptöründe kendi seviyesiyle
- **Plan:** Sırayı yaz, özeti güncelle, sohbet hook'u ve özet denetimi, adaptör satırı, testler
- **Bitti ölçütü:** Döküm hook ile yazılıyor, işlenmemiş mesaj kapanışı durduruyor, her adaptörde sohbet seviyesi var, testler iki sistemde yeşil
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 08:28
- **Sonuç:** Döküm hook ile yazılıyor, eski özet kapanış ve sürümü durduruyor, her adaptörde düzey yazılı; kalan eksikler iş sırasında
- **Kanıt:** ADR 0042; 299/299 Windows ve Linux; kapı sökülünce kırmızı

## T-20261223-11 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** git configde değilse atmasın, illa zorlamak istiyorsa onay alsın
- **Anlaşılan:** Commit kimliği kullanıcının kayıtlı kimliğinden farklıysa commit durur; geçiş yalnız o depo ve o kimlik için kullanıcı onayıyla
- **Plan:** Kapı, onay komutu, açılış satırı, test, belge
- **Bitti ölçütü:** Farklı insan adıyla commit iki yolda da duruyor, onaylı kimlik geçiyor, test kapı sökülünce kırmızı
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 08:29
- **Sonuç:** Farklı kimlikle commit duruyor; onay yalnız o depo ve o kimlik için
- **Kanıt:** tests/committer.test.mjs; tüm testler Windows ve Linux

## T-20261223-12 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** o özel proje keelde geçmesin
- **Anlaşılan:** Bilgisayardaki özel projenin adı Keel dosyalarında geçmesin; aynı adlı herkese açık araca yapılan atıf adsız yazılsın
- **Plan:** Belgeden adı ve bağlantıyı çıkar, tara
- **Bitti ölçütü:** adim gizli temiz
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 09:02
- **Sonuç:** Ad belgeden çıkarıldı
- **Kanıt:** kit.mjs adim gizli: temiz

## T-20261223-13 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** js leri koşarken bağlamaları da yaptıramaz mısın
- **Anlaşılan:** Komut çalışınca ilgili skill'in kontrol listesi, kapısı ve sonraki adımı kendiliğinden bağlansın; ajan skill'i okumayı atlayamasın
- **Plan:** Tek bağ tablosu, kit.mjs girişinde uygulama, iz kaydı, test, belge
- **Bitti ölçütü:** Her komutun satırı var, ilk kullanımda kısa liste çıkıyor, bağ kopunca test kırmızı
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 09:10
- **Sonuç:** Komut bağları tek tabloda, kit.mjs girişinde uygulanıyor
- **Kanıt:** ADR 0043; 303/303 Windows ve Linux

## T-20261223-14 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** keelden üretilenler de keel gibi yönetilecek; miras alırken kendini keel ile karıştırmasın; ekle
- **Anlaşılan:** Kimlik ve altı durum ölçülsün, açılış yazsın; her yetenek alanının eksiği kit ve ürün için tabloyla görünsün
- **Plan:** kimlik.mjs, bosluk.mjs, parent alanı, test, ADR, belge
- **Bitti ölçütü:** Üç kuşak kendini doğru tanıyor, altı durum denendi, boş hücre testte kırmızı
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 09:31
- **Sonuç:** Kimlik, altı durum ve eksik tablosu çalışıyor
- **Kanıt:** ADR 0044; 309/309 Windows ve Linux

## T-20261223-15 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** hatadan ders çıkarıp çözüm üretmek; onlar da öyle yapmalı; kendiliğinden fark etmen için neler olmalı
- **Anlaşılan:** Hata iz bırakınca ajan dersi ve çözümünü yazmadan kapatamasın; genel ders Keel'e öneri olsun, kullanıcı onaylasın
- **Plan:** ders.mjs, kapı, tekrar uyarısı, skill soruları, ADR, belge
- **Bitti ölçütü:** Cevapsız iz kapanışı durduruyor, bugünkü dersler defterde
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 09:44
- **Sonuç:** Ders döngüsü çalışıyor, yedi ders defterde
- **Kanıt:** ADR 0045; 314/314 Windows ve Linux; tests/ders.test.mjs

## T-20261223-16 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** yazıdaki akışla karşılaştırmadan çıkan eksikler de iş planına göre tamamlansın
- **Anlaşılan:** Göndermeden önce Linux testi, riske göre inceleme, zayıflayan testte uyarı, kuralın nedeni yanında
- **Plan:** guvence.mjs, checkpoint ve sürüm bağlantısı, ADR, belge
- **Bitti ölçütü:** Testler yeşil, linux komutu gerçek Docker'da denendi
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 09:48
- **Sonuç:** Linux koşusu, risk ve test kaybı uyarısı çalışıyor; bağımsız incelemenin on bulgusu düzeltildi
- **Kanıt:** ADR 0046; commit c3af751, 83700c9

## T-20261223-17 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** Keelin readme sinde keel kit gibi mi yazsak, anlaşılıyor mu ne iş yaptığı
- **Anlaşılan:** README başlığı ve ilk bölümü ne işe yaradığını ilk okuyuşta anlatsın
- **Plan:** Başlık, ilk cümle, Keel nedir bölümü, yeni komutlar; tr ve en
- **Bitti ölçütü:** verify ve doc-check temiz, iki dil aynı içerikte
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 09:50
- **Sonuç:** Başlık Keel Kit; giriş sadeleşti, iki dilde
- **Kanıt:** README.md, README.en.md

## T-20261223-18 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** tüm eksikleri tamamlarsın iş planına göre
- **Anlaşılan:** Sıradaki Q-017: milestone notu INDEX'i bayat bırakmasın
- **Plan:** checkpoint notun ardından INDEX'i tazeler, dry-run söyler, test
- **Bitti ölçütü:** Yeni test yeşil, milestone commit'i INDEX kapısında durmuyor
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 09:57
- **Sonuç:** Milestone notu INDEX'i tazeliyor
- **Kanıt:** commit cbd50dd; tests/checkpoint.test.mjs

## T-20261223-19 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** tüm eksikleri tamamlarsın iş planına göre
- **Anlaşılan:** İş planı bitti; kayıtlar son duruma getirilsin
- **Plan:** sıra, defter, CONTEXT, sohbet özeti
- **Bitti ölçütü:** adim check temiz
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 10:07
- **Sonuç:** Kayıtlar güncel
- **Kanıt:** adim check

## T-20261223-20 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** keeli kullananlarda yeni sürüm kontrolünü git'ten yaptırıp uyarı versek; ok bitirene kadar devam edersin işleri
- **Anlaşılan:** Açılış günde bir kez yeni sürüme baksın; kalan işler onay beklemeden sürsün
- **Plan:** yeni-surum.mjs, open satırı, ADR, belge
- **Bitti ölçütü:** Gerçek depoda denendi, test yeşil
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 10:20
- **Sonuç:** Yeni sürüm uyarısı gerçek depoda çalıştı
- **Kanıt:** ADR 0047; 3d6c073

## T-20261223-21 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** ok bitirene kadar devam edersin işleri
- **Anlaşılan:** Keel'in MCP sunucusu yeni protokolle de çalışsın
- **Plan:** server/discover, _meta denetimi, eski istemci aynı kalır
- **Bitti ölçütü:** İki istemci türü testte geçiyor
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 10:21
- **Sonuç:** MCP sunucusu iki protokolle çalışıyor
- **Kanıt:** 8544973; tests/mcp-protocol.test.mjs

## T-20261223-22 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** bunu düşünmeliyiz; tüm keeldeki token ekonomisi değerlendirmelere eklendi değil mi
- **Anlaşılan:** Keel'in token yükü ölçülsün, pahalı olan küçülsün, aşınca haber versin
- **Plan:** yuk.mjs, kısa help, CONTEXT arşivi, sınır testi
- **Bitti ölçütü:** Ölçüm komutu ve sınır testi yeşil
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 10:23
- **Sonuç:** Yük ölçülüyor; Keel 58 KB'tan 44 KB'a indi
- **Kanıt:** ADR 0048; db42599

## T-20261223-23 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** ok bitirene kadar devam edersin işleri
- **Anlaşılan:** Eksik tablosundaki değerli boşluklar kapansın
- **Plan:** dene.mjs: skill, mcp, tara; tablo, ADR
- **Bitti ölçütü:** Gerçek denemeler yapıldı, testler yeşil
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 10:26
- **Sonuç:** Skill, MCP ve dış skill denemeleri çalışıyor; seçim 20/20
- **Kanıt:** ADR 0049; a3327f4

## T-20261223-24 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** sprintler queue'ler versiyon bazlı klasörlense mi
- **Anlaşılan:** Sürüm çıkınca kapanan kayıtlar sürüm klasörüne geçsin, açık olanlar tek yerde kalsın
- **Plan:** arsiv.mjs, defter ve graph arşivi okur, sprint close çağırır
- **Bitti ölçütü:** Sürümlü kapanış testinde arşiv commit'e giriyor
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 10:28
- **Sonuç:** Kapanan kayıtlar sürüm klasörüne geçiyor
- **Kanıt:** ADR 0050; 4202224

## T-20261223-25 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** hazır çözümler de kullanabiliriz ama 3rd party araçlar opsiyonel olmalı; kararı ve önerisini Keel sunmalı
- **Anlaşılan:** Her ihtiyaç için Keel'in yolu, önerilen araç ve alternatif yazılsın; seçim kullanıcıda kalsın
- **Plan:** araclar.mjs tablosu, araştırma raporu, ADR, mkdocs sürüm sınırı
- **Bitti ölçütü:** Tablo ve test hazır, kaynaklar raporda
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 10:34
- **Sonuç:** Dokuz ihtiyaç için öneri tablosu; seçim kullanıcıda
- **Kanıt:** ADR 0051; 7a60a59

## T-20261223-26 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** ok bitirene kadar devam edersin işleri
- **Anlaşılan:** İnceleme bulguları düzeltilsin, sonra sürüm onayı istensin
- **Plan:** sekiz düzeltme, her birine test
- **Bitti ölçütü:** İki sistemde tüm testler yeşil
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 10:55
- **Sonuç:** Sekiz inceleme bulgusu düzeltildi
- **Kanıt:** 4ba7f11; 344/344 Windows ve Linux

## T-20261223-27 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** ok bitirene kadar devam edersin işleri
- **Anlaşılan:** İşler bitti; kayıtlar son duruma getirilsin
- **Plan:** defter, sıra, CONTEXT, özet
- **Bitti ölçütü:** adim check temiz
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 11:11
- **Sonuç:** Kayıtlar güncel
- **Kanıt:** adim check

## T-20261223-28 · açık

- **Tarih:** 2026-12-23
- **Söylenen:** Evet, sürümü çıkar
- **Anlaşılan:** v0.50.0 çıksın: develop GitHub'a gitsin, testler yeşilse master'a birleşip etiketlensin
- **Plan:** son düzeltmelerin incelemesi, numara, ekosistem kaydı, sprint 006, CI, sprint close
- **Bitti ölçütü:** v0.50.0 etiketi iki uzak depoda, CI yeşil
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 13:10
