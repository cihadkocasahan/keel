# İş sırası

> Odak ve öncelik kaydı (ADR 0023, `skills/odak-sira/SKILL.md`). Komut: `node scripts/keel.mjs queue`.
> Elle de düzenlenebilir; satır biçimi: `- [P1] iş · eklendi 2026-12-12`. Tek aktif iş; yeni istek sıraya girer, aktif bitmeden ona geçilmez (R9).

<!-- queue:last-id 89 -->

## Aktif

<!-- tek iş; doğrulanıp bitmeden başka konuya geçilmez -->

## Sırada

<!-- öncelik P0 > P1 > P2; her iş bitince sırayı mevcut duruma göre yeniden düzenle -->

## Değerlendirilecek

<!-- arada söylenenler: zamanı gelince sıraya al ya da gerekçeyle bırak -->

## Bitti

<!-- son 50 -->
- [x] Q-088 ince: thin projelerde hook komutlari bare `keel` yaziyor — Windows'ta keel.cmd shim'i her hook ateslemesinde gorunur cmd penceresi acip kapatiyor (kullanici sikayeti). rewriteHookCmd node+keel.mjs yoluna cevrilmeli ya da platforma gore dogru bicim secilmeli; mutlak yol commit'lenen dosyaya sizmamali · eklendi 2026-12-28 · bitti 2026-12-28 · not: teshis duzeltildi: sorun bare keel degil, Devin host'unun hook spawn'unda pencere gizlememesi; her tur Stop flash'i -> devin CHAT_HOOKS events=['SessionEnd'], ensureChatHooks eski olaylardan kendi hook'unu temizler; repo .devin/hooks.v1.json Stop silindi; SessionStart/End'de tek seferlik flash kalir (kabul)
- [x] Q-089 legacy agent-env-setup kalintilarini kaldir: configPath fallback, ~/.agent-env-setup, MARKERS/OURS regex, verify fallback, committer cift yazim, testler (tek makine, eski kurulum yok) · eklendi 2026-12-28 · bitti 2026-12-28 · not: agent-env-setup legacy: configPath fallback, ~/.agent-env-setup, MARKERS/OURS, verify fallback, committer cift yazim, kitVersion/sourceKit normalize, AGENT_* env yazimi KEEL_HOME'a indirildi (okuma korunur), memory-sink user_id=keel, install.ps1 AGENT_* fallback temizligi; install+committer testleri 33/33 yesil
- [x] Q-087 Mod->rol eslemesi: orchestration.md'ye asama->onerirol tablosu + recon'a rol onerisi (Q-086 takip isi) · eklendi 2026-12-28 · bitti 2026-12-28 · not: commit 4f31dd7; orchestration rol tablosu + recon --role onerisi + working-guide
- [x] Q-086 Rol bazli alt ajan hareket tarzilari (workflow-runner, spec-yazari, planlayici vb.) + agent new'a rol destegi + coklu runtime ajan dosyasi (claude-code disinda) + birlesik is takip gorunumu · eklendi 2026-12-28 · bitti 2026-12-28 · not: commit 0020bba; roles+agent new --role+coklu runtime+board+version; verify 0 FAIL; hedefli suitler yesil; tam suit CI'da
