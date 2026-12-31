# Talimat defteri

> Kullanıcı talimatlarının niyet kaydı. Ajan işe başlamadan önce her talimatı buraya yazar: söylenen, anlaşılan, plan ve bitti ölçütü (`keel.mjs instruction add`).
> İş bitince kayda sonuç ve kanıt eklenir (`instruction done`). Commit ve CHANGELOG satırı kimliği (`T-YYYYMMDD-NN`) taşır.
> Söylenen alanı kullanıcının sözünün niyet aktarımıdır (kelime kelime alıntı değil); sır, token, parola ve kişisel yol yazılmaz.

## T-20261231-09 · bitti

- **Tarih:** 2026-12-31
- **Söylenen:** Q-116: Windows'ta hook komutlari gorunur konsol penceresi aciyor; Python'suz ortamlarda da cozum olsun, local setup ve keel'de duzelt
- **Anlaşılan:** pythonw'a bagimli gizli sarmalayici yerine her Windows'ta var olan wscript.exe + JScript (keel-hidden.js) birincil olsun; pythonw+keel-hidden.py yedek kalsin; hook yazimi, tanima regex'leri, temizlik ve dokuman tek yerde tutulsun
- **Plan:** keel-hidden.js (wscript WSH) yaz; util'e wscriptAvailable; tools.mjs hiddenHook wscript/pythonw/null; harness thin hook normalizasyonu iki bicimi de tanisin; payload lite.files'a .js mapping; testler guncellensin; verify + commit
- **Bitti ölçütü:** Windows'ta pythonw olmasa bile hook komutlari wscript ".agents/bin/keel-hidden.js" bicimiyle kurulur; node --test tools+harness yesil; verify 0 FAIL
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** wscript+keel-hidden.js birincil sarmalayici; Exec pipe deadlock ve StdOut OEM kodlama tuzaklari dosya yonlendirme + KEEL_ASCII_OUT ile asildi
- **Kanıt:** node --test tools+harness+session 24/24 yesil; verify 0 FAIL; canli wscript smoke: Devin JSON saf-ASCII gecerli, chat hook rc=0

## T-20261231-10 · bitti

- **Tarih:** 2026-12-31
- **Söylenen:** sonda da hata var kontrol edelim: Run failed: verify - develop (bd0051f); orada oturum acalim; onu devral
- **Anlaşılan:** Onceki oturum devralinir; v0.63.1 GitHub CI kirmizisinin kok nedeni bulunur ve tekrari onlenir
- **Plan:** CI gunlugu; release kapisina kart/plugin/package surum uyumu; test; GitHub kosusu
- **Bitti ölçütü:** Testler yesil, GitHub develop kosusu yesil
- **Mod:** tek ajan — tek kapsam
- **Ajan:** claude-code
- **Oturum:** prime-spruce-3237
- **Sohbet:** ec210301 · 2026-12-31 06:55
- **Sonuç:** CI kirmizisi giderildi; push oncesi denetim ve Docker kosusu eklendi
- **Kanıt:** GitHub CI 52931464935 yesil (ac9c480)

## T-20261231-11 · bitti

- **Tarih:** 2026-12-31
- **Söylenen:** Once kapilari duzelt: Q-121, Q-122 ve Q-123 yerelde; push yok
- **Anlaşılan:** Oturumlu commit CHANGELOG alir, oturum kapsami genisler, kucuk is istisnasi ozellik ve testsiz kod gecirmez
- **Plan:** checkpoint, session, safety/step; testler; ADR 0054; belgeler
- **Bitti ölçütü:** Windows ve Docker testleri yesil, yerel commit
- **Mod:** tek ajan — tek kapsam
- **Ajan:** claude-code
- **Sohbet:** ec210301 · 2026-12-31 08:17
- **Sonuç:** Q-121, Q-122, Q-123 kapandi (ADR 0054)
- **Kanıt:** d2a197d; Docker Linux 451/452 (1 atlandi), Windows 452/452

## T-20261231-12 · bitti

- **Tarih:** 2026-12-31
- **Söylenen:** Denetime devam: skill, sablon ve kilavuzlari kodla karsilastir; push yok
- **Anlaşılan:** Belgelerin soyledigi komut, secenek ve davranis kodla iki yonlu karsilastirilir, farklar duzeltilir ve test kalici olur
- **Plan:** komut/secenek, sablon-sema, kilavuz, skill taramasi; duzeltme; tests/doc-commands.test.mjs
- **Bitti ölçütü:** Yeni test ve tam paket yesil, yerel commit
- **Mod:** tek ajan — tek kapsam
- **Ajan:** claude-code
- **Sohbet:** ec210301 · 2026-12-31 09:13
- **Sonuç:** Belgeler, skill'ler, sablonlar ve help kodla eslendi; kalici test eklendi
- **Kanıt:** abd6cb4; Docker Linux 454/455 (1 atlandi); Windows ilgili testler yesil

## T-20261231-13 · bitti

- **Tarih:** 2026-12-31
- **Söylenen:** Islevsiz secenekleri islevli hale getir; notlari dogrula; kirik ve yavas testleri duzelt; karar sistemlerine her yerinden el at; test gecerse commit, merge, push, oturumu kapat, yerel Keel'i guncelle; atlama yok
- **Anlaşılan:** Q-124 secenekler calisir; Q-125 test suresi olculup dusurulur; Q-126 not, ders ve kapilar gercekten denenir; sonra push, CI, master birlestirme, yerel kurulum, kapanis
- **Plan:** Q-124, Q-125, Q-126, push/CI, merge, keel update, Q-118, close
- **Bitti ölçütü:** Testler ve CI yesil, master ve develop uzakta, yerel Keel guncel, oturum kapali
- **Mod:** tek ajan — tek kapsam
- **Ajan:** claude-code
- **Sohbet:** ec210301 · 2026-12-31 09:34
- **Sonuç:** Secenekler, test suresi ve kapilar tamam; develop ve master iki uzakta; yerel Keel kuruldu
- **Kanıt:** Docker 461 gecti; CI 52931464935; master f42de30

## T-20261231-14 · bitti

- **Tarih:** 2026-12-31
- **Söylenen:** yani islevsizleri islevli hale getirsek; yerel Keel'i guncelle; buyuk isler bitene kadar durma
- **Anlaşılan:** keel upgrade bagli (thin/attached) projede calissin, tek komutla butun bagli projeler yukselsin; sonra 31 proje yukseltilsin
- **Plan:** harness.mjs upgradeManaged + upgrade --all, workspaces surum gosterir, test, kilavuz, dry-run, uygulama
- **Bitti ölçütü:** Temiz bagli projeler guncel surumde, atlananlar raporlu
- **Mod:** tek ajan — tek kapsam
- **Ajan:** claude-code
- **Sohbet:** ec210301 · 2026-12-31 10:53
- **Sonuç:** keel upgrade bagli projede ve --all ile calisir; 16 proje yukseldi, 15 atlandi
- **Kanıt:** tests/harness.test.mjs; upgrade --all --dry-run: 16 guncel, 15 bekliyor

## T-20261231-15 · bitti

- **Tarih:** 2026-12-31
- **Söylenen:** Küçük eksikleri düzelt: güncelleme sonrası hatırlatma ve kırılan CONTEXT.md bağlantıları
- **Anlaşılan:** keel update eski sürümle bağlı projeleri bildirir; attached geçişi CONTEXT.md bağlantılarını düz metne çevirir; önceden kırılanlar upgrade --fix-links ile onarılır
- **Plan:** update.mjs, harness.mjs, test, belge; sonra temiz bağlı projelerde onarım
- **Bitti ölçütü:** testler geçer, Süzek verify temiz
- **Mod:** tek ajan — tek kapsam
- **Ajan:** claude-code
- **Sohbet:** ec210301 · 2026-12-31 16:25
- **Sonuç:** update hatırlatması, geçişte ve --fix-links ile bağlantı onarımı, dizin sürümü ve bellek notu yeri; dört projede uygulandı
- **Kanıt:** tests/harness.test.mjs, tests/update.test.mjs; Süzek verify 0 FAIL

## T-20261231-16 · bitti

- **Tarih:** 2026-12-31
- **Söylenen:** Önce hook'u düzelt; gönderim ve kurulum bekler
- **Anlaşılan:** hook keel'i PATH'te bulamazsa bilinen kurulum klasörlerine bakar; aynı sürümde de eski hook yenilenir
- **Plan:** harness.mjs hookScript ve upgradeManaged, test, belge
- **Bitti ölçütü:** PATH'siz commit denetlenir, tam test geçer; push ve kurulum yok
- **Mod:** tek ajan — tek kapsam
- **Ajan:** claude-code
- **Sohbet:** ec210301 · 2026-12-31 16:53
- **Sonuç:** hook bilinen kurulum klasörlerine bakar; upgrade eski hook'u yeniler
- **Kanıt:** tests/harness.test.mjs Q-129; PATH'siz gerçek commit denemesi

## T-20261231-17 · bitti

- **Tarih:** 2026-12-31
- **Söylenen:** git testinden geçecekse gönder kur yenile merge et sürüm çık ne gerekirse yap
- **Anlaşılan:** GitHub CI yeşilse v0.64.0 çıkar, master'a birleşir, iki uzak depoya gider, yerel Keel kurulur, bağlı projeler yenilenir
- **Plan:** bağımsız inceleme, sürüm hazırlığı, CI, sprint close, push, kurulum, upgrade
- **Bitti ölçütü:** etiket iki depoda, CI yeşil, kurulu keel 0.64.0, temiz projeler güncel
- **Mod:** tek ajan — tek kapsam
- **Ajan:** claude-code
- **Sohbet:** ec210301 · 2026-12-31 17:14
- **Sonuç:** v0.64.0 hazırlandı; bağımsız incelemenin bulguları düzeltildi; gönderim, etiket ve kurulum sprint kapanışında
- **Kanıt:** docs/sprint-024.md; tests/harness.test.mjs

## T-20261231-18 · bitti

- **Tarih:** 2026-12-31
- **Söylenen:** Kalan küçük not, eski sürümlü worktree yükseltilince kaydın o klasöre dönmesi: düzelt
- **Anlaşılan:** worktree'den yükseltme kayıttaki ana klasörü değiştirmez; v0.64.0'a girer
- **Plan:** attachProject kaydı, test
- **Bitti ölçütü:** test geçer, sürümde
- **Mod:** tek ajan — tek kapsam
- **Ajan:** claude-code
- **Sohbet:** ec210301 · 2026-12-31 17:49
- **Sonuç:** kayıt ana klasörde kalır
- **Kanıt:** tests/harness.test.mjs bağımsız inceleme
