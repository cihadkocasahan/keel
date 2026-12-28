# İş sırası

> Odak ve öncelik kaydı (ADR 0023, `skills/odak-sira/SKILL.md`). Komut: `node scripts/keel.mjs queue`.
> Elle de düzenlenebilir; satır biçimi: `- [P1] iş · eklendi 2026-12-12`. Tek aktif iş; yeni istek sıraya girer, aktif bitmeden ona geçilmez (R9).

<!-- queue:last-id 103 -->

## Aktif

<!-- tek iş; doğrulanıp bitmeden başka konuya geçilmez -->
- [P0] Q-103 v0.60.0 release: onay kaydi + kanit + VERSION bump + tag · eklendi 2026-12-28 · başladı 2026-12-28

## Sırada

<!-- öncelik P0 > P1 > P2; her iş bitince sırayı mevcut duruma göre yeniden düzenle -->

## Değerlendirilecek

<!-- arada söylenenler: zamanı gelince sıraya al ya da gerekçeyle bırak -->

## Bitti

<!-- son 50 -->
- [x] Q-099 alt ajan isci durum kaydi — dispatch benzeri JSONL + board yansimasi; suskunluk/timeout basari sayilmaz, kor-kor retry yok kurali workflow-runner'a · eklendi 2026-12-28 · bitti 2026-12-28
- [x] Q-098 spec disiplini — plan-author/spec-writer rollerine self-contained spec sablonu (hedef, degisiklik, kisitlar, duzenlenebilir dosyalar, kanit kriteri) · eklendi 2026-12-28 · bitti 2026-12-28
- [x] Q-102 20 thin workspace attached'a cevrilir: her repoda detach + keel.json/.agents/keel-hidden.py/AGENTS.md keel blogu/hook izleri silinir + attach --mode attached --name <ayni ad> (id korunur, state tasinir) + tek commit; oncesinde Q-101 converter karari gerekebilir · eklendi 2026-12-28 · bitti 2026-12-28
- [x] Q-101 attach mod gecisi birinci sinif degil: thin↔attached ceviriminde id+state korunup repo ayak izi hedef kie cevrilmeli ya da net hata; attach oncesi keel.json/dirty kontrolu + detach/attach oncesi otomatik keel export yedegi (state korunuyor ama sigorta; kullanici geri donebilsin ya da tasidigi yerde import etsin); ayrica --migrate .agentwork/worktrees (nested git worktree) kopyasinda EPERM — atlaniyor ya da yeniden kuruluyor · eklendi 2026-12-28 · bitti 2026-12-28
- [x] Q-100 lite→thin migrate kart alanlarini dusuruyor: brief/secimler/conformSkip keel.json'a tasinmali; ardindan 3 vendored lite urun thin'e cevrilir · eklendi 2026-12-28 · bitti 2026-12-28
- [x] Q-096 adopt/upgrade 0.34.0 projesinde uretilen AGENTS.md/CHANGELOG bozuk cikti: cozulmemis PS degiskenleri ($stackDisplay, $topDirsLine) ve U+0007 zil karakteri (\a kacisi) literal kaldi; R32 yakaladi, elle duzeltildi — template/fill tarafinda eski cevaplarda kacis ve degisken sanitizasyonu denetlenmeli · eklendi 2026-12-28 · bitti 2026-12-28
- [x] Q-097 chat export/hook'un yazdigi docs/chats/*-ozet.md iskeleti (doldurulacak TODO) git'te untracked iken verify R08 + chatProblems + close kapisini blokluyor; untracked ozet taslak sayilmali, commit'lenen TODO'lu özet bulgu kalmali · eklendi 2026-12-28 · bitti 2026-12-28
- [x] Q-095 chatHooks ayari olu: setup yaziyor ama hicbir kod okumuyor; kapaliysa sohbet hook'lari kurulmamali/kaldirilmali · eklendi 2026-12-28 · bitti 2026-12-28
- [x] Q-094 fleet karar-kaydi gecisi: 20 thin proje step check mekanik borc · eklendi 2026-12-28 · bitti 2026-12-28 · not: fleet gecisi tamam; kalan bulgular insan/oturum isi
- [x] Q-093 attach idempotent degil: thin manifest alanlarini (skillPacks, mode, sdlc, strictHooks) yeniden attach'te dusuruyor · eklendi 2026-12-28 · bitti 2026-12-28 · not: commit 133f094; harness.test 4/4 yesil
- [x] Q-092 thin/attached projelerde paket skill kapisi proje skills/ yerine motor skills/ kontrol etmeli · eklendi 2026-12-28 · bitti 2026-12-28 · not: commit 2035455; step.test 10/10 yesil; verify 0 FAIL
- [x] Q-091 repo inceltme: ps1 sadelestirme, compat shim temizligi (kit alias, kitVersion, env alias), migrations/archive triaj · eklendi 2026-12-28 · bitti 2026-12-28 · not: compat shim'ler temizlendi (kit.mjs, kitVersion, env alias); ps1 urun yuzeyi olarak korunuyor; migrations filo 0.30-0.51 yuzunden gerekli; archive/handoffs denetim kaydi. capability hook-format fix + thin/attached regresyon fix dahil. npm test: 427 pass / 4 fail -> 4 fail duzeltildi, hedefli suitler yesil
- [x] Q-090 penceresiz hook sarmalayicisi: pythonw+keel-hidden.py (stdin/stdout ileten, CREATE_NO_WINDOW) — keele gom, relative path ile commit'lenebilir hook komutu uret; pythonw yoksa node fallback · eklendi 2026-12-28 · bitti 2026-12-28 · not: keel-hidden.py+pythonwAvailable+hiddenHookBin; tools/harness hook komutlari pythonw bicimine cevrildi (fallback node); thin attach normalize; payload+test guncel; T-20261228-08
- [x] Q-088 ince: thin projelerde hook komutlari bare `keel` yaziyor — Windows'ta keel.cmd shim'i her hook ateslemesinde gorunur cmd penceresi acip kapatiyor (kullanici sikayeti). rewriteHookCmd node+keel.mjs yoluna cevrilmeli ya da platforma gore dogru bicim secilmeli; mutlak yol commit'lenen dosyaya sizmamali · eklendi 2026-12-28 · bitti 2026-12-28 · not: teshis duzeltildi: sorun bare keel degil, Devin host'unun hook spawn'unda pencere gizlememesi; her tur Stop flash'i -> devin CHAT_HOOKS events=['SessionEnd'], ensureChatHooks eski olaylardan kendi hook'unu temizler; repo .devin/hooks.v1.json Stop silindi; SessionStart/End'de tek seferlik flash kalir (kabul)
- [x] Q-089 legacy agent-env-setup kalintilarini kaldir: configPath fallback, ~/.agent-env-setup, MARKERS/OURS regex, verify fallback, committer cift yazim, testler (tek makine, eski kurulum yok) · eklendi 2026-12-28 · bitti 2026-12-28 · not: agent-env-setup legacy: configPath fallback, ~/.agent-env-setup, MARKERS/OURS, verify fallback, committer cift yazim, kitVersion/sourceKit normalize, AGENT_* env yazimi KEEL_HOME'a indirildi (okuma korunur), memory-sink user_id=keel, install.ps1 AGENT_* fallback temizligi; install+committer testleri 33/33 yesil
- [x] Q-087 Mod->rol eslemesi: orchestration.md'ye asama->onerirol tablosu + recon'a rol onerisi (Q-086 takip isi) · eklendi 2026-12-28 · bitti 2026-12-28 · not: commit 4f31dd7; orchestration rol tablosu + recon --role onerisi + working-guide
- [x] Q-086 Rol bazli alt ajan hareket tarzilari (workflow-runner, spec-yazari, planlayici vb.) + agent new'a rol destegi + coklu runtime ajan dosyasi (claude-code disinda) + birlesik is takip gorunumu · eklendi 2026-12-28 · bitti 2026-12-28 · not: commit 0020bba; roles+agent new --role+coklu runtime+board+version; verify 0 FAIL; hedefli suitler yesil; tam suit CI'da
