# Talimat defteri

> Kullanıcı talimatlarının niyet kaydı. Ajan işe başlamadan önce her talimatı buraya yazar: söylenen, anlaşılan, plan ve bitti ölçütü (`keel.mjs instruction add`).
> İş bitince kayda sonuç ve kanıt eklenir (`instruction done`). Commit ve CHANGELOG satırı kimliği (`T-YYYYMMDD-NN`) taşır.
> Söylenen alanı kullanıcının sözünün niyet aktarımıdır (kelime kelime alıntı değil); sır, token, parola ve kişisel yol yazılmaz.

## T-20261226-09 · bitti

- **Tarih:** 2026-12-26
- **Söylenen:** keel'e proaktif yonlendirme eksenleri eklensin (is degerlendirmesi, oneri etiketleri)
- **Anlaşılan:** yeni skill is-degerlendirmesi + orkestrasyon kayitlari; advisory blok, onay kapisi degil
- **Plan:** new-skill ile uret, icerigi doldur, keel-akis+AGENTS.md+skills.rules isle, verify yesil
- **Bitti ölçütü:** verify 0 FAIL ve skill acilis raporunda gorunur
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** is-degerlendirmesi skill'i eklendi; orchestration advisory blok olarak isliyor
- **Kanıt:** skills/is-degerlendirmesi/SKILL.md mevcut; Q-086/087 commit'leri

## T-20261228-03 · bitti

- **Tarih:** 2026-12-28
- **Söylenen:** step check thin profili tanimiyor; 19 thin projede close kapisi kirmizi
- **Anlaşılan:** step.mjs profil kontrolune thin/attached destegi; karari workspace state veya keel.json'dan oku
- **Plan:** step.mjs + profile.mjs incele, failing test, fix, testler
- **Bitti ölçütü:** thin profilli projede step check profil satiri cikmaz; npm test yesil
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** step.mjs thin/attached profil taniyor; onaylar keel.json'a yaziliyor
- **Kanıt:** step.test 'thin profil' testi yesil; commit 2035455 oncesi de geciyordu

## T-20261228-04 · bitti

- **Tarih:** 2026-12-28
- **Söylenen:** Harici thin projede bulunan keel hatalari: capability decide onceki karari eziyor, step apply mod kapilarini thin state'e isleyemiyor, findBlock attribute'lu keel:begin tanimiyor
- **Anlaşılan:** Uc ince duzeltme: capability karar korumasi, mod cozumunun motor fallback'i, blok isareti regex'i; hepsi testli
- **Plan:** capability.mjs + mode.mjs + block.mjs + conform.mjs duzeltmeleri ve block/mode/capability testleri (yapildi)
- **Bitti ölçütü:** npm test yesil; thin projede adopt/upgrade/capability/step apply dogru calisir
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** capability karar korumasi, mod motor fallback, blok regex duzeltmeleri uygulandi
- **Kanıt:** ilgili commit'ler develop'da; thin projelerde dogrulandi

## T-20261228-05 · bitti

- **Tarih:** 2026-12-28
- **Söylenen:** Q-086: ise gore hareket tarzi (rol) tanimlari, agent new --role, coklu runtime alt ajan dosyasi, birlesik is panosu ve keel version komutu
- **Anlaşılan:** Roller runtime-agnostic .agents/roles/ sozlesmeleri; agent new role enjekte eder; her runtime icin alt ajan dosya bicimi adaptore islenir; board komutu queue+session+workflow+mail birlestirir; version komutu eklenir
- **Plan:** 1) spec yaz (ask/fill spec) 2) rol dosyalari + agent.mjs --role 3) runtime arastirmasi + adaptör/esleme 4) board + version komutlari 5) testler + docs
- **Bitti ölçütü:** npm test yesil; agent new --role rol bolumunu enjekte eder; board tek komutta durum gorunumu verir; verify 0 FAIL
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** 5 rol sozlesmesi (.agents/roles/), agent new --role + 4 runtime dosya uretimi (claude-code/devin/kiro/antigravity; codex kayit-only), board birlesik gorunum, version/--version komutu; adaptörler gercek mekanizmalarla guncel
- **Kanıt:** commit 0020bba; tests/agent-roles.test.mjs 5/5; verify --strict 0 FAIL; INDEX guncel; github/develop push'lu

## T-20261228-06 · bitti

- **Tarih:** 2026-12-28
- **Söylenen:** Q-087: mod->rol eslemesi orchestration tablosu + recon rol onerisi
- **Anlaşılan:** asama->onerirol tablosu orchestration.md'ye; recon agent onerisinde --role <rol> onerisi
- **Plan:** 1) orchestration.md rol tablosu 2) repo-scan agent onerisine rol 3) test
- **Bitti ölçütü:** npm test yesil; recon onerisi --role icerir; verify 0 FAIL
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** asama->rol tablosu orchestration.md'de; recon agent onerisinde --role builder; working-guide guncel
- **Kanıt:** commit 4f31dd7; repo-scan.test 7/7; verify 0 FAIL

## T-20261228-07 · bitti

- **Tarih:** 2026-12-28
- **Söylenen:** eski kurulum yok, tek makine, geriye donukluk yukunu kaldir
- **Anlaşılan:** agent-env-setup ada ait config/env/card-aliased katmanlari kaldirilir; KEEL_HOME tek yazilan degisken
- **Plan:** util/install/committer/verify/verify.ps1/memory-sink/install.ps1 + testler
- **Bitti ölçütü:** agent-env-setup referansi kodda kalmaz, install+committer testleri yesil
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** agent-env-setup katmani kaldirildi: config/env/card alias'lari Q-091'de temizlendi, %APPDATA% kalintisi silindi
- **Kanıt:** commit 2688010; kullanici onayli temizlik

## T-20261228-08 · bitti

- **Tarih:** 2026-12-28
- **Söylenen:** hook'larda cmd penceresi flash'i gorunuyor, baska bir harness bunu cozmustu
- **Anlaşılan:** host hook spawn'unda konsol aciyor; pythonw+CREATE_NO_WINDOW sarmalayicisi ile stdin/stdout korunarak gizlenir
- **Plan:** keel-hidden.py'yi keele gom, pythonw varsa hook komutlarini ona cevir, yoksa node fallback
- **Bitti ölçütü:** hook dosyalari pythonw bicimi, pythonw yoksa node bicimi; testler yesil
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** pythonw+CREATE_NO_WINDOW sarmalayici eklendi (Q-090); host tarafi cmd sarmasi kaldi, PostCompaction hook'u kullanici karariyla kaldirildi
- **Kanıt:** commit 5ddb807; scripts/keel-hidden.py

## T-20261228-09 · bitti

- **Tarih:** 2026-12-28
- **Söylenen:** eski kurulum yok, geriye uyumluluk yukunu temizle; kit alias, kitVersion, env alias, ps1, migrations/archive
- **Anlaşılan:** tek kullanici bu PC; compat katmani ve legacy dosyalar silinir, repo inceltilir
- **Plan:** kit.mjs ve shim'leri kaldir, env alias okumalarini sok, testleri guncelle, ps1/migrations/archive triaj
- **Bitti ölçütü:** compat referanslari yok, testler yesil, verify 0 FAIL
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** Q-091 repo inceltme tamam: kit.mjs/alias/env temizligi, ps1/migrations/archive triaj kararlari
- **Kanıt:** commit'ler 2688010, ead92d5, ba62a3a, c5c4b45, f878c65

## T-20261228-10 · bitti

- **Tarih:** 2026-12-28
- **Söylenen:** thin projelerde step check paket kapisi hicbir zaman gecmiyor
- **Anlaşılan:** paket skill'leri thin/attached'ta projeye yazilmaz, motor skills/ altindan okunur; kapi proje skills/ ariyor
- **Plan:** step.mjs'te managed modda skill kokunu motor kokune cevir
- **Bitti ölçütü:** thin proje step check'te paket eksikleri düşer, step.test yeşil
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** step.mjs managed modda skill kökünü motor köküne çeviriyor; pilot thin projenin paket kapıları temizlendi
- **Kanıt:** commit 2035455; step.test 10/10; pilot step check 3 eksik (hepsi insan/oturum)

## T-20261228-11 · bitti

- **Tarih:** 2026-12-28
- **Söylenen:** attach idempotent degil; codex hook dosyalari normalize edilmiyor
- **Anlaşılan:** yeniden attach thin manifest alanlarini (secimler, skillPacks, sdlc, strictHooks, pack) dusuruyor; normalizeAgentHookFiles .codex/hooks.json'i kapsamiyor
- **Plan:** manifest'i existingThin uzerine kur; codex hooks dosyasini hookFiles listesine ekle; test ekle
- **Bitti ölçütü:** harness.test re-attach senaryosu yesil, pilot projede alanlar korunuyor
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** manifest existingThin uzerine kuruldu; codex hooks normalize kapsamina alindi; re-attach testi eklendi
- **Kanıt:** commit 133f094; harness.test 4/4

## T-20261228-12 · bitti

- **Tarih:** 2026-12-28
- **Söylenen:** thin projelerin step check borcu toplu kapatilsin
- **Anlaşılan:** 20 workspace'te mekanik bulgular (onaylar, capability kararlar, hook kayitlari, paket secimi, takeover, talimat) ajan tarafindan kapatilir; insan bagli bulgular raporlanir
- **Plan:** attach normalize + step takeover + capability add/decide + approve/apply + packs kararlari; Q-092/Q-093 ile bulunan iki ince hata duzeltildi
- **Bitti ölçütü:** her projede step check insana bağlı bulgulara düşer; en temiz proje tamamen yeşil
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** 20 thin projede mekanik karar-kaydi borcu kapatildi; iki keel bug'i (Q-092 paket kapisi, Q-093 attach idempotent) duzeltildi
- **Kanıt:** fleet.log: tüm projeler 0-6 bulguya indi; bir proje TAMAM; commit'ler 2035455, 133f094, b440d41

## T-20261228-13 · açık

- **Tarih:** 2026-12-28
- **Söylenen:** chatHooks ayari olu kod, hook flaşlari icin opt-out gerek
- **Anlaşılan:** setup chatHooks yaziyor ama hicbir kod okumuyor; false ise sohbet hook'lari kurulmamali
- **Plan:** chatHooksEnabled() harness'e, ensureChatHooks strip yolu, normalizeAgentHookFiles chatOff, test
- **Bitti ölçütü:** tools.test 8/8, kapali ayarda hook'lar sokuluyor
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin

## T-20261228-14 · açık

- **Tarih:** 2026-12-28
- **Söylenen:** sohbet hook'u docs/chats'a doldurulacak iskeleti birakip diger oturumlarin verify/close kapilarini blokluyor; iskelet yalniz save/close sirasinda olusmali
- **Anlaşılan:** chat hook/export artik ozet iskeleti acmaz, yalniz dokum yazar; iskelet chat save/close'da olusur ve ayni akista doldurulur; ozet konumu profile gore docs/chats (normal) veya .agentwork/chats (thin/attached)
- **Plan:** chat.mjs: summary:false hook'ta, summaryDirFor/allSummaries, pendingMessages '(ozet yok)', chatProblems untracked-draft suzgeci korunur; testler + SKILL.md + CHANGELOG
- **Bitti ölçütü:** chat.test+close.test yesil, step run kanitli, commit'li
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
