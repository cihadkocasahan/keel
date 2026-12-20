# Oturumlar arası haberleşme — araştırma (Q-009)

Tarih: 2026-12-17 · Kapsam: Keel (`agent-env-setup`) eşzamanlı ajan oturumlarının birbirine soru, kilit, devir iletmesi · Durum: araştırma, karar önerisi (ADR değil)

## 1. Özet

- "ACP" iki ayrı şeydir. **Agent Client Protocol** (Zed) editör ↔ ajan protokolüdür; iki eş oturumun birbirine mesaj atması için tasarlanmamıştır. **Agent Communication Protocol** (IBM/BeeAI) ajan ↔ ajan protokolüydü; Ağustos 2025'te **A2A**'ya katıldı ve geliştirmesi durdu. A2A Ağustos 2026'da Linux Foundation altındaki **Agentic AI Foundation (AAIF)** projesi oldu; kararlı sürüm **v1.0.1**, v1.1 RC aşamasında.
- Eş oturum mesajlaşması için doğru standart A2A'dır; ama Claude Code, Codex, Devin, Kiro ve Antigravity'nin hiçbiri **yerleşik A2A sunucusu** sunmuyor. Hepsine ancak üçüncü taraf sarmalayıcılarla (PTY/ACP köprüsü + daemon) ulaşılıyor.
- `D:\projects\proje-a` adına rağmen **ajan oturumu rölesi değil**; Chrome profil/tarayıcı otomasyonu için loopback köprü + NATS taşıması. Keel'e doğrudan alınacak bir mesajlaşma katmanı yok.
- Öneri: **aşamalı**. Önce dosya tabanlı posta kutusu (oturum kaydının yanında, `transact` kilidiyle), CLI + heartbeat/checkpoint entegrasyonu. Sonra aynı depoyu okuyan **MCP araçları** (`session_send`, `session_inbox`, `session_ask`). A2A yalnız dış ajanlar gerekirse, ince bir köprüyle ve bu depoya bağlanarak.

## 2. Protokollerin güncel durumu

### 2.1 Agent Client Protocol (Zed) — editör ↔ ajan

- Amaç: bir editörün (Zed, JetBrains, Xcode, Devin Desktop…) bir kodlama ajanını stdio üzerinden JSON-RPC ile sürmesi. LSP benzeri, istemci-sunucu ilişkisi; iki eş oturum arasında konuşma modeli yok.
- Destek (2026 sonu):
  - **Gemini CLI**: ilk referans uygulama.
  - **Claude Code**: Zed'in SDK adaptörüyle (`claude-code-acp`); yerleşik değil, adaptör.
  - **Codex CLI**: `codex-acp` adaptörüyle.
  - **Kiro CLI**: ACP listesinde; `kiro.dev/docs/cli/acp`.
  - **Antigravity CLI**: `agy acp` ile yerleşik ACP sunucusu (protokol sürümü 1, stdio).
  - **Devin**: Devin Desktop bir ACP **istemcisi** (üçüncü taraf ajanları içinde çalıştırır); terminal yetenekleri ve oturum modları yok. Devin CLI için ACP belgesi bulunamadı.
- Keel açısından anlamı: ACP, Keel'in bir ajanı **başlatıp sürmesi** (orkestrasyon) için kullanılabilir; çalışan iki bağımsız oturumun konuşması için değil.

### 2.2 Agent Communication Protocol (IBM/BeeAI) → A2A

- Mart 2025'te BeeAI için çıktı, aynı yıl Linux Foundation'a bağışlandı. 29 Ağustos 2025'te IBM ve Google ACP'nin A2A ile birleştiğini duyurdu; ACP ekibi aktif geliştirmeyi bıraktı, BeeAI artık A2A kullanıyor. IBM sayfaları "ACP artık A2A'nın parçası" diyor.
- Karışmasın: Cisco AGNTCY'nin "Agent Connect Protocol"ü de ACP diye anılıyor; ayrı proje.

### 2.3 A2A (Agent2Agent)

- Google kaynaklı; Haziran 2025'te Linux Foundation projesi, **17 Ağustos 2026'da AAIF'e** (MCP, AGENTS.md, goose ile aynı çatı) taşındı.
- Sürüm: v1.0.0 (12 Mart 2026), **v1.0.1** (26 Mayıs 2026) kararlı; v1.1.0 RC 29 Ekim 2026'da etiketlendi (son sürüm doğrulanmadı `[?]`).
- Model: Agent Card ile keşif, HTTP(S) üzerinde JSON-RPC/gRPC, Task yaşam döngüsü, `input-required` durumu (senkron soru-cevaba uygun), push bildirimleri. Her ajanın **ağdan erişilebilir bir sunucu** olması varsayılır.
- Kodlama ajanlarında yerleşik A2A yok. Topluluk köprüleri: `a2acode` (A2A → ACP ile Claude/Gemini/Codex sürer), `synapse-a2a` (CLI'yi PTY'de çalıştırıp yanına A2A sunucusu koyar), `codex-a2a-server`, `a2abridge` (MCP üzerinden Claude Code/Codex/Gemini/Cursor eşleri mesajlaşır), `a2acp`. Hepsi ayrı daemon ve çoğu Python/Go bağımlılığı getirir; olgunluk düşük/orta.

### 2.4 Hangisi eş oturum mesajlaşması için

Eş oturumlar için standart **A2A**'dır. Agent Client Protocol bu iş için yanlış katman. Pratikte ise bugün tüm hedef ajanların **ortak paydası MCP**: hepsi MCP istemcisi. Not: Claude Code'un deneysel "agent teams" özelliği de eşler arası mesajlaşmayı **dosya tabanlı posta kutusu + kilit dosyası** ile yapıyor (`~/.claude/teams/<takım>/inboxes/`); yani endüstride tek makine için seçilen çözüm de dosya.

## 3. `proje-a` incelemesi

- Ne yapar: Chrome profillerini yönetme (kapatma, envanter, profil açma, eklenti/yer imi), workflow çalıştırma. MCP stdio sunucusu (`src/interfaces/mcp/server.cjs`) + `127.0.0.1:8712` loopback komut köprüsü + Chrome eklentisi; isteğe bağlı NATS taşıması; uzak host ajanı (`src/host/*`).
- Olgunluk: `npm test` 425/425 (HANDOFF, 2026-12-09); NATS canlı kabul ve uzak host kabulü beklemede; çalışma ağacında 15 commit'lenmemiş dosya.
- Ajan oturumları arası mesajlaşma, posta kutusu, A2A/ACP kodu **yok** (`grep` ile `a2a|inbox|mailbox` aramasında yalnız NATS sözleşmesi ve log çıktı).
- Yeniden kullanım: kavramsal olarak iki parça işe yarar — (1) loopback'e sabitlenmiş, port çakışmasında yabancı servisi sahiplenmeyen köprü deseni; (2) taşıma soyutlaması (local ↔ NATS). Kod olarak alınacak bir şey yok; ayrıca proje `.cjs` + `ws` bağımlılığı, Keel ise bağımlılıksız `.mjs`.

## 4. Keel'in bugünkü zemini

- `scripts/lib/session.mjs`: kayıt `.agents/sessions.json` (uzak dal modunda `refs/kit/sessions`), olay günlüğü `.agents/logs/sessions.jsonl`, yazma `transact()` ile proje kilidi altında (uzak modda iyimser yeniden deneme). Alanlar: `id, agent, scope, branch, stage, worktree, clone, heartbeatAt, status, summary, next, toAgent`.
- Bayatlık: `session list --stale-hours 4` → `[BAYAT]`. Yani kesilen oturum zaten **heartbeat yaşı** ile tespit edilebiliyor; eksik olan, bunun bir devir/soru akışına bağlanması.
- `mcp/kit-server.mjs`: salt-okunur MCP sunucusu (`kit_status`, `kit_verify`…); yazma aracı yok.

## 5. Seçeneklerin karşılaştırması

| Ölçüt | (a) Dosya posta kutusu | (b) MCP araçları | (c) A2A/ACP + yerel röle |
|---|---|---|---|
| Ağ/daemon gerektirmez | Evet | Evet (stdio; her oturum kendi sunucu sürecini açar) | Hayır (HTTP sunucu + röle daemon'u) |
| Bir oturum kapalı/kesik iken | Mesaj dosyada kalır; dönünce ya da devralan okur | (a) üstüne kurulursa aynı; bellek içi olursa kaybolur | Alıcı kapalıysa teslim yok; röle kuyruk tutmazsa kayıp |
| Senkron soru-cevap | Yarı: soran `--wait` ile süreli bekler; cevap alıcının bir sonraki heartbeat/checkpoint'ine bağlı | Aynı sınır: MCP sunucusu ajanı uyandıramaz (push yok), ajan aracı çağırınca görür | Protokolde var (`input-required`), ama ajan çalışırken araya girmek yine köprüye bağlı |
| Çapraz klon (Gitea uzak dal modu) | `refs/kit/sessions` gibi `refs/kit/mail` ile genişletilebilir | (a) ile aynı | Ağ gerektirir |
| Çaba | S–M | S (a hazırsa) | L |
| Risk | Yarış/bozuk JSON (kilitle çözülür), sırrın mesaja yazılması, depo şişmesi | Salt-okunur sözleşmenin bozulması (yazma aracı); araç adlarının platformlarda farklı görünmesi | Bağımlılık, güvenlik (yerel port), olgunlaşmamış köprüler, Windows'ta süreç yönetimi |

Kritik gözlem: **Hiçbir seçenek çalışan bir ajanı uyandıramaz.** Ajan yalnız kendi döngüsünde bir şey çağırınca (komut, MCP aracı, hook) mesajı görür. Bu yüzden "senkronluk" teslim mekanizmasından değil, **okuma noktalarının sıklığından** gelir: heartbeat, checkpoint, commit öncesi, `session start`. Claude Code'da ek olarak `UserPromptSubmit`/`PostToolUse` hook'u ile her adımda gelen kutusu gösterilebilir (diğer platformlarda karşılığı adaptörde `[?]`).

## 6. Öneri

**Aşamalı birleşim: (a) çekirdek → (b) yüzey → (c) yalnız gerekirse.**

1. **Aşama 1 (S) — dosya posta kutusu, oturum kaydına bağlı.**
   - Depo: `.agents/sessions/mail.jsonl` (tek dosya, ekle-yaz; `transact` ile aynı proje kilidi). Kayıt: `{id, from, to, kind: note|ask|answer|claim|handover, ref, paths[], body, at, ttl, status}`. `to` bir oturum kimliği, `agent:<ad>` ya da `*`. Sır yazımı R7 ile yasak; gövde 2 KiB sınırlı, `protectRecord` ile aynı maskeleme.
   - Komutlar: `kit.mjs session send --id <ben> --to <o> --kind ask --paths a,b "commit atıyorum, bunları da ekleyeyim mi?"`, `session inbox --id <ben> [--ack <mesaj>]`, `session reply --id <ben> --to-msg <m> "hayır, testim koşuyor"`, `session ask ... --wait 120` (süreli bekleme, zaman aşımında "cevap yok" ile döner; varsayılan davranış: **dokunma**).
   - Bağlantılar: `session heartbeat` ve `checkpoint` çıktısının sonunda okunmamış mesaj sayısı + ilk satırlar; `session start` açılışta gelen kutusunu gösterir; `session end` okunmamış `ask` varsa uyarır.
   - Sahiplik sorusu: commit öncesi (checkpoint-commit) değişen dosyalar aktif oturumların `scope`'una göre eşlenir; başka oturuma düşen dosya varsa otomatik `ask` önerilir, cevap yoksa o dosyalar commit'e girmez (bugünkü "sessizce atla" davranışı, ama artık kayıtlı ve sahibine bildirilmiş). Hiçbir oturuma düşmeyen dosya "sahipsiz" diye raporlanır (Q-009 notu).
   - Kesik oturum: heartbeat yaşı eşiği aşan oturuma `session list` `[BAYAT]` yanında "devralınabilir" der; `session release --id <eski> --to <yeni>` okunmamış mesajları ve kapsamı yeni oturuma devreder, eskisine `handover` kaydı bırakır.
   - Testler: iki sahte oturumla send/inbox/reply, eşzamanlı ekleme (kilit), bayat oturum devri, `--wait` zaman aşımı.
2. **Aşama 2 (S) — MCP yüzeyi.** `kit-server.mjs`'e `session_inbox` (salt-okunur) ve ayrı bayrakla açılan `session_send`/`session_reply` ekle; hepsi Aşama 1 fonksiyonlarını çağırır, kendi deposu yok. Salt-okunur sözleşmeyi değiştirdiği için kısa bir ADR gerekir.
3. **Aşama 3 (koşullu, L).** Makine dışı ajanlar ya da bulut oturumları gerekirse: posta kutusunu A2A Task'larına eşleyen ince bir yerel köprü (yalnız `127.0.0.1`, proje-a'deki port sahiplenmeme deseniyle). Çapraz klon için önce daha ucuz yol: `refs/kit/mail` (mevcut `refs/kit/sessions` mekanizmasının kopyası).

Neden (a) çekirdek: daemon yok, kapalı oturumda mesaj kaybolmaz, oturum kaydıyla aynı kilit ve aynı devir akışı, beş platformun hepsi CLI çalıştırabiliyor; Claude Code'un kendi takım mesajlaşması da aynı deseni kullanıyor.

## 7. Riskler ve açık sorular

- **Okuma sıklığı:** ajan heartbeat/checkpoint atmazsa soru cevapsız kalır. Önlem: `--wait` zaman aşımında güvenli varsayılan (dokunma), hook'lu platformlarda her adımda gösterim. `[?]` Codex/Devin/Kiro/Antigravity'de adım başı hook karşılığı adaptörde doğrulanmalı.
- **Uydurma cevap:** ajan mesajı talimat gibi algılayabilir. Mesaj gövdesi "veri" olarak gösterilmeli; yalnız aynı projedeki kayıtlı oturumlardan gelen `answer` kararı etkiler, onay gerektiren işler (silme, push) yine kullanıcıya gider.
- **Depo hijyeni:** `mail.jsonl` git dışında tutulmalı (`.gitignore`) ve `ttl`/kapanışta sıkıştırılmalı.
- **Kayıtsız değişiklik:** oturumu olmayan ajanın değişikliğinin sahibi bilinemez; `session start` zorunluluğu (R17/R18) bunu sınırlar ama tam çözmez.
- `[?]` A2A v1.1 son sürümü yayımlandı mı — doğrulanmadı.

## Kaynaklar

- Zed — Agent Client Protocol: https://zed.dev/acp
- Zed — ACP ilerleme raporu: https://zed.dev/blog/acp-progress-report
- Zed — Claude Code via ACP: https://zed.dev/blog/claude-code-via-acp
- Zed — Codex is live in Zed: https://zed.dev/blog/codex-is-live-in-zed
- Zed — External agents belgesi: https://zed.dev/docs/ai/external-agents.html
- ACP ajan listesi: https://agentclientprotocol.com/overview/agents
- Antigravity CLI ACP: https://antigravity.google/docs/cli/acp/
- Devin Desktop ACP: https://docs.devin.ai/desktop/acp
- IBM Research — Agent Communication Protocol (A2A'ya katıldı notu): https://research.ibm.com/projects/agent-communication-protocol
- LF AI & Data — ACP/A2A birleşme duyurusu: https://lfaidata.foundation/?p=7689
- Linux Foundation — A2A projesi kuruluşu: https://linuxfoundation.org/press/linux-foundation-launches-the-agent2agent-protocol-project-to-enable-secure-intelligent-communication-between-ai-agents
- Linux Foundation — A2A ilk yıl / v1.0: https://www.linuxfoundation.org/press/a2a-protocol-surpasses-150-organizations-lands-in-major-cloud-platforms-and-sees-enterprise-production-use-in-first-year
- AAIF — A2A joins AAIF: https://aaif.io/blog/a2a-joins-aaif
- Axios — A2A'nın yeni evi (2026-08-17): https://axios.com/2026/08/17/a2a-agentic-ai-foundation-open-ai-standards
- Microsoft — A2A v1 .NET: https://devblogs.microsoft.com/agent-framework/a2a-v1-is-here-cross-platform-agent-communication-in-microsoft-agent-framework-for-net/
- ppc.land — A2A sürüm durumu (v1.0.1, v1.1 RC): https://ppc.land/agent2agent-protocol-a2a/
- Claude Code — Agent teams: https://code.claude.com/docs/en/agent-teams
- Agent teams mimari incelemesi (dosya posta kutusu): https://dev.to/nwyin/reverse-engineering-claude-code-agent-teams-architecture-and-protocol-o49
- Topluluk köprüleri: https://pypi.org/project/a2acode/ · https://pypi.org/project/synapse-a2a/ · https://pypi.org/project/codex-a2a-server/0.2.0/ · https://pkg.go.dev/github.com/vbcherepanov/a2abridge
- Yerel: `D:\projects\proje-a` (README.md, HANDOFF.md, package.json, src/), `D:\projects\agent-env-setup\scripts\lib\session.mjs`, `D:\projects\agent-env-setup\mcp\kit-server.mjs`
