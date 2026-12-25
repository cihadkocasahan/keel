# Talimat defteri

> Kullanıcı talimatlarının niyet kaydı. Ajan işe başlamadan önce her talimatı buraya yazar: söylenen, anlaşılan, plan ve bitti ölçütü (`keel.mjs instruction add`).
> İş bitince kayda sonuç ve kanıt eklenir (`instruction done`). Commit ve CHANGELOG satırı kimliği (`T-YYYYMMDD-NN`) taşır.
> Söylenen alanı kullanıcının sözünün niyet aktarımıdır (kelime kelime alıntı değil); sır, token, parola ve kişisel yol yazılmaz.

## T-20261224-17 · bitti

- **Tarih:** 2026-12-24
- **Söylenen:** v0.52.0'i keel surum akisiyla yayinla: sprint 009'u ac, linux testini yesile cevir, sprint close ile v0.52.0 etiketi at
- **Anlaşılan:** Goc acik (kit→keel, T-20261224-16); kalan is sprint kapanis kapilari: INDEX bayatligi ve surum onayi
- **Plan:** INDEX tazele, linux npm test yesil, sprint close 009 --tag v0.52.0
- **Bitti ölçütü:** v0.52.0 etiketi master'da, iki uzak depoda
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** INDEX.md tazelendi; linux npm test yesil; sprint close 009 ile v0.52.0 kapandi; sprint-009 kapanis commit'lerinin defter bagi geriye donuk tamamlandi
- **Kanıt:** linux: YESIL; verify --strict 0 FAIL; ~20 proje 0.52.0 upgrade; baglanan commit'ler: 4ca699f ddb770a 07b6ecd bdb8eae ee54be3 ef8c22f e412870 75f2524 3b432a5 ab98418 d96f7b7

## T-20261225-01 · bitti

- **Tarih:** 2026-12-25
- **Söylenen:** GitHub CI 'verify / keel (push)' hatasını düzelt
- **Anlaşılan:** init.test.mjs:122 Windows CI'da düşüyor: setupGitHooks core.hooksPath'e mutlak yol yazıyor, test .githooks bekliyor
- **Plan:** setupGitHooks'ta git toplevel ile target karşılaştırmasını gerçek yol (realpath + win32 case-insensitive) ile yap
- **Bitti ölçütü:** node --test tests/init.test.mjs yeşil; verify 0 FAIL
- **Mod:** tek ajan — tek kapsam
- **Oturum:** tidal-urchin-98f3
- **Sonuç:** setupGitHooks artik git --show-cdup ile kok kontrolu yapiyor; init.test 10/10 yesil, 8.3 kisa ad repro'su PASS, verify 0 FAIL; f7b59b7 github+gitea develop'a pushlandi
- **Kanıt:** node --test tests/init.test.mjs

## T-20261225-02 · bitti

- **Tarih:** 2026-12-25
- **Söylenen:** Keel icindeki tum komut adlari Ingilizce olsun; Turkce alias'lar geriye uyumlu kalsin
- **Anlaşılan:** ust komutlar (kapat->close, talimat->instruction, adim->step, sohbet->chat, yetenek->capability, ders->lesson, karar->decision, kimlik->identity, yuk->load, arsiv->archive, kesif->recon, surum->release) ve alt komutlar Ingilizce kanonik; eski Turkce adlar alias
- **Plan:** aliases.mjs + dispatch + lib alt komutlar + hook'lar + payload + dokuman/skill/test supurmesi
- **Bitti ölçütü:** node --test yesil, verify 0 FAIL, eski komut adlari calismaya devam eder
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** Komut, alt komut ve bayrakların kanonik adı İngilizce; Türkçe adlar takma ad; eski proje kopyasına eski adlarla konuşulur
- **Kanıt:** 5e7bd27; 97 iş 394 test 0 kırmızı; verify --strict 0 FAIL 0 WARN; flow, alignment, conform, mcp-smoke TAMAM

## T-20261225-03 · bitti

- **Tarih:** 2026-12-25
- **Söylenen:** keele bakım yap kopuk kırık hata topoloji ve iş akışları başlıklarında ana ekseninde baştan değerlendir düzelt
- **Anlaşılan:** Keel'i topoloji (dosya, komut, skill, payload bağları) ve iş akışı (açılış, adım, commit, kapanış, sürüm) ekseninde baştan denetle; kopuk, kırık ve hatalı yerleri düzelt; yarım kalan Q-057 komut adı geçişi bu kırıkların kaynağı olduğu için birlikte bitirilir
- **Plan:** yarım işi devral; testleri yeşile çek; statik bağ taraması; akışı uçtan uca dene; düzelt; kaydet
- **Bitti ölçütü:** node --test yeşil, verify 0 FAIL, doc-check ve graph check temiz
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 2c085565 · 2026-12-25 06:16
- **Sonuç:** Topoloji ve iş akışı denetlendi; bozulan dosya alanları, hook günlüğü, step run seçeneği, iletiler ve belge bağları düzeltildi; topoloji testi eklendi
- **Kanıt:** 5e7bd27; 97 iş 394 test 0 kırmızı; verify --strict 0 FAIL 0 WARN; flow, alignment, conform, mcp-smoke TAMAM

## T-20261225-04 · bitti

- **Tarih:** 2026-12-25
- **Söylenen:** Üçünü de düzelt
- **Anlaşılan:** İncelemenin üç bulgusu: checkpoint --dry-run test kanıtını göstersin, yeni hook eski Keel kopyasında çalışsın, bir projede core.hooksPath ayarlansın; gönderme yok
- **Plan:** checkpoint.mjs ve üç hook düzeltilir, test eklenir, bir projede git config yazılır
- **Bitti ölçütü:** testler yeşil, verify 0 FAIL, bir projede hook koşuyor
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 2c085565 · 2026-12-25 11:09
- **Sonuç:** Önizleme test ve boyut kapılarını koşuyor; hook'lar eski Keel kopyasında eski adları kullanıyor; hook yolu eksik olan projede ayarlandı
- **Kanıt:** 90627cd; 395 test 0 kırmızı; verify --strict 0 FAIL; flow, alignment, conform, mcp-smoke TAMAM

## T-20261225-05 · bitti

- **Tarih:** 2026-12-25
- **Söylenen:** Altısını da düzelt
- **Anlaşılan:** Bağımsız incelemenin altı bulgusu testleriyle düzelir, yerelde commit'lenir; gönderme yok
- **Plan:** Ayırıcı kuralı yalnız komut alan alt komutlarda; eski kopyaya çeviri ikinci sözcüğü ve tek tireyi de kapsar; çelişen bayrak durur; sohbet hook'u iki sürümde çalışır; boşluk tablosu ve testi düzelir
- **Bitti ölçütü:** her bulgunun testi var, takım yeşil, verify 0 FAIL
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 2c085565 · 2026-12-25 13:13
- **Sonuç:** Altı bulgu düzeltildi, her birinin testi var; eski ve yeni projede denendi
- **Kanıt:** 491dddf; pass=397 kirmizi-is=0; verify --strict 0 FAIL; flow, alignment, conform, mcp-smoke TAMAM

## T-20261225-06 · açık

- **Tarih:** 2026-12-25
- **Söylenen:** v0.53.0, önce CI
- **Anlaşılan:** v0.53.0 çıksın: develop GitHub'a gider, CI yeşilse yerelde birleştirme ve etiket, sonra yerel Gitea'ya gönderim; GitHub master ve etiket ile proje yükseltmeleri dahil değil
- **Plan:** bağımsız inceleme, ekosistem taraması, numara, sprint 010, Windows ve Linux testleri, CI, sprint close
- **Bitti ölçütü:** v0.53.0 etiketi yerelde ve Gitea'da, CI yeşil
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 2c085565 · 2026-12-25 13:31
