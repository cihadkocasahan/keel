# Talimat defteri

> Kullanıcı talimatlarının niyet kaydı. Ajan işe başlamadan önce her talimatı buraya yazar: söylenen, anlaşılan, plan ve bitti ölçütü (`keel.mjs talimat add`).
> İş bitince kayda sonuç ve kanıt eklenir (`talimat done`). Commit ve CHANGELOG satırı kimliği (`T-YYYYMMDD-NN`) taşır.
> Söylenen alanı kullanıcının sözünün niyet aktarımıdır (kelime kelime alıntı değil); sır, token, parola ve kişisel yol yazılmaz.

## T-20261224-10 · bitti

- **Tarih:** 2026-12-24
- **Söylenen:** Onaylıyorum, çıkar: develop'u gönder, CI yeşilse master'a birleştirip etiketle ve ikisini gönder
- **Anlaşılan:** v0.51.0 çıksın; CI kırmızıysa dur ve bildir
- **Plan:** develop push, CI, sprint close 008, master ve etiket push
- **Bitti ölçütü:** v0.51.0 etiketi iki uzak depoda, CI yeşil
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** fbf5fa9a · 2026-12-24 11:39
- **Sonuç:** v0.51.0 yayımlandı: develop, master ve etiket iki uzak depoda
- **Kanıt:** f6d4f73 (v0.51.0); CI 51547654439 yeşil

## T-20261224-11 · bitti

- **Tarih:** 2026-12-24
- **Söylenen:** README'de belgenin ana ekseni: sistemi iki açıdan birlikte düşünüyoruz, hiyerarşik topoloji ve işlem akışı; ikisini çıkarıp Keel'i anlat
- **Anlaşılan:** README iki eksende yeniden kurulur: Keel, proje ve katmanların hiyerarşisi; istekten sürüme işlem akışı ve kapılar. İkisi de koddan doğrulanır; TR ve EN birlikte
- **Plan:** Koddan çıkar, README.md ve README.en.md, şemaları görüntüde denetle
- **Bitti ölçütü:** İki README iki eksenli, şemalar GitHub'da okunur, belge denetimi temiz
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** fbf5fa9a · 2026-12-24 12:01
- **Sonuç:** README.md ve README.en.md iki eksende yeniden kuruldu; şemalar TR ve EN çizildi; bir ürün projesi 0.51.0'a yükseltildi
- **Kanıt:** tests/adim.test.mjs 9/9; doc-check ve verify temiz; şemalar tarayıcıda görüldü

## T-20261224-12 · bitti

- **Tarih:** 2026-12-24
- **Söylenen:** keel yönettiği projelerde README başlık önerileri ve içerik zorunlulukları eklensin; Nova tarzı yapı ama isim geçmeyecek
- **Anlaşılan:** 5 zorunlu başlık + opsiyonel set; readme şablonu/şeması new-template ile; lite.files + init + audit.rules
- **Plan:** brief → new-template → payload lite.files → init README adımı → audit kuralı + skill referansları → verify + checkpoint
- **Bitti ölçütü:** verify 0 FAIL; readme şablonu ve şeması üretilmiş; lite projeye taşınıyor; README.md init çıktıları arasında
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** readme (EN kanonik) + readme-tr (opsiyonel TR) şablon/şema çifti üretildi; payload lite.files'a eklendi; bootstrap README.md.tpl standart başlıklara hizalandı; lite audit R39/R40 WARN; DESIGNER tablosu ve markdown-docs skill referansı işlendi
- **Kanıt:** commit 4dd7a81; verify 0 FAIL/0 WARN

## T-20261224-13 · bitti

- **Tarih:** 2026-12-24
- **Söylenen:** keel'e özel topoloji + iş akışı + karar matrisi zorunlu olsun
- **Anlaşılan:** README'ye üçüncü eksen olarak Karar Matrisi bölümü (TR+EN)
- **Plan:** README.md ve README.en.md'ye 'İki açı' bölümünden sonra karar matrisi tablosu ekle
- **Bitti ölçütü:** iki README'de de durum→karar→komut tablosu var; verify temiz; checkpoint
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** README.md + README.en.md'ye Karar Matrisi bölümü eklendi (durum→karar→komut, 11 satır); üç eksen tamam
- **Kanıt:** commit 405509c; verify 0 FAIL

## T-20261224-14 · bitti

- **Tarih:** 2026-12-24
- **Söylenen:** büyük deponun alt klasöründeki projede git hook'ları bağlı değil
- **Anlaşılan:** core.hooksPath üst depoya yazılıyordu/hiç yazılmıyordu; git hook'ları depo bazlı
- **Plan:** setupGitHooks yardımcısı: kendi .git yoksa+üst repo içindeyse uyar, varsa hooksPath yaz (gerekirse mutlak)
- **Bitti ölçütü:** init/init-full aynı davranır; init.test.mjs alt-klasör vakaları yeşil; verify temiz
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** setupGitHooks helper init.mjs+init-full.mjs'de; ic ice depo icin WARN, kendi .git varsa hooksPath (gerekirse mutlak)
- **Kanıt:** commit db18996; tests/init.test.mjs 10/10 yesil; verify 0 FAIL

## T-20261224-15 · bitti

- **Tarih:** 2026-12-24
- **Söylenen:** Testler Keel'in kendi .agentwork/bag.json dosyasına yazıyor (Q-047)
- **Anlaşılan:** keel.mjs'i kök=keel olan test süreçleri bağ izini gerçek dosyaya yazıyor; test ortamında KEEL_BAG_IC=1 ile iç çağrı sayılmalı
- **Plan:** yalit.mjs'e KEEL_BAG_IC=1 ekle; npm test ve CI verify.yml'e --import ./tests/yalit.mjs ver; R39/R40 WARN'ına takılan checkpoint.test fikstürünü düzelt
- **Bitti ölçütü:** npm test 0 fail; verify 0 FAIL; kök .agentwork/bag.json testte kirlenmiyor
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** yalit.mjs'e KEEL_BAG_IC=1; npm test ve CI verify.yml'e --import ./tests/yalit.mjs; checkpoint.test fikstürüne R39/R40 başlıkları
- **Kanıt:** commit 3e80f2c; npm test 386/386; verify 0 FAIL

## T-20261224-16 · bitti

- **Tarih:** 2026-12-24
- **Söylenen:** Q-055: Keel→keel komple markalaşma, ayrı branch rebrand/keel
- **Anlaşılan:** Kullanıcı tam geçiş istedi; tüm projeler bizim, ama upgrade/adopt eski düzeni okuyabilmeli
- **Plan:** 1) isim haritası: keel.mjs tek giriş (CLI+makine sarmalayıcı), .agents/bin/keel.mjs + keel.mjs shim, keel.lock.json (eski keel.lock.json okunur), keel:begin/end (eski işaretler tanınır), KEEL_HOME/KEEL_CONFIG (eski env fallback), keelVersion/sourceKeel, owner keel, skill adları keel-*, package keel. 2) çekirdek kod + payload + install. 3) mekanik metin/identifier geçişi. 4) testler + verify
- **Bitti ölçütü:** rebrand/keel branch'inde npm test 0 fail, verify 0 FAIL; eski keel.lock.json'lu proje upgrade ile keel.lock.json'a göçüyor
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** kit→keel tam geçişi develop'da (4ca699f): keel.mjs kanonik, kit.mjs shim; lock/blok/künye/env alanları çift adla okunur; migrations/0.52.0.mjs eski proje metinlerini çevirir; sürüm 0.52.0
- **Kanıt:** npm test 386/386; verify --strict 0 FAIL 0 WARN

## T-20261224-17 · bitti

- **Tarih:** 2026-12-24
- **Söylenen:** v0.52.0'i keel surum akisiyla yayinla: sprint 009'u ac, linux testini yesile cevir, sprint close ile v0.52.0 etiketi at
- **Anlaşılan:** Goc acik (kit→keel, T-20261224-16); kalan is sprint kapanis kapilari: INDEX bayatligi ve surum onayi
- **Plan:** INDEX tazele, linux npm test yesil, sprint close 009 --tag v0.52.0
- **Bitti ölçütü:** v0.52.0 etiketi master'da, iki uzak depoda
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** INDEX.md tazelendi (sprint-009 satiri); linux npm test 385/0/1 yesil @75f2524; sprint close 009 ile v0.52.0 kapaniyor
- **Kanıt:** linux: YEŞİL; verify --strict 0 FAIL; ~20 proje 0.52.0 upgrade
