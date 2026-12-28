# Çalışma Düzeni — oturumun açılışından kapanışına

Bu kılavuz Keel bağlı bir projede işin nasıl ilerlediğini ve hangi adımın atlanamadığını anlatır. Harness (`thin`/`attached`) kipinde komutlar doğrudan global `keel …` ile çalışır ve süreç kayıtları `~/.keel/workspaces/<id>/` altında tutulur (eski `lite`/`full` projelerde `node .agents/bin/keel.mjs …` veya `node scripts/keel.mjs …` geriye dönük çalışmaya devam eder). Ayrıntılı 3-kök mimarisi için Keel deposundaki `docs/harness-runtime.md` dosyasına bakın.

## Bir oturum

| Sıra | Ne yapılır | Komut |
|---|---|---|
| 1 | Açılış raporunu al: durum, yarım kalan iş, eksik seçimler | `keel.mjs open --task "<istek>"` |
| 2 | Söyleneni ve anlaşılanı yaz | `keel.mjs instruction add --said … --understood … --plan … --done-when …` |
| 3 | İşi sıraya yaz ve başlat; büyükse sprint aç | `keel.mjs queue add "<iş>"`, `queue start` · `sprint open <NNN>` |
| 4 | Kodu ve ilgili belgeyi birlikte değiştir | — |
| 5 | Testi kanıt bırakarak koş | `keel.mjs step run -- <test komutu>` |
| 6 | Commit | `keel.mjs checkpoint --message "…" --files a,b` |
| 7 | Talimatı ve işi kapat | `keel.mjs instruction done <T-…> --result … --evidence …` · `queue done` |
| 8 | Oturumu kapat | `keel.mjs close` |

Yanlış anlaşılan istek silinmez, düzeltilir: `keel.mjs instruction correct <T-…> --understood "<doğrusu>"`. Kapanan talimatın işi sürüyorsa yeniden açılır: `keel.mjs instruction reopen <T-…> --note "<neden>"`. Ayrı bir istek için yeni kayıt yaz.

Komut adları İngilizcedir. Eski Türkçe adlar (`kapat`, `talimat`, `adim`, `sohbet`, `yetenek`, `ders`, `karar` …) takma ad olarak çalışmaya devam eder.

## Hangi adım durdurur

Yeni projelerde kapılar açıktır (`agent.config.json` → `sdlc.enforce`). Tam liste ve şu anki durum: `keel.mjs step list`; yalnız eksikler: `keel.mjs step check`.

| Kapı | Nerede durdurur | Gerekçeli geçiş |
|---|---|---|
| Son 24 saatte açılış raporu | checkpoint | yok |
| Yarım kalan önceki oturum | checkpoint | `step takeover --note "<durum>"` |
| Talimat bağı; kayıt defterde ve açık olmalı | checkpoint, commit-msg | `--trivial "<neden>"`; en çok 100 kod satırı (test ve belge sayılmaz; CSS ve HTML yalnız `src/` gibi kod klasöründe sayılır) |
| İş birimi: feat, fix, refactor, perf sıradaki işe ya da açık sprint'e bağlı | checkpoint, commit-msg, kapanış | `--trivial "<neden>"`; aynı sınır |
| Test kanıtı (feat, fix, refactor, perf) | checkpoint | `--no-tests "<neden>"` |
| CHANGELOG ve kullanıcı belgesi | checkpoint, commit-msg, kapanış | `--no-docs "<neden>"` |
| Günlük iş sürüm dalına gitmez | checkpoint, commit-msg | sürümde `--milestone` |
| Sürüm: onay, numara, CHANGELOG, test, CI ve yükseltme beyanı; yüksek riskte inceleme | `sprint close`; onaysız etiket kapanışta | yok |
| Commit kimliği: ajan adı, eksik ya da kayıtlı kimlikten farklı ad geçmez; farklı adı yalnız kullanıcı onaylar (`committer --approve --by <kullanıcı>`). Makineye ek ekip üyesi tanımlamak için `committer --add-member --name "<ad>" --email "<eposta>" --by <kullanıcı>` (listele: `--list-members`, çıkar: `--remove-member`); ajanlar üye ekleyemez veya onaylayamaz. Makine kaydı yoksa genel git config'deki insan kimliği ilk checkpoint'te kendiliğinden kayda işlenir; ajan kimliği asla kayda geçmez | pre-commit, commit-msg, checkpoint | yok |
| Sır: bilinen anahtar biçimleri (GitHub, OpenAI, Anthropic, AWS, Google, GitLab, npm, Slack, Stripe, JWT, NATS) ve özel anahtar başlığı; düz parolayı tanımaz | pre-commit, `git merge`'de commit-msg, gönderilecek her commit için pre-push | örnek değerde satıra `gitleaks:allow` |
| Ortak dal (`master`, `develop`, `main`): uzakta bizde olmayan commit varken gönderilmez, uzaktan silinmez. Kişisel dal serbesttir. Projenin kendi push adımı (ör. Git LFS) `.githooks/pre-push.local` dosyasında çalışır (satır sonu LF olmalı) | pre-push | yok |
| Seçimler kayıtlı ve uygulanmış | kapanış, sürüm | `--allow-open "<neden>"` |

Harness (`thin`/`attached`) projelerinde `.git/hooks/` içine Git'e girmeyen 3 satırlık köprü (`keel hook pre-commit`, `commit-msg`, `pre-push`) kurulur; böylece global `keel-kit` güncellendiğinde tüm projelerin hook'ları anında yeni sürümü kullanır. Eski `lite`/`full` projelerde ise `.githooks/` betikleri projedeki `.agents/bin/keel.mjs` kopyasını çağırır ve `keel upgrade` ile yenilenir. Elle `.agents/bin`'i değiştirmek hizalamayı bozar — yapma.

Gerekçeler commit gövdesine yazılır, sonradan bulunabilir. Kod şunları ölçemez: ajanın sözü doğru anladığı, belgenin doğru olduğu, testin yeterli olduğu, commit tipinin doğru seçildiği, onayı gerçekten kullanıcının verdiği, yazılan CI sonucunun doğru olduğu. `git commit --no-verify` hook'ları atlar; böyle bir commit kapanışta yakalanır; yalnız kapalı talimata bağlandıysa yakalanmaz.

## İş birimi

Checkpoint aktif işi ve açık sprint'i commit gövdesine kendisi yazar (`Work: Q-007, SPR-002`); başka işe bağlamak için `--work Q-NNN`. Düz `git commit` atarken bu satırı sen yazarsın. Küçük düzeltme sprint istemez, sıradaki bir kayıt yeter.

Birden çok işi tek seferde sıraya almak için `queue add --file <dosya>` kullanılır: dosyada satır başına bir iş yazılır, `[Pn]` öneki o satırın önceliğini belirler, `#` ile başlayan ve boş satırlar atlanır, tekrarlar tekilleşir. Analiz ya da tarama çıktısındaki risk listesi bu yolla tek komutta kuyruğa girer. Kaydı kapatan commit (defter dosyası içindeyse), birleştirme, geri alma ve `--amend` durmaz.

## Sürüm

`keel.mjs release` son etiketten beri giren işleri, önerilen numarayı ve eksik şartları gösterir; hiçbir şey yazmaz. Açılış raporu da sürüm dalına gitmemiş iş varsa sayısını söyler.

| Son etiketten beri | Numara |
|---|---|
| Yalnız düzeltme | yama (1.4.2 → 1.4.3) |
| Yeni özellik | ara (1.4.2 → 1.5.0) |
| Bozan değişiklik | 0.x'te ara, 1.0 sonrasında ana (1.4.2 → 2.0.0) |
| Yalnız belge, not, test, oturum kaydı | sürüm yok |

Ajan sürümü hazırlar ve önerir, çıkıp çıkmayacağına kullanıcı karar verir. Onay her numara için ayrı yazılır:

```bash
keel.mjs decision add --class kullanici --what "v1.5.0 sürümü" --scope surum/v1.5.0 --approved-by "<ad>"
keel.mjs sprint close 004 --evidence "CI: <koşu>; yükseltme: <deneme>; inceleme: <kim, ne buldu>" --dry-run
```

Onay yoksa sprint `--no-release` ile kapanır ve `CHANGELOG.md` girdileri `[Unreleased]` altında kalır. Onay gelince aynı sprint `--tag v1.5.0` ile sürüme çevrilir; temiz ağaç istenir ve sprint kapıları yeniden koşar. `git merge` ile elle birleştirilen iş durdurulmaz, açılışta etiketsiz iş olarak görünür.

## Seçimler

Mod, profil, dal stratejisi, paketler ve keşif soruları için kimin karar verdiği künyede durur. Kullanıcı söylediyse `keel.mjs step approve <seçim> --by user`, ajan seçtiyse `--by agent`. Ajanın seçtiği geçer ama her açılış raporunda sunulacak olarak görünür. Değer sonradan değişirse onay düşer.

## Yetenek kurulumu: skill, plugin, MCP, ekip, hook ve diğerleri

Hangi ajan aracı çalışırsa çalışsın kararlar aynı dosyadan okunur: `.agents/capabilities.json`. Ajan ihtiyacı kendi belirler ve gerekçesini yazar; "gerekmiyor" da bir karardır.

Alanlar: skill, plugin, MCP, ekip, persona, alt ajan, hook, talimat dosyası, komut, bellek, bilgi kaynağı, model, izin, zamanlanmış iş, CI ajanı, değerlendirme testi, bütçe, gözlem, ajanlar arası iletişim ve dış eklentilerin güvenlik incelemesi. Listede olmayan ihtiyaç `capability field <ad> --what … --why …` ile eklenir. Çoğu projede çoğu "yok"tur; kanıtı olmayan alanlar tek komutta kapatılır (`capability decide komut,a2a,eval --value yok …`).

İhtiyaç sonradan çıkarsa: projeye yeni teknoloji, veritabanı, LLM bağımlılığı ya da CI girince ilgili karar kendiliğinden yeniden açılır. Açılış ve checkpoint gösterir, kapanış ve sürüm durdurur. Kodun ölçemediği ihtiyacı ajan fark eder ve kararı elle yeniler.

Kaynak sırası: projede var olan → Keel paketi → bilgisayarda kurulu olan → projede üretmek → resmî kaynak → topluluk deposu. Son ikisi kullanıcı onayı, adres, sabit sürüm ve lisans olmadan kaydedilmez. Yetki, ücret ve geri alınması zor kurulum da kullanıcıya sorulur. Keel eklentiyi kendisi indirmez.

```bash
keel.mjs capability list
keel.mjs capability decide mcp --value yok --why "dış sistem yok" --by agent
keel.mjs capability add plugin <ad> --source resmi --url https://… --version 1.2.3 --license MIT --why "…" --by user
```

`keel.mjs capability gap` Keel'in hangi alanda üretici, denetim, deneme, taşıma ya da araç desteği sunmadığını nedeniyle gösterir.

Projede bulunan ama kaydı olmayan MCP sunucusu, plugin, hook ve alt ajan kapanışı durdurur.

## Oturumu kapatmak

`keel.mjs close` şu halkaları sırayla işler ve kırmızıda durur; düzeltip aynı komutu çalıştırınca kaldığı yerden sürer:

1. **denetim** — verify, doküman denetimi, atlanan adımlar, son test sonucu
2. **talimat** — açık kayıt kalmaz; iş yarımsa `--handoff "<neden>"`
3. **iş commit'i** — commit edilmemiş iş dosyası kalmaz
4. **birleştir** — paralel oturumun dalı iş dalına birleşir, oturum kaydı kapanır
5. **sohbet** — döküm yenilenir, özet yazılmış ve son mesaja kadar güncel olmalıdır; gerekmiyorsa `--no-chat "<neden>"`
6. **durum** — `CONTEXT.md` ve `docs/handoff.md` bu oturumda güncellenmiş olmalıdır
7. **durum commit'i**
8. **gönder** — iş dalı yalnız yerel ağdaki depoya gider; internetteki depo için `--push <ad>`, göndermeden kapatmak için `--no-push "<neden>"`

Sürüm dalına birleştirme ve etiket bu zincirde yoktur; onlar `keel.mjs sprint close` işidir.

## Kimlik ve durum

Keel kendini Keel'in kurallarıyla yönetir, ürün de aynı kuralları miras alır. İkisi karışmasın diye açılış raporu ilk satırlarda burasının **Keel mi ürün mü** olduğunu yazar; bunu yalnız `agent.config.json` dosyasından okur. Aynı satır o anki durumu ve o durumda en kolay karıştırılan kuralı söyler (ADR 0044):

| Durum | Ne zaman |
|---|---|
| Keel'i geliştirme | Keel'in ya da türeyen bir Keel'in kendi deposunda |
| yeni Keel türetme | `new-keel` yeni bitti |
| sıfırdan ürün | ürün kuruldu, tarifi henüz yok |
| üründe günlük iş | tarifli üründe olağan çalışma |
| ürünü yükseltme | `upgrade` yazıldı, commit edilmedi |
| projeye Keel ekleme | klasörde Keel yok ya da ilk hizalama commit edilmedi |

`keel.mjs identity` kurulum, yükseltme ve kapı anlarını tek zaman çizgisinde gösterir.

## Komut bağları

Doğru skill'i hatırlamak ajana bırakılmaz. Bir Keel komutu oturumda ilk kez çalışınca, o işin skill'indeki kısa kontrol listesi kendiliğinden görünür; iş bitince sonraki adım söylenir (ADR 0043). İkinci kullanımda susar, komutun asıl çıktısını değiştirmez. Kapatmak için `KEEL_BAG=0`.

Listeyi görmek uygulandığını göstermez; atlanan adımı yine kapılar durdurur.

## İnceleme ve Linux testi

İncelemenin derinliği değişikliğin riskine göre seçilir (ADR 0046):

| Risk | Örnek | Beklenen |
|---|---|---|
| düşük | belge, test | denetimler yeşil |
| normal | olağan kod | testler yeşil |
| yüksek | kapı, giriş ve yetki, ödeme, veri göçü, altyapı | yazan dışında biri inceler; sürüm bunu ister |

- **Zayıflayan test:** test silinir, azalır ya da atlanırsa checkpoint uyarır ve bunu commit gövdesine yazar. Durdurmaz, ama saklanmaz da.
- **Linux:** `keel.mjs linux -- npm test` commit edilmiş hâli yerel bir Linux konteynerinde tam paket olarak dener (Docker isteğe bağlıdır; Keel onu kurmaz, imaj indirmez). Yoksa CI sonucuna bakılır. Bu koşuyu yalnız Keel'in kendi sürümü zorunlu tutar.
- **Denetim kapsamı (`.agents/verify.ignore`):** `verify` içerik denetimleri (linkler, placeholder, i18n) `.gitignore` ve `.agents/verify.ignore` desenlerindeki vendored/üretilmiş ağaçları atlar.

## Kayıt arşivi

Sürüm çıkınca kapanmış talimatlar ve biten işler `.agents/archive/` altında o sürümün klasörüne taşınır. Açık işler yerinde kalır, kimlikler değişmez. Eski bir kaydı `keel.mjs instruction show <T-…>` ile bulursun.

Yükseltme (`upgrade`) sırasında el değmemiş kalkan Keel dosyaları doğrudan silinir (`[kaldır]`); yalnız elle değiştirilmiş veya `--allow-dirty` ile kirli dosyalar `.agentwork/archive/` altına alınır ve en fazla **son 3 yükseltme arşivi** tutulup eskiler otomatik silinir.

## Ders defteri

Aynı hata iki kez yapılmasın diye her ders çözümüyle birlikte yazılır (ADR 0045): ne oldu, neden yakalanmadı, ne değişti, kanıtı ne. Çözümün en güçlüsü seçilir: **otomatik** (kod kendisi yapar), **kapı** (yapılmadan geçilmez), **uyarı**, en son **yazılı kural**.

- Bir talimat düzeltilir ya da yeniden açılırsa, bir commit geri alınırsa Keel bunu görür ve kapanışta dersini sorar. "Ders değil, çünkü…" da geçerli cevaptır: `keel.mjs lesson none --trace <iz> --why "<neden>"`.
- Herkesi ilgilendiren ders `--keel` ile öneri olarak yazılır. Keel'de `keel.mjs lesson apply <ürün klasörü>` önerileri alır; kurala dönüşmesini yalnız sen onaylarsın.
- Ajanın fark etmediği, senin de söylemediğin hatayı kod göremez. Büyük değişiklikte bağımsız inceleme bu yüzden gerekir.

## Sohbet kaydı

`keel chat save --name <konu>` tam dökümü `stateRoot/.agentwork/chats/` altına (git dışı) yazar ve `docs/chats/` altında özet iskeleti açar. İsteğe bağlı olarak `keel setup --chat-hooks` ile arka planda sıfır bekletmeli (`keel chat hook --bg`) otomatik kayıt açılabilir; kapatmak için `keel setup --no-chat-hooks` (ADR 0042, ADR 0053):

| Araç | Düzey | Ne olur |
|---|---|---|
| Claude Code | otomatik | Her yanıttan sonra, bağlam sıkıştırılmadan önce ve oturum biterken yazılır |
| Codex | otomatik | Aynısı; proje güvenilir işaretli olmalı, yeni hook'u bir kez onaylamalısın |
| Devin | otomatik | Oturum kapanırken Devin'in diskteki dökümü (`history_*.md`) bulunur ve çevrilir; `transcript_path` hook yükünde gelmez |
| Kiro, Antigravity | hatırlatmalı | Döküm alınamaz; özeti ajan yazar, `close` boş özeti geçirmez |

Bu yazım model çağırmaz, sohbete bir şey eklemez, token harcamaz. Düzeyi açılış raporu söyler.

Özeti yalnız ajan yazabilir. Özetten sonra yeni mesaj geldiyse `close` ve sürüm durur: `keel.mjs chat new` işlenmemiş mesajları gösterir, özet güncellenir, `keel.mjs chat processed` işaretler.

Okumayı kapatmak için `KEEL_SOHBET=0`.

Bilinen sır kalıpları, e-posta ve IP maskelenir; düz kelimeden oluşan parola tanınmaz. Dökümü git'e almadan önce oku.

Maskeleme Keel'in kopyasında yapılır; aracın diskte tuttuğu ham döküm (Devin'de `%APPDATA%\devin\cli\summaries\history_*.md` gibi) sağlayıcının dosyasıdır, Keel onu maskeleyemez. Bu dosyalar git dışıdır ama diskte maskesiz durur; paylaşılacak makinede ya da senkronize edilen klasörlerde dikkat.

## Paylaşılan depo

Depo herkese açıksa künyeye `"paylasim": "public"` yaz. Bundan sonra aynı bilgisayardaki diğer projelerin adı, gerçek e-posta, kullanıcı klasörü ve iç ağ adresi commit'e giremez. Elle tarama: `keel step secrets`; geçmiş dahil: `keel step secrets history`. Yanlış uyarı veren ad, kullanıcı yapılandırmasındaki `keel/config.json` dosyasına `gizli.haric` listesiyle eklenir.

## Paralel oturumlar, Domain Pack ve istemci tespiti (ADR 0053)

- **Paralel kuyruk:** Birden çok istemci (Devin, Claude Code, Antigravity, Codex) veya sohbet aynı projede çalışırken `keel queue assign <Q-NNN> --session <id>` (posta kutusu bildirimiyle), `keel queue claim <Q-NNN> --session <id>`, `keel queue release` ve `keel queue done --session <id>` kullanılır.
- **İstemci tespiti:** `instruction add`, `decision add`, `lesson add` ve `deliver` kayıtları çalışan istemciyi (`detectAgent`) otomatik olarak `- **Ajan:** <istemci>` alanına işler.
- **Yazılım dışı alanlar (`vcs: none`):** `keel pack init|verify|list` ile sektöre özel Domain Pack üretilir (`packs/ops-generic/` yerleşik referans); commit yerine `keel deliver --summary "…" --approved-by "…"` kullanılır.
- **Kurulum ve yedekleme:** `keel setup` (etkileşimli/parametreli), `keel export --all` / tek proje ve `keel import [--project <yeni-yol>]`.
