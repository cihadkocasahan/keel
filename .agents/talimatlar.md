# Talimat defteri

> Kullanıcı talimatlarının niyet kaydı. Ajan işe başlamadan önce her talimatı buraya yazar: söylenen, anlaşılan, plan ve bitti ölçütü (`keel.mjs instruction add`).
> İş bitince kayda sonuç ve kanıt eklenir (`instruction done`). Commit ve CHANGELOG satırı kimliği (`T-YYYYMMDD-NN`) taşır.
> Söylenen alanı kullanıcının sözünün niyet aktarımıdır (kelime kelime alıntı değil); sır, token, parola ve kişisel yol yazılmaz.

## T-20261225-06 · bitti

- **Tarih:** 2026-12-25
- **Söylenen:** v0.53.0, önce CI
- **Anlaşılan:** v0.53.0 çıksın: develop GitHub'a gider, CI yeşilse yerelde birleştirme ve etiket, sonra yerel Gitea'ya gönderim; GitHub master ve etiket ile proje yükseltmeleri dahil değil
- **Plan:** bağımsız inceleme, ekosistem taraması, numara, sprint 010, Windows ve Linux testleri, CI, sprint close
- **Bitti ölçütü:** v0.53.0 etiketi yerelde ve Gitea'da, CI yeşil
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 2c085565 · 2026-12-25 13:31
- **Sonuç:** v0.53.0 etiketlendi; Windows, Linux ve GitHub CI yeşil; Gitea'ya gönderim kapanış zincirinde
- **Kanıt:** GitHub Actions 51773822984; etiket v0.53.0 5c71207; pass=398 kirmizi-is=0

## T-20261225-07 · bitti

- **Tarih:** 2026-12-25
- **Söylenen:** İkisini de yap: önce GitHub'da yayımla, sonra 14 projeyi yerelde yükselt
- **Anlaşılan:** master ve v0.53.0 etiketi GitHub'a gider; sorunsuz 14 proje yerelde yükselir ve commit'lenir, hiçbiri gönderilmez
- **Plan:** gönder, tek projede dene, kalanlara uygula, doğrula
- **Bitti ölçütü:** GitHub'da etiket, 14 projede sürüm 0.53.0 ve verify 0 FAIL
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 2c085565 · 2026-12-25 18:23
- **Sonuç:** GitHub'da v0.53.0 + master + develop yayimda; filonun geri kalanı 0.53.0'da. Kalan 4 projeden 2'si yukseltip commit'lendi, 1'i git deposu olmadigi icin commit'siz, 1'i kullanicinin surmekte olan calisma agaci yuzunden atlandi
- **Kanıt:** git ls-remote github: v0.53.0 + master 5c71207; agent.config.json keelVersion olcumleri; iki projede chore(keel) upgrade commit'i

## T-20261225-08 · bitti

- **Tarih:** 2026-12-25
- **Söylenen:** sistem-analiz skill'ini keel base paketine ekle, default dagitilsin
- **Anlaşılan:** E0-E8 eksen taksonomisi + analiz.py toplayici; base pack + skills.rules + README
- **Plan:** skill klasoru, payload packs, README, skills.rules
- **Bitti ölçütü:** verify yesil ve commit'li
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** sistem-analiz skill'i base paketinde; init/upgrade ile her projeye dagitiliyor; kopru dizinlerinde (.agents/.claude/.kiro) yayinda
- **Kanıt:** commit 7ca8cc4; payload packs.base; INDEX 60 skill

## T-20261225-09 · bitti

- **Tarih:** 2026-12-25
- **Söylenen:** Devin'de transkript kaydi tetiklenmiyor; Devin history_*.md okuyucusu ve .devin/hooks.v1.json SessionEnd hook'u ile otomatik kayda bagla
- **Anlaşılan:** sohbet.mjs Devin history parser + finder; tools.mjs Devin hook dosyasi ve CHAT_HOOKS; open.mjs SessionStart JSON ciktisi; devin.md adaptoru; test
- **Plan:** Devin transcript_path gondermez; SessionEnd'de APPDATA history dosyasini bul, === MESSAGE N - Role === formatini jsonl'e cevir, chatHook'a bagla
- **Bitti ölçütü:** node --test tests/sohbet.test.mjs tests/tools.test.mjs yesil; Devin projesinde .devin/hooks.v1.json uretiliyor
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** Devin history_*.md okuyucu + .devin/hooks.v1.json SessionEnd/SessionStart hook'u; sohbet tools/open adaptörleri; test yeşil
- **Kanıt:** commit 1a57772; node --test tests/sohbet.test.mjs tests/tools.test.mjs tests/open.test.mjs tests/kapat.test.mjs tests/self-upgrade.test.mjs

## T-20261225-10 · bitti

- **Tarih:** 2026-12-25
- **Söylenen:** committer standardizasyonu hardcoded olmadan; risk kuyrugu queue add ile otomatik siraya girsin
- **Anlaşılan:** makine kaydi yoksa global git kimligini otomatik kaydet; queue add --file toplu ice aktarma; sprint kapanis analizi adimi
- **Plan:** committer.mjs ensureMachineCommitter + guard/bootstrap baglantisi; queue.mjs --file; testler
- **Bitti ölçütü:** node --test tests/committer.test.mjs tests/queue.test.mjs yesil; commit'li
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** committer otomatik makine kaydı + queue add --file; testler 20/20 yesil; commit 9fd8a80
- **Kanıt:** tests/committer.test.mjs tests/queue.test.mjs

## T-20261226-01 · bitti

- **Tarih:** 2026-12-26
- **Söylenen:** skill-packs verify'de 970 WARN (kirik link + i18n) — kullanici: bunlari da temizlemeliyiz
- **Anlaşılan:** kok neden: verify gitin izlemadigi ve icerik sayilmayan agaclari da dokuman denetimine katiyor; cozum Keel kokunde: .gitignore + .agents/verify.ignore dizinlerini icerik taramasinin disinda birakmak
- **Plan:** gitignore.mjs parser yaz; verify.mjs walk + i18n.mjs collect'e bagla; payload'a lib dosyasi ve local regex ekle; keel verify yesil; skill-packs'e upgrade ile tasi
- **Bitti ölçütü:** keel verify 0 FAIL; skill-packs verify --strict WARN sayisi belirgin duser (paketler verify.ignore ile de kapsam disi)
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** gitignore.mjs eklendi; verify.mjs walk + i18n.mjs collect .gitignore ve .agents/verify.ignore dizinlerini atliyor; payload'a lib dosyasi ve local regex verify.ignore eklendi; commit 46a1d06
- **Kanıt:** node scripts/keel.mjs verify -> 0 FAIL 0 WARN

## T-20261226-02 · bitti

- **Tarih:** 2026-12-26
- **Söylenen:** skill script'leri icin dil standardi var mi; py mi mjs mi
- **Anlaşılan:** sistem-analiz toplayicisini Node/.mjs'e port et, skill betik dili kuralini keel-yonetimi'ne yaz
- **Plan:** analiz.mjs portu (Python ciktisiyla birebir dogrula) + SKILL.md guncelle + analiz.py sil + keel-yonetimi kural satiri + CHANGELOG
- **Bitti ölçütü:** node analiz.mjs cikti == python cikti; verify 0 FAIL
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** analiz.py -> analiz.mjs portu; cikti bayt-bayt ayni (skills/ ve kokte dogrulandi); keel-yonetimi'ne skill betik dili kurali; SKILL.md + CHANGELOG guncel
- **Kanıt:** 6d3389f
