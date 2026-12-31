# Talimat defteri

> Kullanıcı talimatlarının niyet kaydı. Ajan işe başlamadan önce her talimatı buraya yazar: söylenen, anlaşılan, plan ve bitti ölçütü (`keel.mjs instruction add`).
> İş bitince kayda sonuç ve kanıt eklenir (`instruction done`). Commit ve CHANGELOG satırı kimliği (`T-YYYYMMDD-NN`) taşır.
> Söylenen alanı kullanıcının sözünün niyet aktarımıdır (kelime kelime alıntı değil); sır, token, parola ve kişisel yol yazılmaz.

## T-20261229-01 · bitti

- **Tarih:** 2026-12-29
- **Söylenen:** agentskills.io'yu keel'de skill ihtiyaçları için ref ekle, plugins.org'u da eklemiştik resources gibi bir şey olsun
- **Anlaşılan:** dış skill/plugin kaynak listesi skills/README.md'ye eklenecek, skill-uretici işaret edecek; commit+push
- **Plan:** skills/README.md Dış kaynaklar bölümü + skill-uretici §7 işareti; commit+push
- **Bitti ölçütü:** README'de kaynak tablosu var, verify temiz, push'landı
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** skills/README.md'ye Dış kaynaklar bölümü eklendi (agentskills.io spec+5 rehber, agent-plugins.org, topluluk repoları, yerel scout); skill-uretici §7 işaret eklendi; ee8c19d+53a9989 develop'da, push'landı
- **Kanıt:** commit ee8c19d, 53a9989; verify 0 FAIL

## T-20261229-02 · bitti

- **Tarih:** 2026-12-29
- **Söylenen:** thin projede docs/adr degisince checkpoint INDEX.md tazelemeye calisiyor ama projede keel.mjs yok, 'scripts/keel.mjs' fallback'i MODULE_NOT_FOUND ile dusuyor
- **Anlaşılan:** checkpoint.mjs INDEX refresh iki yerde projeye gore keel.mjs ariyor; thin/attached projelerde arac yok, kaynak keelRoot kullanilmali; ayrica INDEX.md thin'de yeniden uretilemez (surum 0.0.0, yanlis yollar) — kapi atlanmali
- **Plan:** keelCli'yi gates'deki cli cozumuyle ayni kurala bagla, INDEX refresh'i hasTool(target,'keel.mjs') kosuluna bagla
- **Bitti ölçütü:** thin projede docs/adr iceren checkpoint yesil
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** checkpoint.mjs keel.mjs'i keel kokunden cozuyor; INDEX tazeleme hasTool kosuluna baglandi (thin projede atlaniyor); 302a95d
- **Kanıt:** commit 302a95d

## T-20261229-03 · bitti

- **Tarih:** 2026-12-29
- **Söylenen:** thin projede oturum kapatma
- **Anlaşılan:** doc-check thin projelerde node_modules ve stateRoot ref'lerinde yanlis pozitif veriyor; duzelt
- **Plan:** docFiles node_modules/hidden atla, brokenRefs stateRoot'a da baksin
- **Bitti ölçütü:** thin projede doc-check kirik ref bulmadan TAMAM
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** doc-check artik node_modules/hidden dizinleri atliyor ve stateRoot ref'lerini cozumuyor; ce8b942
- **Kanıt:** commit ce8b942

## T-20261230-01 · bitti

- **Tarih:** 2026-12-30
- **Söylenen:** Deponun değişikliklerini yerelde commit et, push yapma
- **Anlaşılan:** İki yeni skill ve paket kaydı tek commit olur; uzağa gönderilmez
- **Plan:** CHANGELOG yaz, verify, commit
- **Bitti ölçütü:** Commit develop'da, verify 0 FAIL, push yok
- **Mod:** tek ajan — tek kapsam
- **Ajan:** claude-code
- **Sohbet:** 9374ac92 · 2026-12-30 17:22
- **Sonuç:** Commit develop'da, push yok
- **Kanıt:** dbe08d6

## T-20261230-02 · bitti

- **Tarih:** 2026-12-30
- **Söylenen:** Önce kaydet: yalnız bekleyen değişiklikleri yerelde commit et; push ve kod yok
- **Anlaşılan:** Hesap silme kuralını commit et; uzağa gönderilmez
- **Plan:** Sır taraması, seçili dosyalarla commit
- **Bitti ölçütü:** Commit develop'da, push yok
- **Mod:** tek ajan — tek kapsam
- **Ajan:** claude-code
- **Sohbet:** 9374ac92 · 2026-12-30 18:04
- **Sonuç:** Commit develop'da, push yok
- **Kanıt:** cb5ea98

## T-20261230-03 · bitti

- **Tarih:** 2026-12-30
- **Söylenen:** Kullanılan teknolojilerin adı gerekmedikçe arayüzde, mesajda ve tanıtımda geçmesin
- **Anlaşılan:** Altyapı teknolojisi adı görünen metne yazılmaz; lisans bildirimi ve gerekli ad istisna
- **Plan:** arayuz-metni adım 4
- **Bitti ölçütü:** verify temiz
- **Mod:** tek ajan — tek kapsam
- **Ajan:** claude-code
- **Sohbet:** 9374ac92 · 2026-12-30 18:27
- **Sonuç:** kural yazıldı
- **Kanıt:** f6446f0

## T-20261230-04 · bitti

- **Tarih:** 2026-12-30
- **Söylenen:** işlerini bitir kaydet koda geçme
- **Anlaşılan:** Bekleyen metin kuralı commit edilir; uzağa gönderilmez
- **Plan:** Tek commit
- **Bitti ölçütü:** Çalışma ağacı temiz
- **Mod:** tek ajan — tek kapsam
- **Ajan:** claude-code
- **Sohbet:** 9374ac92 · 2026-12-30 19:09
- **Sonuç:** Terim kuralı commit edildi
- **Kanıt:** commit f382b66

## T-20261230-05 · bitti

- **Tarih:** 2026-12-30
- **Söylenen:** Retrospektif ve retrofit bizim talimatlarda olsa iyi olur, her yerde
- **Anlaşılan:** Kural ortak talimata ve Keel akışına eklenir
- **Plan:** sync-rules CANONICAL, keel-akis satırı
- **Bitti ölçütü:** Beş araçta güncel, verify temiz
- **Mod:** tek ajan — tek kapsam
- **Ajan:** claude-code
- **Sohbet:** 9374ac92 · 2026-12-30 21:31
- **Sonuç:** Kural beş aracın ortak talimatında ve keel-akis içinde; sözlük eklendi
- **Kanıt:** ortak kural kaynağı bc51067

## T-20261231-01 · bitti

- **Tarih:** 2026-12-31
- **Söylenen:** oturum aç; retrospektif/retrofit ile ilgili varsa bak; keel'de geliştirme geri dönüşlerini gözden geçir
- **Anlaşılan:** Oturum açılışı tamamlandı; retrospektif/retrofit işi ve kayıtlı geri dönüşler taranacak
- **Plan:** session-retro + lessons/queue/decisions taraması, bulguları raporla
- **Bitti ölçütü:** Taranan kaynaklar ve bulgular kullanıcıya raporlanır
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** session-retro + lessons + talimat + decisions + queue + mem0 REST tarandı; bulgular raporlandı, retrofit kapsamı T-20261231-02 ile kapatıldı
- **Kanıt:** bu oturum raporu; kalan adaylar (verification kapısı, bayat devirler, CONTEXT boyutu) kuyruğa yazılmadı — kullanıcı kararı bekliyor

## T-20261231-02 · bitti

- **Tarih:** 2026-12-31
- **Söylenen:** keelin kendisini retrospektif/retrofit açılarından değerlendir; keel geliştirirken bu değerlendirme talimatlarını ekle; ürünlerde de geçerli olsun
- **Anlaşılan:** Keel geliştirme akışına retrospektif+retrofit değerlendirme adımı eklenecek ve ürünlere de taşınacak
- **Plan:** lifecycle/session-close/AGENTS.md + payload şablonlarına kural işleme, verify
- **Bitti ölçütü:** Kural hem keel kökünde hem ürün şablonlarında kayıtlı, verify 0 FAIL
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** Retrospektif+retrofit kapanış kapısı lifecycle.md 4a, orchestration.md §9, session-close adım 10, AGENTS.md §6 ve project-agents.md şablonuna işlendi; payload üzerinden ürünlere taşınır
- **Kanıt:** commit 9f78032, verify 0 FAIL

## T-20261231-03 · bitti

- **Tarih:** 2026-12-31
- **Söylenen:** Q-111: session end --verification kanitini zorunlu kil
- **Anlaşılan:** session end dogrulama kaniti olmadan kapanamaz; --allow-unverified kacisi var
- **Plan:** session.mjs kapisi + test guncellemeleri + orchestration ornegi
- **Bitti ölçütü:** session.test.mjs yesil, verify 0 FAIL
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** session end --verification zorunlu + --allow-unverified kacisi; testler guncellendi, kapi yesil
- **Kanıt:** commit bdeb585, session.test.mjs 11/11

## T-20261231-04 · bitti

- **Tarih:** 2026-12-31
- **Söylenen:** Q-114: klasor reorganizasyonu yol-kaymasi denetimi, keel + local setup
- **Anlaşılan:** payload rewriteOnly bayat yolu duzeltilecek, olu skill kopruleri onarilacak, preventive payload butunluk testi eklenecek
- **Plan:** payload.json + manifest.test.mjs + link-skills onarimi + CHANGELOG
- **Bitti ölçütü:** manifest.test yesil, verify 0 FAIL, kopru hedefleri gecerli
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** rewriteOnly duzeltildi, 3 olu kopru onarildi, payload butunluk testi eklendi
- **Kanıt:** commit aa9fab6, manifest.test 9/9, verify 0 FAIL

## T-20261231-05 · bitti

- **Tarih:** 2026-12-31
- **Söylenen:** Q-113: CONTEXT.md 16 KB sinirini asti, eski simdi neredeyiz kayitlari arsive tasinacak
- **Anlaşılan:** 'Simdi neredeyiz' bolumu 16 KB sinirinin altinda kalir; eski kayitlar docs/handoffs arsivine tasinarak erisilebilir kalir
- **Plan:** Eski bulletlari docs/handoffs/2026-12-31-context-arsivi.md'ye tasimak, CONTEXT.md'de arsiv pointer'i birakmak
- **Bitti ölçütü:** CONTEXT.md <= 16384 byte ve verify 0 FAIL
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** Eski now-bullets docs/handoffs/2026-12-31-context-arsivi.md'ye tasindi, CONTEXT.md 16673->14296 byte
- **Kanıt:** commit 93035b5

## T-20261231-06 · bitti

- **Tarih:** 2026-12-31
- **Söylenen:** Q-111: session end --verification kapisi end --merge ve uzak handIn yollarinda da zorunlu olmali
- **Anlaşılan:** endGuard icinde dogrulama kontrolu; --allow-unverified kacak yolu ucte de ayni
- **Plan:** endGuard'a verification sarti ekle, karsiligi testleri guncelle, belgeleri duzelt
- **Bitti ölçütü:** merge/handIn yollari da kanitsiz kapanisi reddeder; session testleri yesil
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** endGuard'a --verification sarti eklendi; end, end --merge ve uzak handIn ucte de kanitsiz kapanisi reddediyor; testler guncellendi
- **Kanıt:** commit 34c2654; node --test session-worktree+remote+session+retro: 22/22 yesil (retro 3/3 ayri dogrulandi)

## T-20261231-07 · bitti

- **Tarih:** 2026-12-31
- **Söylenen:** v0.63.0 surum onay kaydi (K-054/K-055) commit'i
- **Anlaşılan:** Kullanici onayi decisions.md'ye islendi
- **Plan:** decision add + commit
- **Bitti ölçütü:** onay kaydi commit'lendi
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** K-054/K-055 onay kaydi decisions.md'ye islendi
- **Kanıt:** f875ba8

## T-20261231-08 · bitti

- **Tarih:** 2026-12-31
- **Söylenen:** CI node-only job kirmizi: adopt/agents-index/load testleri AGENTS.md boyutu ve adopt manual'a dusmesinden kirildi
- **Anlaşılan:** rewriteOnly retarget sonrasi adopt eski AGENTS.md boilerplate'ini tanimiyor; AGENTS.md 16384 byte sinirini asiyor
- **Plan:** blockHistory'ye AGENTS.md.tpl gecmisi ekle, knownLines'a rewrite'li varyantlar; AGENTS.md maddeyi kisalt
- **Bitti ölçütü:** adopt/agents-index/load testleri yesil, AGENTS.md < 16384 byte
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** adopt.mjs blockHistory+knownLines fix; AGENTS.md 16317 byte; 3 test dosyasi yesil
- **Kanıt:** node --test tests/adopt.test.mjs 8/8, agents-index+load 5/5
