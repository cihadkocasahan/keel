# Adaptör: Claude Code

> Kaynak: Keel deposu research/2026-11-16-platform-dortlu.md §2 (resmî dokümanlar: code.claude.com/docs/en/memory, hooks, claude-directory). İçerik kopyalanmaz; tek kaynak `AGENTS.md` (ADR 0001).

## 1. Runtime Kimliği ve Otomatik Yükleme

- **Çalışma ortamı:** Claude Code. Tespit: `CLAUDECODE=1` (Bash/PowerShell aracı, hook, stdio MCP alt süreçlerinde set edilir); `CLAUDE_CONFIG_DIR` varsa `~/.claude` o dizine taşınır.
- **Kök yönlendirme dosyası:** `AGENTS.md` doğrudan okunur (v2.1.277+) **yalnız** çalışma dizininde veya üstünde `CLAUDE.md`/`CLAUDE.local.md` yoksa. Varsa yalnız `CLAUDE.md` okunur ve `AGENTS.md` **sessizce devre dışı kalır**. Bu durumda `CLAUDE.md` en fazla şu işaretçiyi taşır: `@AGENTS.md` (import).
- **Yetenek keşfi:** `.claude/skills/` ve `~/.claude/skills/`. `.agents/skills` **okunmaz**; Keel yetenekleri `skills/` altında olduğundan köprü gerekir; kurulum ve `upgrade` `.claude/skills` köprüsünü kendisi kurar (ADR 0018), elle: `node scripts/link-skills.mjs --targets claude`. Doğrulama: oturumda yetenek listesinde Keel skill'leri görünüyor mu (sembolik bağın izlenmesi bu repoda ölçülmedi).
- **Otomatik Hook / Steering:** `SessionStart` hook'u var (`startup`/`resume`/`clear`/`compact`/`fork`). Keel `.claude/settings.json`'a `node scripts/keel.mjs open --hook` girdisini kurar (ADR 0018): açılış raporu ve Keel hizası oturum başında bağlama girer; diğer ayarlara dokunulmaz. Resmî uyarı: statik bağlam için hook değil `CLAUDE.md` kullan; `AGENTS.md` zaten okunuyorsa hook ile tekrar basma (çift kopya).
- **Sohbet kaydı:** `otomatik` — `Stop` ve `PreCompact` arka planda (`async`), `SessionEnd` en çok 10 sn: `keel.mjs chat hook`. Ham kaydın yolu hook girdisindeki `transcript_path`tir. Kaynak: code.claude.com/docs/en/hooks (2026-12-23).

## 2. Bu Runtime'a Özel İhtiyaçlar ve Kısıtlar

- `.agents/` altındaki dosyalar talimat olarak **otomatik yüklenmez**; `AGENTS.md` okuma sırası onlara yol verir, ajan açıkça okur.
- Bulut/Linux/macOS oturumunda PowerShell gerekmez: komutlar Node'dadır (`node scripts/keel.mjs verify --strict`). `verify` çalışmadıysa "doğrulandı" yazma.
- Sürüm farkı: v2.1.277 öncesinde veya `AGENTS.md` eklentisi kapalıysa yalnız `CLAUDE.md` okunur; `@AGENTS.md` importu bu durumda da çalışır.

## 3. Subagent / Swarm / Loop Eşlemesi (`.agents/workflows/orchestration.md`)

- **Alt ajan ve paralel yürütme:** Oturumda sunulan alt ajan aracı (Agent) kullanılır; proje düzeyi tanım `.claude/agents/`. `keel.mjs agent new "<ad>" [--role <rol>]` üretir; rol sözleşmesi `.agents/roles/<rol>.md`'den enjekte edilir. Alt ajana hedef, okuyacağı dosyalar, yazabileceği yollar ve doğrulama komutu verilir (orchestration §2.9).
- **Bağımsız inceleme:** İnceleyici ayrı alt ajan; `implementer != reviewer`. Bulguyu dosya + kanıtla bildirmesi istenir.
- **Doğrulama Döngüsü (Loop):** `uygula → test/verify → düzelt`; aynı hata 2 kez birebir tekrarlanırsa dur, kanıtı yaz, tek soru sor.
- **Kısıt / Sınır:** derinlik en fazla 3 (ana ajan → takım lideri/usta → çırak; çırak alt ajan açmaz, ADR 0057). Alt ajan aracı yoksa seri ilerle ve raporda "alt ajan yok, seri" yaz.

## 4. Bilinen Ortam Tuzakları

- Repoya tek bir `CLAUDE.md` eklemek `AGENTS.md` okumayı kapatır; `node scripts/keel.mjs align` eski `CLAUDE.md` bulursa içeriği `AGENTS.md`'ye taşıyıp kökte yalnız `@AGENTS.md` bırak.
- `AGENTS.local.md`, `AGENTS.override.md` ve `.agents/` altı Claude Code tarafından talimat olarak okunmaz.

## 5. Diğer Agent'lara Notlar

- Aynı repoda Codex/Devin/Kiro/Antigravity da çalışıyorsa `.claude/skills` köprüsü yalnız Claude Code içindir; diğerleri `.agents/skills` (Kiro: `.kiro/skills`) okur.
