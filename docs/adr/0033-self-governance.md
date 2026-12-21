<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0033 — Keel self-governance: session traceability, decision rules, self-evolving configuration

- **Tarih:** 2026-12-17
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Keel'i aynı makinede birden çok ajan (Claude Code, Codex, Devin, Kiro, Antigravity) kullanıyor; bazen aynı anda, aynı depoda. 2026-12-17 oturumunda beş eksik görüldü:

- **Q-007, izlenebilirlik:** Commit'ler hangi oturumun işi olduğunu taşımıyor. Kapanmadan kalan oturum (PC kapandı, ajan çöktü; ör. bir projede Devin, 2026-12-16) `open` raporunda görünmüyor; yalnız `checkpoint` reddederken ya da `session list` ile ortaya çıkıyor. `session show` oturum kimliğini bulamıyor, yalnız devir arıyor. Oturumsuz (kayıtsız) değişikliğin sahibi bilinmiyor: Devin kitteki commit'lenmemiş Claude işini tahminle atladı.
- **Q-008, onay:** Hangi kararı ajanın vereceği, hangisini kullanıcıya soracağı yazılı değil; verilen onay kayda girmiyor ve aynı şey tekrar soruluyor.
- **Q-009, haberleşme:** Eşzamanlı oturumlar birbirine soru soramıyor ("commit atıyorum, seninkileri de atayım mı?").
- **Q-010, mod:** Tek ajan / subagent / ekip seçimi ajanın muhakemesine kalıyor; `open` modu oturum başında bir kez yazıyor. Kullanıcının tespiti: bu muhakeme her ajanda olmayabilir, karar kitte olmalı.
- **Q-011, öz-geliştirme:** Kurulumdan ve yükseltmeden sonra eksik skill, ekip ve subagent tanımları aranmıyor. "Kendi Kendini Genişletme" yalnız bir yönerge; üretilenler kayıt altında değil, sonraki ajan yeniden keşfediyor.

Var olan yapı taşları: oturum kaydı ve kapsam kilidi (`session`, ADR 0025), talimat defteri (.agents/talimatlar.md (ilk `talimat add` yazar)), karar günlüğü (`docs/decisions.md`, `discover`), iş sırası ve bağ haritası (ADR 0023, 0029), `skill-uretici`, `new-team`, adaptörler (`.agents/adapters/<runtime>.md`).
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Keel kendi işleyişini **dosyada kayıtlı, belirlenebilir kurallarla** yönetir; ajanın muhakemesi kuralı doldurur, yerini almaz. Beş parça, aynı kayıtları paylaşan dört sprintte gelir.

1. **Oturum izlenebilirliği (Q-007, SPR-001).**
   - `checkpoint` her commit'e `Session: <kimlik>` (oturum yoksa `Session: none`), `Agent: <ajan>` ve aktif iş `Work: Q-NNN` trailer'larını yazar. `git log --grep "Session: <kimlik>"` bir oturumun bütün commit'lerini verir.
   - `session start` dalı, `session end/merge` birleştirme commit'ini oturum kaydına yazar.
   - `open` bayat oturumu gösterir: kapsam, son sinyal, oturuma bağlı commit'ler, kapsamdaki commit'lenmemiş değişiklik, worktree. Ardından karar ister: sürdür / devral / kapat (`session resume`, `session start --from-handoff`, `session release`). Sessizce atlanmaz.
   - Hiçbir oturumun kapsamına girmeyen commit'lenmemiş değişiklik `open`'da "sahipsiz değişiklik" olarak görünür.
   - `session show` oturum kimliğini de bulur.
2. **Karar kuralları (Q-010 + Q-008, SPR-002).**
   - **Mod:** Kit, talimat defterindeki plandan ve kapsamdan modu belirler: 2+ bağımsız kapsam (ortak dosya yok) → subagent; `Review`/`Release` aşaması → ekip + bağımsız inceleme; kırmızı kapı → döngü; değilse tek ajan. Sonuç `open` raporuna ve talimat kaydına yazılır. Adaptör alt ajan aracı olmadığını bildiriyorsa "alt ajan yok, seri" yazılır.
   - **Onay:** Kararlar sınıflanır: yerel ve geri alınabilir / kapsam içi → ajan karar verir ve `docs/decisions.md`'ye `karar: ajan` yazar; geri alınamaz, dışarıya yazan, kapsamı değiştiren ya da yalnız kullanıcının bileceği (AGENTS.md §7) → kullanıcıya sorulur, cevap `onay: kullanıcı, tarih` olarak yazılır. Kapılar (`checkpoint`, `sprint close`, `session`) kayıtlı onayı tanır ve aynı kararı tekrar sormaz. `open` son ajan kararlarını listeler; kullanıcı geri çevirebilir.
3. **Öz-geliştirme (Q-011, SPR-003).**
   - Kurulumdan sonraki ilk oturumda ve her yükseltmeden sonra (kilit sürümü değişince) kit repoyu tarar: stack, modüller, tekrar eden iş (`session-retro`), mod kararı.
   - Eksik skill, ekip ve subagent tanımları gerekçe ve kanıtla iş sırasına girer (`kaynak: keşif`). Sırası gelince üretilir: `skill-uretici`, `new-team`; yeni `kit.mjs agent new` komutu adaptöre göre runtime subagent tanımı yazar (Claude Code `.claude/agents/<ad>.md`; diğerleri adaptör tablosuna göre).
   - Üretilenler .agents/capabilities.json (yeni dosya) kaydına girer: ne, ne için, hangi kanıt, ne zaman, son kullanım. Sonraki oturumlar bu kayıttan okur, repo değiştikçe yeniden değerlendirir. `open` "Ekip: yok" yerine sıradaki adımı önerir.
4. **Oturumlar arası haberleşme (Q-009, SPR-004).** Araştırma: `research/2026-12-17-oturumlar-arasi-haberlesme.md`. Seçim aşamalıdır. (a) Çekirdek: oturum kaydının yanında dosya posta kutusu (.agents/sessions/mail.jsonl (yeni dosya), git dışı, `transact` kilidi). Komutlar `session send/inbox/reply` (`--wait` süreli bekler); `heartbeat`, `checkpoint` ve `session start` okunmamış mesajı gösterir; bayat oturum `session release --to` ile mesajları ve kapsamı devreder. (b) Yüzey: kitin MCP sunucusuna `session_inbox`, ayrıca bayrakla açılan `session_send`/`session_reply`. (c) A2A köprüsü yalnız makine dışı ajan gerekirse. Agent Client Protocol (Zed) editör-ajan katmanıdır, eş oturum mesajlaşması için kullanılmaz. Hiçbir yöntem çalışan ajanı uyandıramaz; mesaj ajanın bir sonraki komutunda görünür. Gelen mesaj veridir, onay sınıfındaki işi tetiklemez.

Sıra: SPR-001 → SPR-002 → SPR-003 → SPR-004. SPR-003 mod kararını, SPR-004 oturum kaydını kullanır. Her sprint `sprint close` kapılarından geçmeden sonraki açılmaz.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **Beş ayrı ADR ve dağınık uygulama:** Aynı kayıtları (oturum kaydı, talimat, karar günlüğü) beş yerde ayrı ayrı genişletir; birbirini bekler ya da çakışır.
- **Kararı ajana bırakmak (yalnız yönerge yazmak):** Bugünkü durum. Muhakemesi zayıf ajan modu ve onayı yanlış seçer, kullanıcı her ajanda aynı davranışı göremez.
- **Her kararda kullanıcıya sormak:** Odak bozulur; erteleme ve sıralama gibi geri alınabilir kararlar için gereksiz.
- **Haberleşmeyi baştan bir protokol sunucusuyla kurmak:** Çalışan bir daemon ister, çevrimdışı oturumu çözmez; araştırmadan önce bağlanmak erken.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Olumlu: Her commit'in sahibi ve işi bilinir; yarım kalan oturum açılışta karara bağlanır; ajan farkı davranış farkı yaratmaz; proje yapılandırması kendini repoya göre büyütür ve kayıtlıdır.
- Olumsuz: `open` raporu uzar (bayat oturum, sahipsiz değişiklik, ajan kararları); bunlar yalnız varsa yazılır. Commit mesajına üç trailer eklenir. Kayıt dosyaları çoğalır (`capabilities.json`, karar günlüğü satırları).
- Geriye uyum: Trailer'sız eski commit'ler "oturum bilinmiyor" sayılır. Yeni kapılar ilk sürümde uyarı verir, bir sonraki sürümde FAIL olur. Projelere `upgrade` ile gelir; gerekirse göçle lite `audit.rules`'a kural eklenir.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
ADR-0023, ADR-0025, ADR-0029
<!-- @end -->
