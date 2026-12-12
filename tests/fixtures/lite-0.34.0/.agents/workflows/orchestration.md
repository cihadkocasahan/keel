# Orkestrasyon — Subagent, Swarm, Ekip ve Döngü Sözleşmesi

> Bu dosya `agent-env-setup` tarafından her projeye (`lite` ve `full`) otomatik yerleştirilir.
> Amaç: ajanın işi tek başına geçiştirmesini değil, işin boyutuna göre **ekip (`TEAM.md`), alt ajan (subagent/swarm) ve sınırlı doğrulama döngüsünü** tutarlı kullanmasını sağlamaktır.

Birden çok oturumda ilerleyecek bir iş için proje kökünde `scripts/workflow.ps1 -Action Help` ile kalıcı iş akışı komutlarını aç. `-Action Start -Recipe lite` sıralı hazırlık ve doğrulama, `-Action Start -Recipe full` paralel kontroller ve bağımsız inceleme üretir. Ana ajan adımı ve araç yetkilerini devreder. Çalışan ajan `-Action Claim` ile adımı alır, dosya kapsamını `session.ps1` üzerinden açar ve `-Action Complete` ile kanıt referansını teslim eder. `Inspect` ve `Follow` ortak durumu gösterir. Kabul kapıları için mevcut `project-workflow.ps1` ve `checkpoint.ps1` komutlarını kullan.

## 0. Başlamadan karar ver: stack → yetenek → ekip → alt ajan → eksik

Kodlamaya veya doküman yazmaya geçmeden `node scripts/kit.mjs open` çalıştır: 1–3. adımları ve ölçümü makine yapar, tek satırlık raporu (`Stack / Skill / Ekip / Mod / Eksik`) yazar. Raporu ilk cevabına aynen koy; komut çalışmazsa aşağıdaki adımları elle uygula.

1. **Stack:** `AGENTS.md` §4 ve `agent.config.json` içindeki stack/tür bilgisini oku. Belirsizse uydurma; `[?]` yaz ve `CONTEXT.md` → Açık sorular'a ekle.
2. **Yetenek:** `skills/`, `.agents/skills/` ve `teams/*/members/` altındaki `SKILL.md` dosyalarının yalnız `description` satırlarını listele (PowerShell gerekmez: dizini listele, frontmatter'ı oku). Stack ve görev türüyle eşleşeni seç, tamamını oku; eşleşmeyenleri açma. Seçimi `Skill: <ad> — neden` diye yaz.
3. **Ekip:** `.agents/project-workflow.json` ve `teams/*/TEAM.md` oku. Görev bir ekibin kapılarına uyuyorsa kapıları sırayla yürüt; `team.ps1` çalışmıyorsa TEAM.md'deki "→ beklenen" satırlarını elle sırala. Önceki kapı geçmeden sonrakini açma.
4. **Mod:** Aşağıdaki §1 tablosundan seç. Ortamında alt ajan aracı yoksa (ör. Agent/Task/spawn) seri ilerle ve bunu raporda "alt ajan yok, seri" diye yaz; yapılmamış paralel işi yapılmış gibi anlatma.
5. **Eksik:** Uyan skill veya ekip yoksa uydurma. Tekrarlayan iş ise projeye `skills/<ad>/SKILL.md` ekle (iskelet ve kurallar: `skills/README.md`; `name` + `description` frontmatter'ı zorunlu; en fazla 2–4 proje skill'i). Tek seferlik eksik bilgi ise `[?]` ile işaretle ve Açık sorular'a yaz.
6. **Ölçüm:** `node scripts/kit.mjs verify` çalıştır (`scripts/verify.ps1` ile aynı denetim; PowerShell gerekmez). Node yoksa ölçülemediğini **risk** olarak yaz, "doğrulandı" deme.

## 1. Çalışma Modu Seçimi (İsteğe Bağlı Değil, İşin Boyutuna Göre)

| Durum | Zorunlu Mod | Kural |
|---|---|---|
| Tek dosya / küçük düzeltme | **Tek Ajan** | Doğrudan uygula, doğrula, bitir. |
| 2+ bağımsız modül, paralel araştırma veya farklı uzmanlık | **Subagent / Swarm** | Araç erişimi varsa bağımsız işleri paralel yürüt. Derinlik en fazla **2** (`ana ajan → alt ajan`, ADR 0012). |
| İş `Review`/`Release` aşamasında (birleştirme, sürüm, teslim) ve `.agents/project-workflow.json` bu aşamada `independent-review` kapısı istiyor | **Ekip + Bağımsız İnceleme** | Projenin ekibi (`.agents/project-workflow.json` → `team`) uygulanır; `implementer != reviewer` şarttır. |
| Derleme / test / `verify.ps1` başarısız | **Sınırlı Doğrulama Döngüsü (Loop)** | `uygula → test/verify → düzelt` döngüsü yeşil olana kadar çalışır. |

## 2. Subagent, Swarm ve Oturum Takibi Kuralları

1. **Oturum:** `scripts/session.ps1 -Action List` ve `git status --short` ile başla. `scripts/session.ps1 -Action Start -Agent "<ajan>" -Scope "<dosya/dizin, ...>"` ile kapsamı al. Aktif kapsam çakışırsa başka kapsam seç. Dört saati geçen etkinlik kaydı inceleme için işaretlenir. İşin durduğunu doğruladıktan sonra `-Action Release -Id <kimlik>` kullan.
2. **Derinlik sınırı (ADR 0012):** Alt ajan kendi alt ajanını açmaz. Daha büyük iş alt dilimlere bölünür.
3. **Seçici commit:** Oturum açıkken `scripts/checkpoint.ps1 -SessionId <kimlik> -Files "src/a.rs","tests/a.rs" -Message "<İngilizce özet>"` kullan. Kapsamları ayır, mümkünse her işe ayrı Git worktree aç. Ortak proje dosyalarını aktif oturumlar kapandıktan sonra bir sorumlu günceller.
4. **Bağımsız inceleme ve proje kapanışı:** `Review` aşamasındaki inceleyen ve uygulayan ayrı ajanlardır. Aktif oturumlar kapandıktan sonra proje devrini güncelle. Milestone kapanışı `scripts/checkpoint.ps1 -All -Milestone "<ad>" -Message "<İngilizce özet>"` ile tekil arşiv üretir.
5. **Kullanıcı tarzı ve öncelik hafızası (`.agents/user-profile.md`):** Sohbet bölündüğünde veya öncelik sıralanırken `.agents/user-profile.md` okunur; yeni bir kullanıcı tercihi, kırmızı çizgi veya ister geldiğinde güncellenir (ajanların ister atlamasını önler).
6. **Doküman gerçekliği ve senkronu (`scripts/doc-check.ps1` + `scripts/docs-site.ps1`):** Hedefte dokümantasyon düzeni mutlaka seçilir (varsayılan standart: `mkdocs` → `scripts/docs-site.ps1 -Action Init`; özel düzen varsa `AGENTS.md`'ye işlenir). Kod veya script değiştiğinde ilgili doküman (`README.md`, `CONTEXT.md`, `CHANGELOG.md`, `docs/`) **aynı dilimde** güncellenir. Dokümanlara yalnızca diskte gerçekten var olan yollar ve bu oturumda ölçülmüş sonuçlar yazılır; `mkdocs.yml` varsa `scripts/docs-site.ps1 -Action Build` ve kapanışta `doc-check.ps1` çalıştırılır.
7. **Kesintisiz bitir ve kısa raporla (Onay isteme / context şişirme yok):** Teknik uygulama, test, düzeltme ve doğrulama adımlarında "devam edeyim mi / onaylıyor musun?" diye duraklama; işi uçtan uca bitir, kapıları geçir ve sonucu kısa raporla (ne değişti + hangi komut geçti). Yalnız geri alınamaz yıkıcı işlem, kapsam değişikliği veya kullanıcının bilebileceği iş kararı varsa dur ve tek soru sor.
8. **Odak kilidi ve bekleyen kuyruk (daldan dala atlama yok):** Aktif iş bitip doğrulanmadan farklı konuda yeni bir prompt gelirse mevcut işi yarım bırakıp yeni konuya atlama. Yeni isteği tek satırla `.agents/user-profile.md` → `## 4. Bekleyen Kuyruk` altına öncelik sırasıyla (`P0`/`P1`/`P2`) not et ve gerekiyorsa sırayı yeniden düzenle (reorder); elindeki işi tamamlayıp doğruladıktan sonra sıradaki işe geç. Yalnız kullanıcı açıkça "elindekini durdur / iptal et" derse mevcut durumu güvenli kaydedip geçiş yap.
9. **Görev devri:** Alt ajana hedefi, okuyacağı girdileri, yazabileceği yolları, bağımlılıkları ve doğrulama komutunu ver. Ortak dosyalara tek yazan ata. Bağımsız inceleyiciye revizyonu ve kabul ölçütlerini ilet. Bulguları dosya ve kanıtla bildirmesini iste.
10. **Bekleyen işler:** İlerleme durduğunda oturum durumunu, son etkinliği ve açık bağımlılıkları kontrol et. Bir iş başka bir sonucu bekliyorsa sıradaki sorumluyu ve gerekli çıktıyı belirle. Derleme veya test sürüyorsa tamamlanmasını bekle. Aynı engel tekrarlanırsa §3'teki tekrar kilidini uygula.

## 3. Sınırlı Doğrulama Döngüsü (Bounded Loop)

1. Her kod veya doküman değişikliğinden sonra ilgili test/build ve `scripts/verify.ps1` çalıştırılır.
2. Hata çıkarsa kök neden düzeltilip tekrar ölçülür.
3. **Tekrar kilidi:** Aynı hata veya aynı komut **2 kez birebir** tekrarlanıyorsa döngü durdurulur; ajan kanıtı özetleyip kullanıcıya **tek soru** sorar (sonsuz döngü yasaktır).

## 4. Platform Eşlemesi

Çalışma ortamının sunduğu alt ajan, paralel yürütme ve doğrulama araçlarını `.agents/adapters/<runtime>.md` içinde bu sözleşmeye bağla. Paralel yürütme erişimi yoksa bağımlılık sırasıyla ilerle. Bağımsız inceleme zorunluysa ayrı bir inceleyici kanıtı gelene kadar ilgili kapıyı açık tut.

## 5. Araç seçimi ve betiklerin yeniden kullanımı

1. Yeni betik yazmadan önce oturumda sunulan yerleşik araçları ve görevle ilgili MCP araçlarını keşfet. Şema, yetki ve kapsamı kontrol et. Uygun araç doğrudan işi karşılıyorsa onu kullan. Proje işi için mevcut komutları, repo betiklerini ve varsa `tools/README.md` dosyasını da ara.
2. Yeni komut gerekiyorsa tek seferlik basit işte mevcut kabuğu kullan. Projenin mevcut otomasyon dili ve çalışma ortamı önceliklidir. PowerShell tabanlı işte `.ps1`, Python zaten sağlanıyorsa taşınabilir veri işlemede `.py` kullan. Hedef sistemde yorumlayıcıyı doğrula.
3. Aynı yardımcıya tekrar ihtiyaç duyulduğunda veya devirde yeniden çalıştırılacaksa betiği doğrula ve proje araç dizinine kaydet. Var olan düzeni izle. Düzen yoksa `tools/<amaç>/` altında anlamlı bir ad seç. Geçici çıktı ve sırları repoya ekleme.
4. Kalıcı betiğin amacı, yolu, gereksinimleri ve örnek komutunu `tools/README.md` içinde kaydet. Açılışta ve betik yazmadan önce bu dizini kontrol et. Mevcut işin sıradaki komutuysa ilgili oturum devrine de yaz.
5. Proje yeteneklerini `scripts/sync-context.ps1 -Mode Open` ile keşfet. Liste `skills/` ve `.agents/skills/` altındaki `SKILL.md` dosyalarını kapsar. Aynı klasör adı iki yerde varsa `skills/` altındaki yolu kullan. İşe uyan yeteneğin önce açıklamasını, ardından gereken talimat ve ek kaynakları oku.

## 6. İşe özel devir

- Devir kimliği varsa oturumu `-FromHandoff` ile devral. İş bir oturum kaydı oluşmadan başladıysa mevcut dosya kapsamıyla `Start` kullan ve sonraki devirde oluşan kimliği ilet. Komut yardımı `Get-Help ./scripts/session.ps1 -Examples` ile alınır.
- Özet, sıradaki komut ve doğrulama çıktısında parola, token, anahtar veya kimlik bilgisi içeren URL paylaşma. Yalnız ayar veya ortam değişkeni adını belirt. `session.ps1 -Action Redact` mevcut yerel kayıtlardaki tanınan değerleri gizler.

1. Kendi değişikliklerini kaydettikten sonra `scripts/session.ps1 -Action End -Id <kimlik> -ToAgent "<devralan>" -Summary "<biten ve kalan>" -Next "<komut>" -Verification "<komut ve sonuç>"` çalıştır. Devralana oturum kimliğini ve kaynak worktree yolunu ilet.
2. Devralan, kaynak çalışma ağacında `scripts/sync-context.ps1 -Mode Open -HandoffId <kimlik>` ile o işin özetini, kapsamını, dalını, revizyonunu ve sıradaki komutunu okur. Ardından aynı kayıttan `scripts/session.ps1 -Action Start -Agent "<devralan>" -FromHandoff <kimlik>` ile yeni oturum açar. Kapsam varsayılan olarak önceki kayıttan alınır. Farklı çalışma ağacında devam edecekse kaynak kaydını `session.ps1 -Path <kaynak> -Action Show -Id <kimlik>` ile okur ve hedef çalışma ağacında kendi kapsamını kaydeder.
3. Paralel devirler oturum kimliğiyle saklanır. `CONTEXT.md`, `CHANGELOG.md` ve `docs/handoff.md` proje genelindeki kapanışa ayrılır.

## 7. Kit hizalaması ve commit

1. Oturum açılışında `.agents/kit-alignment.json` varsa incele. Kayıt, kit sürümünü ve hizalamanın etkilediği dosyaları içerir. `git status --short` ve dosya farkları ile hangi değişikliklerin hâlâ commit beklediğini doğrula.
2. Başka bir ajan uygulamış olsa da kit değişikliklerini ve hizalama kaydını koru. Kullanıcı açıkça istemedikçe bu değişiklikleri `restore`, `checkout`, `reset`, `revert` veya `clean` ile geri alma.
3. Kit değişiklikleri bekliyorsa doğrulama sonrası tercihen ayrı bir `chore: align project with agent kit` commit'i oluştur. Aynı işin parçasıysa kendi commit'ine ekleyebilirsin. Kaydı da commit'e ekle. Yalnız doğruladığın dosyaları veya değişiklik parçalarını seç. `reviewRequired` işaretli veya sonradan değişmiş dosyalarda kit farkını diğer değişikliklerden ayır.
4. Commit mümkün değilse ilgili dosyaları çalışma ağacında koru ve devir kaydına durumunu yaz. Kayıtta listelenen ama Git'te temiz olan yollar önceki bir commit'e alınmış olabilir.

### Ayrı kit commit’i

Hizalama kaydından doğruladığın ve hâlâ Git farkı olan kit yollarını seç. `.agents/kit-alignment.json` yolunu da ekle. Her yolu ayrı satıra yazdığın UTF-8 dosyasını çalışma ağacı dışında sakla. Örnekte `<liste>` aynı dosyayı gösterir.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/session.ps1 -Action Start -Agent kit-bakim -ScopeFrom <liste>
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/checkpoint.ps1 -SessionId <kimlik> -FilesFrom <liste> -Message "chore: align project with agent kit" -DryRun
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/checkpoint.ps1 -SessionId <kimlik> -FilesFrom <liste> -Message "chore: align project with agent kit"
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/session.ps1 -Action End -Id <kimlik>
```

Kapsam çakışırsa ilgili oturumun bitmesini bekle. Ortak durum ve devir belgelerini proje kapanışında veya izinli, seçici değişikliklerle ele al.

## 8. Geliştirici profili

Projenin yerel geliştirici bilgilerini, görev yazar veya bakım sorumlusu bilgisi gerektiriyorsa `.devin/developer.local.json` dosyasından oku. Dosyada yalnız profil yolu varsa o yerel profili kullan. İletişim bilgileri yerel kullanım içindir. Profil dosyasını ve içindeki telefon veya e-postayı Git dosyalarına, devir kayıtlarına, belleğe veya yayımlanan çıktılara ekleme.

## 9. Yerel trace ve retrospektif (`scripts/session-retro.ps1`)

Milestone kapanışında veya tekrarlayan hata/kilit görüldüğünde `.\scripts\session-retro.ps1 -RunChecks` çalıştırılır. `.agents/logs/sessions.jsonl`, `.agents/sessions.json` ve canlı doğrulama çıktılarından bayat oturum, doğrulamasız kapanış, maskelenen sır (`[gizlendi]`) ve sıcak kapsam noktaları çıkarılıp kalıcı kural, skill veya test iyileştirmesine çevrilir.
