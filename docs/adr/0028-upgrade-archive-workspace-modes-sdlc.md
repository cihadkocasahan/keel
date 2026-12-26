<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0028 — Upgrade archives instead of deleting; .agentwork workspace, project modes, discovery, enforced SDLC

- **Tarih:** 2026-12-16
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Kullanıcı (2026-12-16) kitin ürettiği projelerde ajanların ekip gibi, belirli ve standart bir SDLC ile çalışmasını istedi. Mevcut durumda dal stratejisi ve talimat defteri yalnız tavsiyeydi; saha projesinde günlük işler `master`'a doğrudan gidiyordu. Yükseltme (`upgrade`) elle değişmiş kit dosyasını `.kit-new` yanına bırakıyor, kitten kalkan dosyayı siliyordu; eski sürümün ne olduğu sonradan incelenemiyordu. Proje türü (Delphi masaüstü, web fullstack, Flutter mobil) kurulumu değiştirmiyor, ürün kırılımları için soru sorulmuyordu. Çalışma alanı `.zwork/` adı ve skill başlığındaki üst düzey `version/updated/based_on` alanları açık skill standardına uymuyordu.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Yükseltme hiçbir proje dosyasını silmez ya da ezmeden önce saklamadan bırakmaz: değişmiş kit dosyası ve kitten kalkan dosya `.agentwork/archive/<zaman>-<eski>-to-<yeni>/` altına taşınır, klasöre `ARCHIVE.md` (dosya, neden, `git diff --no-index` ipucu) yazılır; `.kit-new` ara dosyası kullanılmaz. Kitin makineye özgü, git dışı tek çalışma alanı `.agentwork/` adını taşır (bellek, worktree, iş akışı koşuları, arşiv, referans, geçici); `0.43.0` göçü `.zwork/`'ü taşır. Proje türü `modes/<id>.json` mod tanımıyla bağlanır: paketler, roller (en az biri bağımsız inceleyici), mod kapıları, dokümanlar, sürüm biçimi ve karar noktaları; mod künyeden (`mode`) ya da algılanan proje türünden çözülür (`kit.mjs mode`). Karar noktaları `kit.mjs discover` ile seçenek, bedel ve öneriyle sorulur, `docs/decisions.md` günlüğüne kimin seçtiğiyle yazılır (`kesif-gorusmesi` skill'i). `agent.config.json` → `sdlc.enforce: true` iken `checkpoint` iki kapıyı zorlar: dal stratejisinde sürüm dalına günlük commit atılmaz (`--milestone` hariç), `feat/fix/refactor/perf` commit'i talimat kimliği ister (`--trivial "<neden>"` kaçışı). Yeni ve yükseltilen projelerde kapılar açıktır; kullanıcının yazdığı `false` korunur. SKILL.md başlığı açık standarda uyar: kit alanları `metadata:` altındadır ve `verify` bunu denetler.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **Silmeye devam, git geçmişine güvenmek:** commit edilmemiş ya da hiç commit edilmemiş proje düzenlemesi kaybolur; birkaç sürüm boyunca karşılaştırma zorlaşır.
- **Çalışma alanı adını projeye göre ayarlanabilir yapmak:** her araç ve `.gitignore` satırı yapılandırma okumak zorunda kalırdı; kullanıcı sabit ve evrensel bir ad istedi.
- **SDLC kapılarını git hook'u olarak koymak:** hook makineye özgüdür ve atlanabilir; `checkpoint` zaten ajanların tek commit yoludur.
- **Mod yerine yalnız stack paketleri:** paketler dil bilgisini taşır, rol, kapı ve karar noktası taşımaz.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Olumlu: yükseltme kayıpsızdır, eski sürümler arşivde birkaç sürüm incelenebilir. Mod, kurulumdan iş akışı profiline kadar proje türüne uyar. Ürün kararları kayıtlıdır ve kimin verdiği bellidir. Günlük iş sürüm dalına sızmaz, her iş commit'i bir talimata bağlıdır.
- Olumsuz: arşiv klasörü büyüyebilir (git dışıdır). **Güncelleme (2026-12-26, Q-075):** el değmemiş kalkan Keel dosyaları artık arşivlenmeden doğrudan silinir (`[kaldır]`); yalnız elle değiştirilmiş/kirli dosyalar arşivlenir ve her yükseltme sonunda en fazla son 3 zaman damgalı yükseltme arşivi tutulup daha eskileri otomatik budanır (`pruneUpgradeArchives`). `feat/fix` commit'leri bir adım daha ister. Mod dosyaları kitle birlikte bakım ister.
- Geri dönüş: `sdlc.enforce: false` kapıları kapatır; mod seçimi künyeden kaldırılınca algılanana düşer; arşiv silinebilir, başka hiçbir şey ona bağımlı değildir.
<!-- @end -->
