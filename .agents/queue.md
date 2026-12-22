# İş sırası

> Odak ve öncelik kaydı (ADR 0023, `skills/odak-sira/SKILL.md`). Komut: `node scripts/kit.mjs queue`.
> Elle de düzenlenebilir; satır biçimi: `- [P1] iş · eklendi 2026-12-12`. Tek aktif iş; yeni istek sıraya girer, aktif bitmeden ona geçilmez (R9).

<!-- queue:last-id 15 -->

## Aktif

<!-- tek iş; doğrulanıp bitmeden başka konuya geçilmez -->
- [P1] Q-012 upgrade commit'lenmemiş dosyaya yazmadan önce dursun: yazacağı/göç edeceği dosyalardan git'te kirli olanları listeleyip reddetsin (--allow-dirty ile geçilir) ve geçilirse önceki hallerini arşive alsın; 2026-12-17'de iki projede başka işin kirli AGENTS.md/CONTEXT.md/SKILL.md dosyaları yedeksiz değişti · eklendi 2026-12-17 Ayrıca checkpoint kapısı (verify --strict, devir kontrolü) seçilmeyen kirli dosyaya bakıp seçici commit'i durduruyor (iki projede --skip-gates gerekti); kapı yalnız seçilen dosyaları ölçsün. · başladı 2026-12-22

## Sırada

<!-- öncelik P0 > P1 > P2; her iş bitince sırayı mevcut duruma göre yeniden düzenle -->
- [P1] Q-008 Onay politikası: ajan kapsam ve etkiye göre kararı kendisi verir (geri alınabilir/yerel/kapsam içi: karar ajan, kayda yazılır) ya da kullanıcıya sorar (geri alınamaz, dış yazma, kapsam değişikliği - AGENTS §7); kullanıcı onayı kayda girer (onay: kullanıcı, tarih) ve kit kapıları onaylı kararı tekrar sormadan geçirir; open ajan kararlarını listeler, kullanıcı geri çevirebilir · eklendi 2026-12-17 · refs Q-007, SPR-002, ADR-0033
- [P1] Q-011 Kendi kendini geliştiren proje yapılandırması: ilk kurulumdan sonraki ilk oturumda ve her upgrade'den sonra kit repoyu tarar (stack, modüller, tekrar eden iş, Q-010 mod kararı) ve eksik skill/ekip/subagent tanımlarını gerekçeli olarak iş sırasına koyar; sırası gelince üretir (skill-uretici, new-team, runtime subagent tanımı: .claude/agents vb.); üretilenler kayda girer (ne için, hangi kanıt, ne zaman) ve sonraki oturum/ajanlar onu kullanır, repo değiştikçe günceller. open 'Ekip: yok' yerine adım önerir · eklendi 2026-12-17 · refs Q-010, SPR-003, ADR-0033
- [P2] Q-009 Eşzamanlı oturumlar arası haberleşme: ACP (Agent Client Protocol / Agent Communication Protocol, A2A birleşmesi) ya da yerel röle ile oturumlar birbirine kapsam, kilit, devir ve soru iletsin; önce araştır (repo-research; yerel ajan rölesi projesine bak), dosya tabanlı oturum kaydına ek mi yerine mi karar ver. Örnek (2026-12-17): Devin kitte Claude'un commit'lenmemiş işini görüp dokunmadı; haberleşme olsa 'commit atıyorum, seninkileri de atayım mı' diye sorabilir, sahibi 'hayır, testim koşuyor' ya da 'şu dosyalar benim' diye cevaplardı. Kayıtsız (oturumsuz) değişikliğin sahibi de bilinmeli · eklendi 2026-12-17 · refs Q-007, SPR-004, ADR-0033

## Değerlendirilecek

<!-- arada söylenenler: zamanı gelince sıraya al ya da gerekçeyle bırak -->
- [?] Q-013 upgrade künyedeki sourceKit bu makinede artık yoksa (ör. silinmiş Codex worktree yolu) onu bulunan kit yoluyla değiştirsin; şimdi yalnız sourceKits'e ekliyor (bir projede) · eklendi 2026-12-17

## Bitti

<!-- son 20 -->
- [x] Q-010 open modu iş anında yeniden değerlendirsin: istek/plan 2+ bağımsız parça içeriyorsa 'Mod: subagent' ve parçaları öner; oturum açmadan kit dosyası değişiyorsa uyar (orchestration §1 ve §2.1 okunacak dosyada kalmasın, karar anında görünsün). Karar ajanın muhakemesine bırakılmaz: kit belirlenebilir kuralla verir (plandaki bağımsız kapsam sayısı, dosya çakışması, aşama), open ve talimat defterine yazar; alt ajan aracı olmayan ajan için 'alt ajan yok, seri' kaydı; hangi ajan gelirse gelsin aynı kararı görür (kullanıcı 2026-12-17) · eklendi 2026-12-17 · bitti 2026-12-22 · refs Q-007, SPR-002, ADR-0033 · not: modplan.mjs deterministik karar — open Mod: satırı + talimat defteri Mod: alanı; 14 ürüne dağıtıldı
- [x] Q-015 i18n hardcoded-string WARN kurallari: stack basina regex cikar (kit projeleri + PC kodu), audit.rules'a WARN olarak ekle; once stack envanteri cikarildi (rust: proje-l/proje-n/proje-e/proje-f, ts: proje-a/proje-j, py: proje-g, generic: gerisi) · eklendi 2026-12-22 · bitti 2026-12-22 · refs Q-007
- [x] Q-007 Commit ve dal kararlarını oturumla ilişkilendir: checkpoint 'Session: <kimlik>' (+ ajan, iş Q-NNN) trailer'ı yazsın; session dal açarken/merge ederken kaydı tutsun; oturumsuz commit 'Session: none' ile açık olsun; git log'dan oturuma geri izlenebilsin. Amaç yarım kalan oturum: PC kapanır/ajan çöker, oturum kapanmaz (ör. bir projede Devin, 2026-12-16). open bayat oturumu göstersin (kapsam, son sinyal, oturuma bağlı commit'ler, kapsamdaki commit'lenmemiş değişiklik, worktree) ve karar istesin: sürdür / devral / kapat; sessizce atlanmasın. session show oturum kimliğini de bulsun (şimdi yalnız devir arıyor) · eklendi 2026-12-17 · bitti 2026-12-22 · refs ADR-0025, SPR-001, ADR-0033 · not: checkpoint Session/Agent/Work trailer + session show id + open bayat oturum raporu + session resume; testler yeşil
- [x] Q-014 Ad-hoc: README TR/EN + logo + LICENSE; AGENT_KIT_* env rename kalıntıları; SkillHub kaldırma; delphi/pascal skill'leri çıkıp 5 community skill eklenmesi; git geçmişi tek kimlik + Conventional Commits normalize + bot imzaları sökme; commit konusu standardı kuralı (checkpoint-commit + checkpoint.mjs) · bitti 2026-12-21
- [x] Q-006 Kiti Keel olarak yeniden adlandır: paket/plugin adı, CLI (keel), npx, KEEL_KIT_DIR + AGENT_KIT_DIR geriye uyum, yapılandırma klasörü, sourceKit, dokümanlar; eski adlar bir sürüm geçerli kalır (göç) · eklendi 2026-12-17 · bitti 2026-12-17
- [x] Q-004 Stack release/boyut standardi: Rust [profile.release] (lto, strip, codegen-units, opt-level, panic), cargo bloat, Tauri NSIS lzma; Go, .NET, Node/web, Flutter, Delphi karsiliklari; stack paketi skill + conform bulgusu · eklendi 2026-12-17 · bitti 2026-12-17 · not: kit 0.46.0: release-boyut skill (base pack), stack skill yonlendirmeleri, conform release bulgusu + conformSkip; 0.45.0 Rust projesi upgrade 0 manual; testler 215/216 (self-upgrade:65 eski ortam hatasi)
- [x] Q-005 bir mockup deposunu kit 0.45.0'a upgrade et · eklendi 2026-12-17 · bitti 2026-12-17 · not: proje <sha>: kit 0.45.0 @ 8ea5208, R35/R36 yerinde, kodlama borcu yok, verify yesil
- [x] Q-003 Kodlama butunlugu denetimi: gecersiz UTF-8, U+FFFD, cift kodlanmis Turkce karakter, BOM kurali; verify kurali + pre-commit + lite gocu · eklendi 2026-12-17 · bitti 2026-12-17 · not: kit 0.45.0: encoding.mjs + verify R36 + baseline + 0.45.0 gocu + AGENTS R12/lite Kodlama satiri; 0.44.0 projesi upgrade 0 manual, yeni bozuk dosya pre-commit'te engellendi; testler 210/211 (self-upgrade:65 eski ortam hatasi)
- [x] Q-002 Bag haritasi: kimlik+refs, kit.mjs graph (json/toon), verify kopuk bag kontrolu (ADR 0029) · eklendi 2026-12-17 · bitti 2026-12-17 · refs ADR-0029 · not: kit 0.44.0: graph.mjs, queue Q-NNN+refs, REFS bloklari, verify R35, 0.44.0 gocu; 0.43.0 projesi upgrade ile 0 manual + verify yesil; testler 201/203 (queue testi duzeltildi, self-upgrade:65 eski ortam hatasi)
- [x] Q-001 adopt/upgrade: agent-conventions biçimli AGENTS.md tanima + eski scripts/*.ps1 normalizasyonu · eklendi 2026-12-12 · bitti 2026-12-13 · not: convertAgents agent-conventions basliklarini tanir, numarali cekirdek bolumleri dosya sonuna (proje sahipl) tasir, kit-lite bolumleri blok metnine cevrilir; eski .ps1 kopyalari satir-sonu/kucuk-fark normalize edilerek taninir, gercekten farkli olanlar korunup kullanimlari listelenir. 167/167 test yesil
