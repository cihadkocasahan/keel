# Adaptör: OpenAI Codex

> Kaynak: Keel deposu research/2026-11-16-platform-dortlu.md §3 (developers.openai.com/codex/guides/agents-md, hooks, skills). İçerik kopyalanmaz; tek kaynak `AGENTS.md` (ADR 0001).

## 1. Runtime Kimliği ve Otomatik Yükleme

- **Çalışma ortamı:** Codex (CLI/TUI). Ana dizin `CODEX_HOME` (varsayılan `~/.codex`).
- **Kök yönlendirme dosyası:** `AGENTS.md` **birincil sözleşmedir**; her run başında zincir kurulur: global (`AGENTS.override.md` varsa o, yoksa `AGENTS.md`) → proje kökü → çalışma dizini; dizin başına en fazla bir dosya, çalışma dizinine yakın olan sonda eklenip öncekini ezer. Ek adaptör dosyası gerekmez.
- **Yetenek keşfi:** `$CWD/.agents/skills`, `$REPO_ROOT/.agents/skills`, `$HOME/.agents/skills`. Keel `skills/` kullandığından `.agents/skills` köprüsü gerekir; kurulum ve `upgrade` kendisi kurar (ADR 0018), elle: `node scripts/link-skills.mjs --targets agents`. `SKILL.md` içinde `name` + `description` zorunlu.
- **Otomatik Hook / Steering:** `SessionStart` hook'u (`startup`/`resume`/`clear`/`compact`); düz `stdout` "extra developer context" olarak eklenir. Proje hook'ları (`<repo>/.codex/hooks.json`) yalnız proje **trusted** ise yüklenir. Keel bu dosyaya `node scripts/keel.mjs open --hook` girdisini kurar (ADR 0018).
- **Sohbet kaydı:** `otomatik` — `Stop`, `PreCompact` (`async`) ve `SessionEnd` (en çok 3 sn) `.codex/hooks.json` ile kurulur; proje trusted olmalı, yeni ya da değişen hook'u kullanıcı bir kez onaylar, onaylanana kadar atlanır. Kayıt biçimi kararlı arayüz sayılmaz: okunamazsa açılış raporu uyarır. Kaynak: learn.chatgpt.com/docs/hooks (2026-12-23).

## 2. Bu Runtime'a Özel İhtiyaçlar ve Kısıtlar

- Toplam talimat boyutu `project_doc_max_bytes` (varsayılan **32 KiB**) üstünde kesilir; Keel kökü `AGENTS.md` 16 KiB altında tutulur.
- İlk yetenek listesi bağlamın en fazla %2'sini (bilinmiyorsa 8.000 karakter) kullanır: çok skill varsa açıklamalar kısalır. Skill `description` alanını kısa ve ayırt edici yaz (R20: 30–500 karakter).
- Komutlar Node'dadır (`node scripts/keel.mjs …`); PowerShell gerekmez.

## 3. Subagent / Swarm / Loop Eşlemesi (`.agents/workflows/orchestration.md`)

- **Alt ajan ve paralel yürütme:** Codex'te proje düzeyi alt ajan dosyası **yok** (alt ajanlar API düzeyinde, `agent.multi_agent`); `AGENTS.md` yalnız kural bağlamıdır. `agent new` bu runtime'da dosya yazmaz, yetenek kaydı düşer. Araç yoksa orchestration §0 adım 4: seri ilerle, raporda "alt ajan yok, seri" yaz.
- **Bağımsız inceleme:** Ayrı bir oturum/ajan ile; `implementer != reviewer`. Aktarım `node scripts/keel.mjs session end` devir kaydıyla.
- **Doğrulama Döngüsü (Loop):** `uygula → test/verify → düzelt`; 2 tekrar kilidi.
- **Kısıt / Sınır:** derinlik en fazla 3 (ana ajan → takım lideri/usta → çırak; çırak açmaz, ADR 0057).

## 4. Bilinen Ortam Tuzakları

- `AGENTS.override.md` global veya dizin düzeyinde varsa aynı seviyedeki `AGENTS.md`'nin önüne geçer; beklenmedik talimat farkı bu dosyadan gelebilir.
- Kesilen talimat sessizdir: boyutu `wc -c AGENTS.md` ile kontrol et.

## 5. Diğer Agent'lara Notlar

- `.agents/skills` köprüsü Codex, Devin, Antigravity ve Zed/Cursor için ortaktır.
