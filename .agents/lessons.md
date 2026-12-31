# Ders defteri

> Hatadan çıkan ders ve çözümü (`keel.mjs lesson`). Çözüm düzeyi yukarıdan seçilir: otomatik, kapı, uyarı, kural.
> Ders çözümüyle birlikte yazılır ve kapanır; yeni kural yığını değildir. Proje adı, kişisel bilgi ve sır yazılmaz.

## D-20261223-01 · kapalı

- **Ne oldu:** Sohbet özeti saatlerce eski kaldı, eksik kullanıcı sorunca görüldü
- **Neden yakalanmadı:** Denetim yalnız boş bölüme bakıyordu, güncelliğe bakmıyordu
- **Çözüm düzeyi:** kapi
- **Çözüm:** Özet işlenen son mesajı taşır; kapat ve sürüm geride kalan özette durur (ADR 0042)
- **Kanıt:** tests/close.test.mjs, tests/release-gate.test.mjs

## D-20261223-02 · kapalı

- **Ne oldu:** Commit'ler kayıtlı kullanıcıdan farklı bir insan adıyla atıldı
- **Neden yakalanmadı:** Bekçi yalnız ajan adını ve boş kimliği tanıyordu
- **Çözüm düzeyi:** kapi
- **Çözüm:** Kayıtlı kimlikten farklı ad commit'i durdurur (ADR 0034 eki)
- **Kanıt:** tests/committer.test.mjs

## D-20261223-03 · kapalı

- **Ne oldu:** Aynı saniyede atılan yeni commit amend sanılıp kapıdan geçti; yalnız Linux CI yakaladı
- **Neden yakalanmadı:** Yerelde testler yalnız Windows'ta koşuluyordu
- **Çözüm düzeyi:** kapi
- **Çözüm:** Yeni commit'te konu da karşılaştırılır; Keel sürümü yerel Linux koşusu ister (ADR 0046)
- **Kanıt:** tests/work-unit.test.mjs

## D-20261223-04 · kapalı

- **Ne oldu:** Deneme betiği klasöre giremeyince Keel deposunda commit attı ve git kimliğini değiştirdi
- **Neden yakalanmadı:** Betik cd hatasında durmuyordu; --no-verify kapıyı atladı
- **Çözüm düzeyi:** kapi
- **Çözüm:** Yabancı kimlik kapısı eklendi; --no-verify ile atılan commit kapanışta yakalanır. Betik cd başarısızsa durmalı
- **Kanıt:** tests/committer.test.mjs

## D-20261223-05 · kapalı

- **Ne oldu:** Yükseltme geçici Keel kopyasından yapılınca geçici yol künyeye yazıldı
- **Neden yakalanmadı:** Kaynak Keel'in kalıcı bir yerde olup olmadığı ölçülmüyordu
- **Çözüm düzeyi:** otomatik
- **Çözüm:** Geçici klasördeki Keel kopyası, geçerli kayıtlı Keel yolunun üstüne yazılmaz
- **Kanıt:** tests/lesson.test.mjs

## D-20261223-06 · kapalı

- **Ne oldu:** Sohbet dökümü bazı parolaları açık bıraktı; bağımsız inceleme buldu
- **Neden yakalanmadı:** Maske testi tek ve kolay bir örnekle yazılmıştı
- **Çözüm düzeyi:** otomatik
- **Çözüm:** Kalıplar genişledi, değer bulunduğu yerde gizlenir; test yaygın biçimlerin listesini koşar
- **Kanıt:** tests/chat.test.mjs

## D-20261223-07 · kapalı

- **Ne oldu:** Yeni kapılar yazıldığı gün on açıkla çıktı; yazanın testleri hepsini geçiyordu
- **Neden yakalanmadı:** Yazan yalnız düşündüğü yolu denedi
- **Çözüm düzeyi:** kapi
- **Çözüm:** Yüksek riskli değişiklik sürümden önce yazan dışında birinin incelemesini ister (ADR 0046)
- **Kanıt:** tests/safety.test.mjs

## D-20261223-08 · kapalı

- **Ne oldu:** Arşiv, kimliği çakışan kaydı sessizce silebiliyordu; 340 test yeşildi, inceleme buldu
- **Neden yakalanmadı:** Testler tek dalda üretilen kayıtla yazılmıştı; paralel dal düşünülmemişti
- **Çözüm düzeyi:** kapi
- **Çözüm:** Kimlik çakışınca arşiv durur ve kayıt yerinde kalır; instruction check çakışmayı söyler
- **Kanıt:** tests/archive.test.mjs

## D-20261223-09 · kapalı

- **Ne oldu:** Kapıların açıldığı saniyede atılan commit denetimden kaçıyordu; GitHub'da bir test ara sıra düşüyordu
- **Neden yakalanmadı:** Git tarihi saniyeye yuvarlı, kayıtlı an milisaniyeli; yerel makinede iki an hiç aynı saniyeye düşmedi
- **Çözüm düzeyi:** kapi
- **Çözüm:** Karşılaştırma tek işlevde ve saniye düzeyinde (beforeSince); test o anı bilerek kurar
- **Kanıt:** tests/step.test.mjs

## D-20261223-10 · kapalı

- **Ne oldu:** Aynı saniye düzeltmesi ilk hâliyle eski commit'i de sorguya soktu
- **Neden yakalanmadı:** Commit, yalnız ilgili üç testle atıldı; sınırın öbür yanını tutan test başka dosyadaydı
- **Çözüm düzeyi:** otomatik
- **Çözüm:** Sınır anı değişince iki yön birlikte sınanır: önceki sorulmaz, sonraki kaçmaz; tam test gönderimden önce koşar
- **Kanıt:** tests/work-unit.test.mjs, tests/step.test.mjs
- **İz:** T-20261223-29#1

## D-20261223-11 · kapalı

- **Ne oldu:** v0.50.0, full profille kurulan projeye Keel'in kendi arşiv, ders, sprint ve ekosistem kaydını kopyalıyordu
- **Neden yakalanmadı:** Arşiv klasörü ilk kez sürüm commit'inde oluştu; sürümden sonraki tam Windows testi koşulana kadar o hâl denenmedi
- **Çözüm düzeyi:** otomatik
- **Çözüm:** Keel'in kayıt dosyaları local listesinde; full kurulum testi her birinin kopyalanmadığını ölçer
- **Kanıt:** tests/init-full.test.mjs

## D-20261224-01 · kapalı

- **Ne oldu:** Yeni sır taraması UTF-16 dosyayı ve git hatasını temiz saydı; 356 test yeşildi, bağımsız inceleme buldu
- **Neden yakalanmadı:** Testler yalnız düz metin dosyayla yazılmıştı; okunamayan girdinin ne döndüreceği sorulmamıştı
- **Çözüm düzeyi:** kapi
- **Çözüm:** Tarama ikili sayılan dosyayı da okur, git okunamazsa commit'i durdurur
- **Kanıt:** tests/secrets.test.mjs

## D-20261224-02 · kapalı

- **Ne oldu:** Hook iznini koruyan checkpoint düzeltmesi silinen dosyada git dizinini bozdu, süren birleştirmede dosya düşürdü; 373 test yeşildi, bağımsız inceleme buldu
- **Neden yakalanmadı:** Yeni yol yalnız ekleme ve değiştirme ile sınandı; silme ve süren birleştirme denenmedi, son git komutunun sonucu okunmadı
- **Çözüm düzeyi:** kapi
- **Çözüm:** Geçici dizin yolu birleştirmede devre dışı, gerçek dizin reset ile eşitlenir ve sonucu denetlenir
- **Kanıt:** tests/push-gate-edge.test.mjs

## D-20261225-01 · kapalı

- **Ne oldu:** Toplu ad değiştirme komut adıyla birlikte dosya alanlarını (sdlc.ders, yarim.sohbet), kabuk değişkenini ($$) ve Türkçe iletileri de değiştirdi
- **Neden yakalanmadı:** Değiştirme sözcüğe göre yapıldı; yazan ve okuyan tarafın aynı alan adını kullandığını ölçen test yoktu
- **Çözüm düzeyi:** otomatik
- **Çözüm:** Eşleme tek dosyada (scripts/lib/aliases.mjs), belge ve hook bağlarını koddan ölçen topoloji testi
- **Kanıt:** tests/topology.test.mjs

## D-20261227-01 · kapalı

- **Ne oldu:** GitHub Actions CI'da 4 test (agents-index, close, load, packs) dustu
- **Neden yakalanmadı:** Windows'ta sinirsiz paralel npm test kilitlendigi icin yerelde yalniz secili testler kosuldu; linux kapisi da tek dosya ile gecildi
- **Çözüm düzeyi:** otomatik
- **Çözüm:** package.json test scriptine --test-concurrency=4 eklendi; keel-yonetimi §10'a push ve surum oncesi keel.mjs linux -- npm test (tam paket) kurali yazildi
- **Kanıt:** package.json test script + skills/keel-yonetimi/SKILL.md + Ubuntu Docker tam npm test 404/404 PASS

## D-20261228-01 · kapalı

- **Ne oldu:** R33: adapters/README'ye yazilan ciplak .agents/agents/ yolu lite proje verify'sini dusurdu (66 test)
- **Neden yakalanmadı:** doc-check var olmayan bare dizin yolunu kirik ref sayar; <ad>.md placeholder'i atlar
- **Çözüm düzeyi:** uyari
- **Çözüm:** Tarama kapsanan dosyalarda (.agents/adapters, workflows, AGENTS.md) runtime dizinlerini <ad>.md placeholder'iyle ya da 'varsa/yoksa' cumlesiyle an
- **Kanıt:** commit oncesi npm test 66 fail; placeholder duzeltmesiyle yesil
- **Ajan:** devin

## D-20261231-01 · kapalı

- **Ne oldu:** Testler ara sira ENOENT ile dustu: kopyalanan deneme projesinde .git/objects kayboldu
- **Neden yakalanmadı:** Git commit sonrasi arka plan bakimi maintenance.lock acip siliyor; hata yalniz makine yogunken cikiyor, tek kosuda gorunmuyor
- **Çözüm düzeyi:** otomatik
- **Çözüm:** tests/isolate.mjs denemelerde gc.auto ve maintenance.auto kapatir
- **Kanıt:** tests/isolate.mjs
- **Ajan:** claude-code
