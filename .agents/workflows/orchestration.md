# Orkestrasyon — Subagent, Swarm, Ekip ve Döngü Sözleşmesi

> Bu dosya Keel tarafından her projeye (`lite` ve `full`) otomatik yerleştirilir.
> Amaç: ajanın işi tek başına geçiştirmesini değil, işin boyutuna göre **ekip (`TEAM.md`), alt ajan (subagent/swarm) ve sınırlı doğrulama döngüsünü** tutarlı kullanmasını sağlamaktır.

Birden çok oturumda ilerleyecek bir iş için proje kökünde `node scripts/workflow.mjs help` ile kalıcı iş akışı komutlarını aç. `start --recipe lite` sıralı hazırlık ve doğrulama, `start --recipe full` paralel kontroller ve bağımsız inceleme üretir. Ana ajan adımı ve araç yetkilerini devreder. Çalışan ajan `claim` ile adımı alır, dosya kapsamını `node scripts/keel.mjs session start` ile açar ve `complete` ile kanıt referansını teslim eder. `inspect` ve `follow` ortak durumu gösterir. Kabul kapıları için `node scripts/keel.mjs project-workflow` ve `checkpoint` komutlarını kullan.

## 0. Başlamadan karar ver: stack → yetenek → ekip → alt ajan → eksik

Kodlamaya veya doküman yazmaya geçmeden `keel session open` çalıştır: 1–3. adımları ve ölçümü makine yapar, tek satırlık raporu (`Stack / Skill / Ekip / Mod / Eksik`) yazar. Raporu ilk cevabına aynen koy; komut çalışmazsa aşağıdaki adımları elle uygula.

1. **Stack:** `AGENTS.md` §4 ve `agent.config.json` içindeki stack/tür bilgisini oku. Belirsizse uydurma; `[?]` yaz ve `CONTEXT.md` → Açık sorular'a ekle.
2. **Yetenek:** `skills/`, `.agents/skills/` ve `teams/*/members/` altındaki `SKILL.md` dosyalarının yalnız `description` satırlarını listele (PowerShell gerekmez: dizini listele, frontmatter'ı oku). Stack ve görev türüyle eşleşeni seç, tamamını oku; eşleşmeyenleri açma. Seçimi `Skill: <ad> — neden` diye yaz.
3. **Ekip:** `.agents/project-workflow.json` ve `teams/*/TEAM.md` oku. Görev bir ekibin kapılarına uyuyorsa kapıları sırayla yürüt; `node scripts/keel.mjs team` çalışmıyorsa TEAM.md'deki "→ beklenen" satırlarını elle sırala. Önceki kapı geçmeden sonrakini açma.
4. **Mod:** Karar `keel session open` çıktısındaki `Mod:` satırıdır — Keel deterministik kuralıyla verir (plandaki bağımsız kapsam sayısı, dosya çakışması, alt ajan araç kaydı; Keel'in modplan modülü); ajanın kendi tahmini geçersizdir. `subagent` önerisi ve parçaları `keel.mjs instruction add` kaydına da yazılır. Araç kaydı "alt ajan yok" ise fiilî mod `tek ajan`dır; yapılmamış paralel işi yapılmış gibi anlatma.
5. **Eksik:** Uyan skill veya ekip yoksa uydurma. Tekrarlayan iş ise projeye `skills/<ad>/SKILL.md` ekle (iskelet ve kurallar: `skills/README.md`; `name` + `description` frontmatter'ı zorunlu; en fazla 2–4 proje skill'i). Tek seferlik eksik bilgi ise `[?]` ile işaretle ve Açık sorular'a yaz.
6. **Ölçüm:** `node scripts/keel.mjs verify` çalıştır (PowerShell gerekmez). Node yoksa ölçülemediğini **risk** olarak yaz, "doğrulandı" deme.

## 1. Çalışma Modu Seçimi (İsteğe Bağlı Değil, İşin Boyutuna Göre)

| Durum | Zorunlu Mod | Kural |
|---|---|---|
| Tek dosya / küçük düzeltme | **Tek Ajan** | Doğrudan uygula, doğrula, bitir. |
| 2+ bağımsız modül, paralel araştırma veya farklı uzmanlık | **Subagent / Swarm** | `open`'un `Mod:` kararı `subagent` önerdiyse ve araç kaydı "var" ise bağımsız işleri paralel yürüt. Derinlik en fazla **3** (`ana ajan → takım lideri/usta → çırak`, ADR 0057; çırak açmaz). |
| İş `Review`/`Release` aşamasında (birleştirme, sürüm, teslim) ve `.agents/project-workflow.json` bu aşamada `independent-review` kapısı istiyor | **Ekip + Bağımsız İnceleme** | Projenin ekibi (`.agents/project-workflow.json` → `team`) uygulanır; `implementer != reviewer` şarttır. |
| Derleme / test / `node scripts/keel.mjs verify` başarısız | **Sınırlı Doğrulama Döngüsü (Loop)** | `uygula → test/verify → düzelt` döngüsü yeşil olana kadar çalışır. |

**Alt ajan rolü (Q-086/Q-087):** `keel.mjs agent new "<ad>" --role <rol>` ile üretilen ajan, `.agents/roles/<rol>.md` davranış sözleşmesini dosyasına taşır. İşin aşamasına göre rol seçilir:

| Aşama / iş türü | Önerilen rol |
|---|---|
| Keşif, spec yazımı, araştırma | `spec-writer` |
| Plan, iş bölme, dilimleme | `plan-author` |
| Kod üretimi, dilim uygulama, genel alt görev | `builder` |
| Review / Release bağımsız inceleme | `reviewer` |
| Tekrarlayan adımlı iş akışı yürütme | `workflow-runner` |

Rol dosyası yoksa `--role` verilmez; rol listesi `node scripts/keel.mjs agent new` hatasında ya da `.agents/roles/` dizininde görünür.

## 1b. Çalışma tarzı: orkestratör (kalıcı tercih — ADR 0056)

Künyede `calisma.mod` üç değer alır (`keel workstyle --set`; `open` raporundaki `Çalışma:` satırı gösterir):

| Değer | Anlam |
|---|---|
| `auto` (varsayılan; alan yoksa) | **Ajan karar verir:** her iş/oturum başında aşağıdaki ölçütleri değerlendirir; orkestratör koşulları tutuyorsa §1b protokolünü o iş için uygular, tutmuyorsa tek ajan çalışır. Kararı `session start` kapsam notuna ya da iş kaydına tek satırla yazar. |
| `orkestrator` | **Her zaman orkestratör:** tek kapsamlı işte de triage/kayıt disiplini sürer; alt ajan dağıtımı yine `Mod:` kararı + araç kaydına bağlıdır. |
| `tek-ajan` | **Asla orkestratör:** protokol kapalı, iş doğrudan uygulanır. |

`auto` karar ölçütleri — herhangi biri tutuyorsa orkestratör protokolü o iş için açılır:

- aynı oturumda 2+ bağımsız iş/dilim var (paralel alt ajan gerektirebilir),
- işler ard arda farklı domain'lerde geliyor ve kullanıcı araya söz söyleniyor (triage gerekir),
- `keel queue`'da bekleyen birden çok iş var ve kullanıcı "hepsini hallet" dedi.

Ölçütler tutmuyorsa (tek dosya, küçük düzeltme, net tek iş) tek ajan devam eder; karar yeniden her iş başında verilir, kalıcı değildir.

- **Dağıtım:** bağımsız işler (keşif, betik, doğrulama, ayrı dosya kapsamları) paralel alt ajanlara verilir; orkestratör plan, sentez, kalıcı notlar (INDEX/RAPOR/mem0/devir) ve kullanıcı raporunu tutar.
- **Ara sözler:** kullanıcının araya söylediği akışı bozmayan notlar `keel queue`'ya (P2) yazılır; kapsamı değiştiren ya da acil düzeltme istekleri anında ilgili işe uygulanır; hiçbiri sohbette kaybolmaz.
- **Kota:** kota sınırlıysa P2 işler ertelenir, aktif P0/P1 temiz kapatılır.

## 2. Subagent, Swarm ve Oturum Takibi Kuralları

1. **Oturum:** `node scripts/keel.mjs session list` ve `git status --short` ile başla. `node scripts/keel.mjs session start --agent "<ajan>" --scope "<dosya/dizin,...>"` ile kapsamı al. Aktif kapsam çakışırsa başka kapsam seç. Başka oturum aktifken açılan oturum kendi git worktree'sinde (`.agentwork/worktrees/<ad>`) ve dal stratejisinin iş dalından açılan kısa ömürlü dalda (`feature/<ad>`) çalışır; kayıt ana ağaçta tektir, kapılar yalnız o ağaçta koşar, iş bitince `session end --id <kimlik> --merge` iş dalına `--no-ff` birleştirir ve ağacı siler, çakışmada durur (ADR 0025). Tek oturumda ağaç açılmaz; `--isolate` zorlar, `--no-isolate` kapatır. Aktif oturum varken `sprint close` ve `align --normalize-branches` dal değiştirmez. Ayrı klonlar (bulut ajanları) için `session remote on`: kayıt uzaktaki `refs/Keel/sessions` başvurusunda karşılaştır-değiştir push ile paylaşılır, oturum dalı checkpoint'te uzağa gider, `end --merge` teslim eder, `session merge` iş dalının olduğu klonda birleştirir; Keel yalnız `feature/...` dalına ve kayıt başvurusuna push eder (ADR 0026). Dört saati geçen etkinlik kaydı inceleme için işaretlenir. İşin durduğunu doğruladıktan sonra `session release --id <kimlik>` kullan.
2. **Derinlik sınırı (ADR 0057, eskiden ADR 0012):** Derinlik en fazla **3**'tür: ana ajan → takım lideri/usta alt ajan → çırak. Çırak kendi alt ajanını açmaz. Seviye-3 yalnız yaprak mekanik işlere verilir (dar dosya kapsamı, tek adımlı doğrulama); planlama, sentez ve kabul kararı hiçbir alt ajana devredilmez. Her sıçramada altı alanlı devir sözleşmesi zorunludur; çırak çıktısı takım lideri üzerinden döner. `calisma.mod=tek-ajan` tercihinde derinlik 2'de kalır.
3. **Seçici commit:** Oturum açıkken `node scripts/keel.mjs checkpoint --session-id <kimlik> --files src/a.rs,tests/a.rs --message "<İngilizce özet>"` kullan. Kapsamları ayır; paralel oturumun worktree'sini `session start` açar. İş büyürse kapsamı `session heartbeat --id <kimlik> --scope <yol,...>` ile genişlet. Oturum ağaçta tekse `CHANGELOG.md` ve `INDEX.md` kendi commit'ine girer (ADR 0054); ağaç paylaşılıyorsa `INDEX.md` aynı ağaçtaki son oturum kapanırken tazelenir; diğer ortak proje dosyalarını aktif oturumlar kapandıktan sonra bir sorumlu günceller.
4. **Bağımsız inceleme ve proje kapanışı:** `Review` aşamasındaki inceleyen ve uygulayan ayrı ajanlardır. Aktif oturumlar kapandıktan sonra proje devrini güncelle. Milestone kapanışı `node scripts/keel.mjs checkpoint --all --milestone "<ad>" --message "<İngilizce özet>"` ile tekil arşiv üretir.
5. **Kullanıcı tarzı ve öncelik hafızası (`.agents/user-profile.md`):** Sohbet bölündüğünde veya öncelik sıralanırken `.agents/user-profile.md` okunur; yeni bir kullanıcı tercihi, kırmızı çizgi veya ister geldiğinde güncellenir (ajanların ister atlamasını önler).
6. **Doküman gerçekliği ve senkronu (`keel.mjs doc-check` + `keel.mjs docs-site`):** Hedefte dokümantasyon düzeni mutlaka seçilir (varsayılan standart: `mkdocs` → `node scripts/keel.mjs docs-site init`; özel düzen varsa `AGENTS.md`'ye işlenir). Kod veya script değiştiğinde ilgili doküman (`README.md`, `CONTEXT.md`, `CHANGELOG.md`, `docs/`) **aynı dilimde** güncellenir. Dokümanlara yalnızca diskte gerçekten var olan yollar ve bu oturumda ölçülmüş sonuçlar yazılır; `mkdocs.yml` varsa `node scripts/keel.mjs docs-site build` ve kapanışta `node scripts/keel.mjs doc-check` çalıştırılır.
7. **Kesintisiz bitir ve kısa raporla (Onay isteme / context şişirme yok):** Teknik uygulama, test, düzeltme ve doğrulama adımlarında "devam edeyim mi / onaylıyor musun?" diye duraklama; işi uçtan uca bitir, kapıları geçir ve sonucu kısa raporla (ne değişti + hangi komut geçti). Yalnız geri alınamaz yıkıcı işlem, kapsam değişikliği veya kullanıcının bilebileceği iş kararı varsa dur ve tek soru sor.
8. **Odak kilidi ve iş sırası (daldan dala atlama yok, ADR 0023):** Aktif iş bitip doğrulanmadan farklı konuda yeni bir prompt gelirse mevcut işi yarım bırakıp yeni konuya atlama. Ayrı ve önemli isteği `node scripts/keel.mjs queue add "<iş>" --p P0|P1|P2`, önemi belirsiz sözü `--later` ile sıraya al; iş bitince (`queue done`) sırayı mevcut duruma göre yeniden düzenle (`queue prio`, `queue move`, değerlendirilecekleri al ya da bırak), sonra `queue start`. Yalnız kullanıcı açıkça "elindekini durdur / iptal et" derse durumu kaydedip `queue start <n> --force` ile geç (`skills/odak-sira/SKILL.md`).
8a. **Araç disiplini:** Betik yazmadan önce MCP aracı → Keel komutu → kayıtlı araç (`node scripts/keel.mjs toolbox`) → stack aracı; yeni araç Node'da. Aynı ihtiyaç ikinci kez geliyorsa `toolbox new` ile kalıcı araca çevir; kapanışta `toolbox scan` (`skills/arac-disiplini/SKILL.md`).
9. **Görev devri:** Alt ajana hedefi, okuyacağı girdileri, yazabileceği yolları, bağımlılıkları ve doğrulama komutunu ver. Ortak dosyalara tek yazan ata. Bağımsız inceleyiciye revizyonu ve kabul ölçütlerini ilet. Bulguları dosya ve kanıtla bildirmesini iste.
10. **Bekleyen işler:** İlerleme durduğunda oturum durumunu, son etkinliği ve açık bağımlılıkları kontrol et. Bir iş başka bir sonucu bekliyorsa sıradaki sorumluyu ve gerekli çıktıyı belirle. Derleme veya test sürüyorsa tamamlanmasını bekle. Aynı engel tekrarlanırsa §3'teki tekrar kilidini uygula.

## 3. Sınırlı Doğrulama Döngüsü (Bounded Loop)

1. Her kod veya doküman değişikliğinden sonra ilgili test/build ve `node scripts/keel.mjs verify` çalıştırılır.
2. Hata çıkarsa kök neden düzeltilip tekrar ölçülür.
3. **Tekrar kilidi:** Aynı hata veya aynı komut **2 kez birebir** tekrarlanıyorsa döngü durdurulur; ajan kanıtı özetleyip kullanıcıya **tek soru** sorar (sonsuz döngü yasaktır).

## 4. Platform Eşlemesi

Çalışma ortamının sunduğu alt ajan, paralel yürütme ve doğrulama araçlarını `.agents/adapters/<runtime>.md` içinde bu sözleşmeye bağla. Paralel yürütme erişimi yoksa bağımlılık sırasıyla ilerle. Bağımsız inceleme zorunluysa ayrı bir inceleyici kanıtı gelene kadar ilgili kapıyı açık tut.

## 5. Araç seçimi ve betiklerin yeniden kullanımı

1. Yeni betik yazmadan önce oturumda sunulan yerleşik araçları ve görevle ilgili MCP araçlarını keşfet. Şema, yetki ve kapsamı kontrol et. Uygun araç doğrudan işi karşılıyorsa onu kullan. Proje işi için mevcut komutları, repo betiklerini ve varsa `tools/README.md` dosyasını da ara.
2. Yeni komut gerekiyorsa tek seferlik basit işte mevcut kabuğu kullan. Projenin mevcut otomasyon dili ve çalışma ortamı önceliklidir. PowerShell tabanlı işte `.ps1`, Python zaten sağlanıyorsa taşınabilir veri işlemede `.py` kullan. Hedef sistemde yorumlayıcıyı doğrula.
3. Aynı yardımcıya tekrar ihtiyaç duyulduğunda veya devirde yeniden çalıştırılacaksa betiği doğrula ve proje araç dizinine kaydet. Var olan düzeni izle. Düzen yoksa `tools/<amaç>/` altında anlamlı bir ad seç. Geçici çıktı ve sırları repoya ekleme.
4. Kalıcı betiğin amacı, yolu, gereksinimleri ve örnek komutunu `tools/README.md` içinde kaydet. Açılışta ve betik yazmadan önce bu dizini kontrol et. Mevcut işin sıradaki komutuysa ilgili oturum devrine de yaz.
5. Proje yeteneklerini `keel session open` ile keşfet. Liste `skills/` ve `.agents/skills/` altındaki `SKILL.md` dosyalarını kapsar. Aynı klasör adı iki yerde varsa `skills/` altındaki yolu kullan. İşe uyan yeteneğin önce açıklamasını, ardından gereken talimat ve ek kaynakları oku.

## 6. İşe özel devir

- Devir kimliği varsa oturumu `session start --from-handoff <kimlik>` ile devral. İş bir oturum kaydı oluşmadan başladıysa mevcut dosya kapsamıyla `session start` kullan ve sonraki devirde oluşan kimliği ilet. Komut yardımı: `node scripts/keel.mjs help`.
- Özet, sıradaki komut ve doğrulama çıktısında parola, token, anahtar veya kimlik bilgisi içeren URL paylaşma. Yalnız ayar veya ortam değişkeni adını belirt. `node scripts/keel.mjs session redact` mevcut yerel kayıtlardaki tanınan değerleri gizler.

1. Kendi değişikliklerini kaydettikten sonra `node scripts/keel.mjs session end --id <kimlik> --to-agent "<devralan>" --summary "<biten ve kalan>" --next "<komut>" --verification "<komut ve sonuç>"` çalıştır. Devralana oturum kimliğini ve kaynak worktree yolunu ilet.
2. Devralan, kaynak çalışma ağacında `node scripts/keel.mjs context open --handoff-id <kimlik>` ile o işin özetini, kapsamını, dalını, revizyonunu ve sıradaki komutunu okur. Ardından aynı kayıttan `node scripts/keel.mjs session start --agent "<devralan>" --from-handoff <kimlik>` ile yeni oturum açar. Kapsam varsayılan olarak önceki kayıttan alınır. Farklı çalışma ağacında devam edecekse kaynak kaydını `node scripts/keel.mjs session show --path <kaynak> --id <kimlik>` ile okur ve hedef çalışma ağacında kendi kapsamını kaydeder.
3. Paralel devirler oturum kimliğiyle saklanır. `CONTEXT.md`, `CHANGELOG.md` ve `docs/handoff.md` proje genelindeki kapanışa ayrılır.

## 7. Keel hizalaması ve commit

1. Oturum açılışında `.agents/keel-alignment.json` varsa incele. Kayıt, Keel sürümünü ve hizalamanın etkilediği dosyaları içerir. `git status --short` ve dosya farkları ile hangi değişikliklerin hâlâ commit beklediğini doğrula.
2. Başka bir ajan uygulamış olsa da Keel değişikliklerini ve hizalama kaydını koru. Kullanıcı açıkça istemedikçe bu değişiklikleri `restore`, `checkout`, `reset`, `revert` veya `clean` ile geri alma.
3. Keel değişiklikleri bekliyorsa doğrulama sonrası tercihen ayrı bir `chore: align project with agent Keel` commit'i oluştur. Aynı işin parçasıysa kendi commit'ine ekleyebilirsin. Kaydı da commit'e ekle. Yalnız doğruladığın dosyaları veya değişiklik parçalarını seç. `reviewRequired` işaretli veya sonradan değişmiş dosyalarda Keel farkını diğer değişikliklerden ayır.
4. Commit mümkün değilse ilgili dosyaları çalışma ağacında koru ve devir kaydına durumunu yaz. Kayıtta listelenen ama Git'te temiz olan yollar önceki bir commit'e alınmış olabilir.

### Ayrı Keel commit’i

Hizalama kaydından doğruladığın ve hâlâ Git farkı olan Keel yollarını seç. `.agents/keel-alignment.json` yolunu da ekle. Her yolu ayrı satıra yazdığın UTF-8 dosyasını çalışma ağacı dışında sakla. Örnekte `<liste>` aynı dosyayı gösterir.

```bash
node scripts/keel.mjs session start --agent Keel-bakim --scope-from <liste>
node scripts/keel.mjs checkpoint --session-id <kimlik> --files-from <liste> --message "chore: align project with agent Keel" --dry-run
node scripts/keel.mjs checkpoint --session-id <kimlik> --files-from <liste> --message "chore: align project with agent Keel"
node scripts/keel.mjs session end --id <kimlik> --verification "<komut ve sonuç>"
```

Kapsam çakışırsa ilgili oturumun bitmesini bekle. Ortak durum ve devir belgelerini proje kapanışında veya izinli, seçici değişikliklerle ele al.

## 8. Geliştirici profili

Projenin yerel geliştirici bilgilerini, görev yazar veya bakım sorumlusu bilgisi gerektiriyorsa `.devin/developer.local.json` dosyasından oku. Dosyada yalnız profil yolu varsa o yerel profili kullan. İletişim bilgileri yerel kullanım içindir. Profil dosyasını ve içindeki telefon veya e-postayı Git dosyalarına, devir kayıtlarına, belleğe veya yayımlanan çıktılara ekleme.

## 9. Yerel trace ve retrospektif (`keel.mjs session-retro`)

Milestone/aşama kapanışında, yeni karar ya da kural eski işi etkilediğinde, kullanıcı isterken veya tekrarlayan hata/kilit görüldüğünde retrospektif+retrofit yapılır: `node scripts/keel.mjs session-retro --last 5 --run-checks` oturum izlerinden bayat oturum, doğrulamasız kapanış, maskelenen sır (`[gizlendi]`) ve sıcak kapsam noktalarını çıkarır; ayrıca konuşma dökümü, kararlar, plan, tasarım ve kod karşılaştırılıp bulunan eksik benzer yerlerin hepsine eklenir, ertelenen iş `queue add` ile sıraya yazılır. Küçük tek dosyalık düzeltmede atlanabilir.
