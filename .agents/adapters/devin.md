# Adaptör: Devin

> Kaynak: Keel deposu research/2026-11-16-platform-editorler.md (docs.devin.ai: agents-md, skills, devin-local customizations). İçerik kopyalanmaz (ADR 0001).

## 1. Runtime Kimliği ve Otomatik Yükleme

- **Çalışma ortamı:** Devin (Cognition) ve Devin Local. Kullanıcı dizinleri `~/.config/devin/`, `~/.devin/`.
- **Kök yönlendirme dosyası:** `AGENTS.md` / `AGENT.md` / `AGENTS.local.md` (her dizinde); Devin kodlamaya başlamadan önce arar. Yalnız **ilk 16 KiB** otomatik enjekte edilir. Ek kurallar: `.devin/rules/*.md`, `.devin/global_rules.md`.
- **Yetenek keşfi:** `.agents/skills/` (önerilen); ayrıca `.devin/skills/`, `.github/skills/`, `.claude/skills/`, `.cognition/skills/`, `.windsurf/skills/`. Keel için: `node scripts/link-skills.mjs --targets agents`.
- **Otomatik Hook / Steering:** Lifecycle hook'ları `.devin/hooks.v1.json`'da (SessionStart, UserPromptSubmit, PostToolUse, Stop, PreCompact, PostCompaction, SessionTitle, SessionEnd); `SessionEnd` bulutta ateşlenmez. Kullanıcı düzeyi: `%APPDATA%/devin/config.json` → `hooks`.
- **Sohbet kaydı:** `otomatik` — `Stop` ve `SessionEnd` hook'ları `keel.mjs sohbet hook` çağırır; Devin `transcript_path` vermez, hook `%APPDATA%/devin/cli/summaries/history_<id>.md` dökümünü proje yolundan bulur (sohbet.mjs → findDevinTranscript). Stop'ta döküm yazılmaz, yalnız `session_id → dosya` eşleşmesi `.agentwork/chats/devin-oturum.json`'a tazelenir (aktif Keel oturumuyla birlikte); SessionEnd'de döküm + özet iskeleti yazılır. Kanonik anahtar Keel oturumudur; istemci kimliği yalnız ipucudur — eşzamanlı oturumda `chat save` aktif Keel oturumuna ait dosyayı seçer.

## 2. Bu Runtime'a Özel İhtiyaçlar ve Kısıtlar

- 16 KiB sınırı: Keel kökü `AGENTS.md` bu sınırın altında tutulur (ayrıntı: Keel deposu, keel-yonetimi skill §9). Proje `AGENTS.md` için `wc -c AGENTS.md` ile kontrol et.
- Yerel geliştirici bilgisi `.devin/developer.local.json` içinde olabilir; kişisel veriyi Git dosyasına, devir kaydına veya belleğe yazma (orchestration §8).
- Aynı skill'lere hem `.agents/skills` hem `.claude/skills` köprüsü varsa Devin ikisini de görebilir; aynı klasör adı iki yerdeyse `skills/` altındaki yol esastır (orchestration §5.5).

## 3. Subagent / Swarm / Loop Eşlemesi (`.agents/workflows/orchestration.md`)

- **Alt ajan ve paralel yürütme:** Proje düzeyi tanım `.devin/agents/<ad>.md` (Markdown + YAML frontmatter: `name`, `description`, `allowed-tools`, `max-nesting`; deneysel biçim). `keel.mjs agent new "<ad>" --runtime devin [--role <rol>]` üretir; rol sözleşmesi `.agents/roles/<rol>.md`'den enjekte edilir. Araç yoksa seri ilerle ve raporda "alt ajan yok, seri" yaz.
- **Bağımsız inceleme:** Ayrı oturum/ajan; `implementer != reviewer`.
- **Doğrulama Döngüsü (Loop):** `uygula → test/verify → düzelt`; 2 tekrar kilidi.
- **Kısıt / Sınır:** derinlik en fazla 2.

## 4. Bilinen Ortam Tuzakları

- 16 KiB sonrası sessizce enjekte edilmez: uzun `AGENTS.md`'de sondaki kurallar (ör. §8 tuzaklar) kaybolur.
- Komutlar Node'dadır (`node scripts/keel.mjs …`); PowerShell gerekmez. Node yoksa ölçemediğini risk olarak yaz.

## 5. Diğer Agent'lara Notlar

- `.devin/developer.local.json` Git dışında tutulur; başka oturuma devrederken içeriğini aktarma.
