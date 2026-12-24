# Zorunlu SDLC ve ekip davranışı — saha projesinden boşluk analizi

**Soru:** Keel ve ürettiği projelerde ajanlar belirli, standart bir SDLC'yi ekip gibi (rol ayrımı, kapı, kanıt) izliyor mu? İzlemiyorsa neyi zorunlu kılmak gerekir? Skill üretiminde Claude / Codex / Antigravity skill-creator standartlarına geçmek gerekir mi?
**Kapsam:** Keel 0.42.1 @ `057a0f1`; saha örneği bir full profil proje (Keel 0.42.1, dal stratejisi develop-master).
**Yöntem:** Saha projesinde Keel komutları çalıştırıldı (`verify`, `status`, `conform`, `upgrade --dry-run`), git geçmişi ve `.agents/` dosyaları okundu, 51 proje skill'i açık SKILL.md standardına göre betikle denetlendi. Web'e çıkılmadı.
**Tarih:** 2026-12-16.

---

## 1. LOCAL — yerel tarama

- `research/2026-11-16-ekip-tasarimi.md`: ekip desenleri (orchestrator-worker, bağımsız inceleme, kapılar) burada seçildi; bu rapor o tasarımın sahada uygulanıp uygulanmadığını ölçer.
- ADR 0017 (dal stratejisi), ADR 0025 (paralel oturum/worktree), ADR 0026 (uzak oturum dalı), ADR 0027 (talimat defteri).
- Kod: `scripts/lib/project-workflow.mjs` (kapılar, `independent` kontrolü satır 119), `scripts/lib/checkpoint.mjs` (commit kapısı), `scripts/lib/branch.mjs` (strateji), `scripts/workflow.mjs` (claim/complete), `.agents/workflows/lifecycle.md` (openup → plan → build → verify → close).

## 2. Keel'de var olan parçalar

Parçaların hepsi mevcut. Sorun eksik parça değil, bağlayıcılık:

| SDLC adımı | Keel'deki karşılığı | Zorlayan mekanizma |
|---|---|---|
| İstek kaydı | talimat defteri (`talimat add/done`) | yok; açık talimat olmadan commit atılabiliyor |
| Plan | `coding-work-plan` → `plan-to-spec` → `spec-to-slices`, `specs/NNN` | yok; spec'siz özellik commit'lenebiliyor |
| Dal | `branch.mjs`, develop-master / trunk / gitflow | `verify` stratejinin kurulu olduğunu denetler; commit'in hangi dala gittiğini denetlemez |
| Uygulama | oturum kapsamı (`session start --scope`), worktree | kapsam yalnız paralel oturumda devrede |
| Doğrulama | `verify`, `doc-check`, `.devin/sdlc.json` → `mergeGate` | `checkpoint` verify çalıştırır; `mergeGate` hiçbir komut tarafından çağrılmıyor |
| Bağımsız inceleme | `project-workflow.json` → `independent-review` kapısı, `implementer != reviewer` | yalnız `project-workflow` komutu çağrılırsa; birleştirme ve push bunu sormuyor |
| Sürüm | develop → master merge + tag | elle; komut yok |
| Kapanış | `session-close`, `context close`, handoff | `checkpoint` handoff'u denetler (çalışıyor) |

## 3. Saha projesinde gözlenen

1. **Dal stratejisi uygulanmadı.** Strateji develop-master. Son 12 commit doğrudan `master`'a gitti, `develop` 11 commit geride kaldı ve 2026-12-16'da elle ileri sarıldı. `checkpoint` dal adını yalnız rapora yazıyor (`checkpoint.mjs:94-123`), reddetmiyor.
2. **Bağımsız inceleme hiç kayda geçmedi.** `independent-review` kapısı tanımlı (`independent: true`) ama bu sürüm döngüsünde kanıt kaydı yok. Aynı ajan yazdı, test etti, commitledi ve push'ladı.
3. **İş akışı komutu kullanılmadı.** `scripts/workflow.mjs` (claim/complete) saha projesinde hiç çalışmadı; ajanlar `AGENTS.md`'deki tabloyu okuyup tek başına ilerledi.
4. **Birleştirme kapısı ölü.** `.devin/sdlc.json` → `mergeGate` hâlâ `scripts\verify.ps1` çağırıyor (Keel `.ps1`'den `keel.mjs`'e geçti) ve bu kapıyı çağıran komut yok. `mode: docs-only`, `tracker: none`.
5. **Talimat defteri sıkı bağlı değil.** Bu oturumdaki dört iş (motor birleştirme, derlem kapısı, jargon skill'i, mock tur 11) talimat kaydı açılmadan yapıldı. Yalnız önceki oturumun açtığı T-20261215-01 kayıtlıydı, o da bir gün açık kaldı.
6. **Ekip gürültüsü.** `teams/` altında 4 ekip var. `rust-backend` ve `keel-gelistirme` saha projesiyle ilgisiz; atanmış ekip yalnız `project-delivery`.
7. **Keel hijyeni:**
   - `.gitignore` ve `.agents/user-profile.md` Keel dosyası sayılıyor. Projede değişmeleri doğal (`.local/` eklendi, iş sırası yazıldı), ama her yükseltmede `.keel-new` ve kalıcı "sapma" üretiyorlar.
   - `.agents/keel-alignment.json` → `keelVersion: 0.34.0`, kilit 0.42.1. Kayıt bayat kalmış.
   - Keel `package.json` 0.42.0, kilit ve CHANGELOG 0.42.1.
   - `AGENTS.md` proje bölümü 10.437 karakter (`conform` sınırı 6.000).
   - Keel kökünde izlenmeyen `nul` dosyası var (Windows'ta `> nul` yönlendirme artığı). [?] Hangi komutun ürettiği bulunmadı.

Sonuç: ajan "ekip gibi" değil, "kuralları okuyan tek kişi gibi" davranıyor. Kurallar tavsiye düzeyinde kaldığı için hız baskısında atlanıyor; bunu yapan ajan değil, kapının olmaması.

## 4. Skill standardı

Açık SKILL.md standardına (agentskills.io; Claude Code, Codex, Antigravity, Kiro ve diğerleri aynı biçimi okuyor) göre 51 proje skill'i denetlendi:

- `name` klasör adıyla aynı, küçük harf-tire biçiminde, 64 karakteri aşmıyor: 51/51 uygun.
- `description` 1024 karakteri aşmıyor: 51/51 uygun.
- Gövde 500 satırı aşmıyor: 51/51 uygun.
- 49 skill'de üst düzeyde `version`, `updated`, `based_on` alanları var. Standartta serbest alanların yeri `metadata:` haritasıdır. Claude Code ve Codex bilinmeyen alanı yok sayıyor. Standardın referans doğrulayıcısının bunları beklenmeyen alan sayacağı tahmin ediliyor, burada çalıştırılmadı [?].

**Karar önerisi:** Claude'un, Codex'in veya Antigravity'nin skill-creator'ına geçmeye gerek yok. Hepsi aynı açık biçimi üretiyor. Keel'in `new-skill`'i bunun üstüne projeye kayıt, anchor, Türkçe gövde, `verify` ve AGENTS tablosu ekliyor; hazır üreticilerde bunlar yok. İki iyileştirme yeterli:

1. `new-skill` ve `verify`: `version`, `updated`, `based_on` alanları `metadata:` altına taşınsın, mevcut skill'ler bir göç adımıyla düzeltilsin. `verify`'a standart denetimi eklensin (name = klasör, uzunluklar, izinli alanlar).
2. Tetiklenme ölçümü: hazır üreticilerin Keel'de olmayan tek yeteneği description'ın doğru isteklerde tetiklenip tetiklenmediğini ölçmek (Anthropic skill-creator eval döngüsü). Bu ayrı üretici gerektirmez; `quality-review` profiline isteğe bağlı bir "tetiklenme seti" adımı eklenir.

## 5. Öneri — standart, zorunlu SDLC

Kullanıcının kuralları (R1–R11, talimat defteri, Türkçe/İngilizce ayrımı, sır yazmama) çekirdek olarak kalır. Değişen şey: her aşamanın çıkışında makine kapısı olması.

| Aşama | Rol (persona) | Çıkış kapısı (komut reddeder) |
|---|---|---|
| 1. İstek | analyst | Açık talimat kaydı yoksa `checkpoint` reddeder; commit mesajı `T-…` kimliği taşır. Tek satırlık düzeltme için `--trivial` kaçışı, defterde iz bırakarak. |
| 2. Plan | architect | Ürün kodunda N dosyadan büyük ya da yeni davranış getiren değişiklikte `specs/NNN` (AC listesi) yoksa `checkpoint` uyarır, `Review`'da reddeder. |
| 3. Dal | builder | develop-master'da günlük commit `master`'a giderse `checkpoint` reddeder; iş `feat/<talimat-id>` dalında ya da `develop`'ta yapılır. |
| 4. Uygulama ve test | builder | `checkpoint` = `verify` + projenin `mergeGate` komutu (`sdlc.json`, `keel.mjs` diline taşınmış). |
| 5. Bağımsız inceleme | reviewer | `develop`'a birleştirme, `implementer != reviewer` kanıtı yoksa reddedilir. Claude Code'da inceleyen ayrı bir alt ajan ya da oturum olur, reviewer persona'sıyla; bulguları `project-workflow` kaydına yazar. |
| 6. Sürüm | release | Yeni `keel.mjs release`: develop → master merge, tag, CHANGELOG bölümü, proje sürüm adımı (saha projesinde APK) ve push. `master`'a başka yoldan commit atılmaz. |
| 7. Kapanış | koordinatör | Değişmez: `context close`, handoff, `talimat done`. |

"Ekip gibi davranma" için gerekenler:
- `AGENTS.md`'nin ilk ekranında aşama tablosu ve "şu an hangi aşamadasın" komutu olur (`keel.mjs stage`, açık talimattan, daldan ve kapı kayıtlarından hesaplanır).
- Tek ajanlı ortamda da reviewer ayrı bağlamda çalışır: alt ajan, ayrı oturum ya da en azından taze bağlamla ikinci geçiş. Aynı bağlamın kendi işini onaylaması kapıdan geçmez.
- Projeye yalnız atanmış ekip kopyalanır; ilgisiz ekipler (`rust-backend`, `keel-gelistirme`) kurulumda gelmez.

Keel hijyeni (aynı paketle):
- `.gitignore` ve `user-profile.md` "tohum" dosyası olur (ilk kurulumda kopyalanır, sonra projenin malıdır). `.gitignore` için Keel bloğu `# keel:begin … # keel:end` işaretleriyle ayrılır, yükseltme yalnız o bloğu günceller.
- `keel-alignment.json` her `upgrade`'de yeniden yazılır ya da kaldırılır; `package.json` sürümü release adımında kilitle birlikte artar.
- `conform` uzunluk bulgusu için `AGENTS.md` proje bölümü ayrıntıları `docs/`'a taşıyacak bir `--fix` önerisi verir.

## 5a. Ürün kurulumunda soru ve alternatif (kırılım keşfi)

Keel'in bugünkü davranışı:
- `proje-tarifi`: algılanamayan temel bilgileri (amaç, alan, bitiş ölçütü, kısıt) tek mesajda sorar. Takip turu açmayı bilerek yasaklıyor (`skills/proje-tarifi/SKILL.md:65`).
- `keel.mjs ask`: şemadaki soruları sırayla serbest metin olarak sorar (`scripts/lib/ask.mjs:40`). Seçenek, önerilen seçenek ya da cevaba göre dallanan soru yok. Ajanlar bunu da atlayıp `--answers` dosyasını kendileri yazıyor: saha projesindeki 17 cevap dosyasının hepsi ajan yazımı, PRD cevabı hiç yok.
- Alternatif yalnız ADR şemasında var (`ALTERNATIVES`), onu da kararı alan ajan dolduruyor.
- `coding-work-plan`: belirsizliği sormuyor, `[?]` olarak CONTEXT'e park ediyor. Saha projesinde 6 açık soru böyle bekliyor.

Sonuç: Keel kırılımı ajanın kendi yargısıyla yapıyor, karar noktalarını kullanıcıya seçenekleriyle sunmuyor. Saha projesinde kırılım, kullanıcının ara ara verdiği düzeltmelerle şekillendi (mock turları).

Öneri: İstek ile Plan arasına bir **keşif görüşmesi** aşaması:
1. Ajan hedeften karar noktalarını çıkarır: platform ve kapsam sınırı, ilk sürümün kesimi (MVP), veri ve gizlilik, dış bağımlılık, dilimlerin sırası.
2. Her karar noktası için 2–4 alternatif, her birinin bedeli ve bir önerilen seçenek üretir.
3. Bir mesajda en fazla 3–4 karar sorar. Claude Code'da yapılandırılmış soru aracı (AskUserQuestion), Codex ve Antigravity'de numaralı seçenek listesi kullanılır. Algılanabilen şey sorulmaz (`proje-tarifi` ilkesi korunur).
4. Cevaba göre sonraki karar noktaları açılır. Toplam tur sınırlıdır (öneri: 3); kalan noktalar `[?]` ile ertelenir.
5. Her karar `docs/decisions.md` karar günlüğüne (önemliyse ADR'ye) "soruldu / seçenekler / seçilen / gerekçe" olarak yazılır.
6. Plan kapısı: çözülmemiş ve ertelenmemiş karar noktası varken `spec-to-slices` dilim üretmez.

Kod tarafı:
- Şema sorularına `options: [{ value, label, tradeoff }]`, `recommended` ve `when` (önceki cevaba bağlı gösterim) alanları eklenir. `ask` etkileşimli kipte numaralı seçenek gösterir. `--answers` dosyasında `decidedBy: user | agent` alanı tutulur; seçimi kimin yaptığı böylece görünür.
- `verify`: PRD ve spec cevaplarında `decidedBy: agent` olan kapsam kararları uyarı verir.
- Yeni skill: `kesif-gorusmesi` (karar noktası çıkarma, alternatif yazma, tur sınırı, kayıt).

## 5b. Proje modu: türüne göre baştan sona yapılandırma

Keel'in bugünkü davranışı:
- Algılama sığ. `profile.mjs:82-89` yalnız şu türleri tanıyor: desktop-tauri, desktop-delphi, mcp-server, monorepo, web-app, ops-infra, service-cli. Mobil uygulama türü yok.
- Paket listesi (`packs.mjs:11`) şunlardan oluşuyor: base, rust, ts, js, react, web, webtest, py, go, delphi, pascal, sql, shell, powershell, docker. Flutter/Dart, Kotlin/Android, Swift/iOS ve Java yok.
- `lib` klasörü taramada atlanıyor (`packs.mjs:14`). Flutter kodunun tamamı `lib/` altında.
- Sonuç olarak saha projesi (Flutter + Kotlin + Swift) `Stack: generic / Skill: yok` olarak açılıyor. `projectKind: mobile-app` künyeye elle yazılmış.
- Tür yalnız skill paketini etkiliyor. Ekip her projede sabit `teams/project-delivery` (`project-workflow.mjs:46`). Roller, kapılar, SDLC adımları, doküman şablonları ve sürüm çıktısı tür ne olursa olsun aynı. Keel'deki 4 ekibin hepsi projeye kopyalanıyor.

Öneri: **mod (arketip) manifesti.** Her proje türü Keel'de tek bir dosyayla tanımlanır (`modes/<mod>/mode.json`). Kurulum ve yükseltme o dosyadan her bileşeni üretir:

| Bileşen | Delphi masaüstü | Fullstack web | Mobil (Flutter + yerel) |
|---|---|---|---|
| Algılama | `.dpr`, `.dproj`, `.dfm` | `package.json` + sunucu + veritabanı göçü | `pubspec.yaml`, `android/`, `ios/` |
| Skill paketi | delphi-core, pascal-fpc | ts, react, sql, docker, webtest | flutter, kotlin-android, swift-ios (yeni) |
| Ekip ve roller | builder (VCL/FMX), DFM/PAS inceleyici | frontend, backend, veri, API sözleşme inceleyicisi | Flutter, Android, iOS, platform yetki inceleyicisi |
| Kapılar | msbuild, DUnitX, DFM–PAS eşleşmesi | tsc, lint, birim, e2e, göç ileri-geri | flutter test, gradle test, xcodebuild, platform başına kabul |
| Doküman şablonları | form envanteri, veritabanı bağlantı haritası | API sözleşmesi, veri modeli, dağıtım topolojisi | izin akışı, mağaza künyesi, platform farkları |
| Sürüm çıktısı | imzalı exe ve kurulum paketi | konteyner imajı, göç sırası | universal APK, IPA |
| Keşif soruları (§5a) | VCL mi FMX mi, veritabanı erişimi, eski birim uyumu | SSR mi SPA mi, kimlik doğrulama, barındırma | hangi platform önce, varsayılan SMS uygulaması gibi yetki modeli, mağaza politikası |

Kurallar:
- Kurulumda ajan algıladığı modu ve alternatiflerini kullanıcıya sorar (§5a); seçilen mod `agent.config.json` → `mode` alanına yazılır.
- Modlar birleşebilir (ör. mobil + backend). Ekip ve kapılar birleşimden üretilir; çakışan rolde tek sahip atanır.
- `keel.mjs mode` mevcut modu, eksik bileşenleri ve kullanılmayan kopyaları (ilgisiz ekipler gibi) gösterir. `keel.mjs mode --set` modu değiştirir; `upgrade` modu yeniden uygular.
- Yeni proje türü yalnızca yeni bir `mode.json` ve gerekirse paket eklenerek desteklenir; kod değişmez.

Adlandırma notu: kullanıcının "actor model" dediği şey burada "proje modu" ya da "arketip" olarak geçiyor. Actor model ayrı bir eşzamanlılık kavramı; kastedilen, projenin türüne göre rollerin ve kuralların hazır gelmesi.

## 5c. Klasör düzeni: Keel, ürün ve çalışma alanı ayrımı

Keel'in bugünkü davranışı:
- `.zwork` adı kodda sabit; yapılandırma alanı yok. İçeriği:
  - `memory/notes.jsonl`: yerel bellek notu (`memory-sink.mjs:109`),
  - `worktrees/`: paralel oturum ağaçları (ADR 0025),
  - `workflow-runs/`: iş akışı kayıtları.
  Git dışında tutuluyor.
- Derleme çıktısını `.zwork`'e almıyor. Rust hedefleri Keel'den değil, makinedeki global kuraldan (`.cargo/config.toml` → merkezi `rust-targets/<repo>`) yönetiliyor. Diğer yığınların derleme çıktısı için Keel'de kural yok.
- Kullanıcı ve ajanlar `.zwork`'ü serbest not ve referans yeri olarak da kullanmış (Keel'de eski ajan not dosyaları, eski projede `.zwork/ref/`). Bu kullanım belgelenmemiş.
- Keel ile ürün arasında klasör ayrımı yok. Saha projesinin kökünde 45 giriş var. İzlenen dosyaların yaklaşık yarısı Keel'e ait:
  - `scripts` 83, `skills` 61, `.agents` 41, `designer` 17, `templates` 15, `payload` 12, `teams` 6, `recipe`, `mcp`, `evidence`.
  - Bunlar ürünün `android`, `ios`, `lib`, `test` klasörleriyle aynı düzeyde duruyor.
  - `designer`, `payload` ve `recipe` Keel geliştirmeye özgü; ürün projesinde işlevi yok.
- Derleme artığı kuralı yok. Saha projesinin kökünde `build-apk-*`, `.apk-build-temp`, `temp-asset` ve `build` toplam 14 GB tutuyor. Git dışılar, ama hiçbir komut bunları bildirmiyor ya da temizlemiyor.

Öneri:
1. **Tek Keel klasörü.** Keel makinesi `.Keel/` altına toplanır: betikler, şablonlar, şemalar, ekipler, Keel skill'leri, designer/payload/recipe (yalnız Keel geliştirmede). Kilit dosyası bu klasörün sürümünü tutar; `upgrade` yalnız burayı yazar.
2. **Kökte kalan ve projenin malı olanlar:** `AGENTS.md` (ajan araçları kökte arıyor), `CONTEXT.md`, `CHANGELOG.md`, `README.md`, `docs/`, `specs/`, `research/` ve projeye özel skill'ler. Ürün kodu (`src/` ya da yığının kendi düzeni: `lib/`, `android/` …) Keel'in hiç dokunmadığı alan olur.
3. **Yapılandırılabilir yollar.** `agent.config.json` içine `paths: { Keel: ".Keel", work: ".zwork", build: "<yığına göre>" }` eklenir. Komutlar sabit ad yerine bu alanı okur; varsayılanlar bugünkü adlar, böylece mevcut projeler kırılmaz.
4. **Çalışma alanı sözleşmesi.** `.zwork` alt klasörleri belgelenir: `memory/`, `worktrees/`, `workflow-runs/`, `ref/` (kullanıcı referansları), `tmp/`. Ayrıca neyin oraya konmayacağı yazılır: sır, gerçek kişisel veri (bunun yeri projenin git dışı `.local/` klasörü).
5. **Derleme çıktısı kuralı (moda bağlı, §5b).**
   - Rust: merkezi `rust-targets`.
   - Flutter: tek `build/`; ara APK denemeleri `.zwork/tmp/` altına.
   - Delphi: `__history`, `Win32/Debug` ve benzerleri `.gitignore`'da.
   - `keel.mjs doctor --disk`: kökte 500 MB'yi aşan git dışı klasörleri listeler; silmeyi kullanıcıya bırakır.
6. **Göç.** `keel.mjs migrate-layout --dry-run` hangi dosyanın `.Keel/` altına taşınacağını gösterir. Taşıma ayrı bir commit olur ve eski yollar bir sürüm boyunca yönlendirme notuyla kalır.

## 6. Uygulama sırası (öneri)

1. Hijyen: tohum dosyaları, `.gitignore` bloğu, sürüm eşitleme, `Keel-alignment` tazeleme, `nul` artığının kaynağı. Küçük, risksiz.
2. Skill standardı: `metadata:` göçü ve `verify` denetimi.
3. Dal kapısı: `checkpoint`'ta strateji uyumu (reddetme, `--allow-branch` kaçışı ile).
4. Talimat kapısı: commit'te `T-` kimliği, `--trivial` kaçışı.
5. `mergeGate`'in `keel.mjs` diline taşınması ve `checkpoint`'tan çağrılması.
6. Bağımsız inceleme kapısı ve `keel.mjs release`.
7. `keel.mjs stage` ve AGENTS ilk ekranı.
8. Keşif görüşmesi: şema seçenekleri, `kesif-gorusmesi` skill'i, karar günlüğü ve plan kapısı (§5a). Kullanıcıya en görünür fayda bu adımda; 1 ve 2 ile birlikte öne alınabilir.
9. Proje modu (§5b): `mode.json` biçimi, Flutter/Kotlin/Swift paketleri, `lib` tarama düzeltmesi, moda göre ekip/kapı/şablon üretimi, `keel.mjs mode`. 5a ile aynı kurulum akışını paylaşır; ikisi birlikte yapılmalı.
10. Klasör düzeni (§5c): önce yapılandırılabilir yollar ve `.zwork` sözleşmesi (risksiz), sonra `.Keel/` göçü (geniş etkili, ayrı sürüm).

Her adım kendi ADR'si ve testiyle gelir. İncelenen proje ilk saha projesi olur; sonra diğer projelere `upgrade` ile yayılır.

## 7. Açık sorular

- [?] Keşif görüşmesi her yeni üründe zorunlu mu, yalnız `full` profilde mi?
- [?] İlk hangi modlar yazılsın? Öneri: mevcut projelerden çıkarılan üçü (Delphi masaüstü, fullstack web, mobil).

- [?] Kapılar reddetsin mi, uyarsın mı? Öneri: 3–5 reddetsin (kaçış bayrağıyla), 2 ve 7 uyarsın.
- [?] Tek kişilik projelerde bağımsız inceleme zorunlu mu, yoksa yalnız `Release`'te mi?
- [?] `nul` dosyasını hangi komut üretiyor?
- [?] Standart referans doğrulayıcısı sahada çalıştırılıp `metadata` göçünün gerekliliği teyit edilmeli.
