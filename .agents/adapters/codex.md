# Adaptör: OpenAI Codex

> Kaynak: kit deposu research/2026-11-16-platform-dortlu.md §3 (developers.openai.com/codex/guides/agents-md, hooks, skills). İçerik kopyalanmaz; tek kaynak `AGENTS.md` (ADR 0001).

## 1. Runtime Kimliği ve Otomatik Yükleme

- **Çalışma ortamı:** Codex (CLI/TUI). Ana dizin `CODEX_HOME` (varsayılan `~/.codex`).
- **Kök yönlendirme dosyası:** `AGENTS.md` **birincil sözleşmedir**; her run başında zincir kurulur: global (`AGENTS.override.md` varsa o, yoksa `AGENTS.md`) → proje kökü → çalışma dizini; dizin başına en fazla bir dosya, çalışma dizinine yakın olan sonda eklenip öncekini ezer. Ek adaptör dosyası gerekmez.
- **Yetenek keşfi:** `$CWD/.agents/skills`, `$REPO_ROOT/.agents/skills`, `$HOME/.agents/skills`. Kit `skills/` kullandığından `.agents/skills` köprüsü gerekir; kurulum ve `upgrade` kendisi kurar (ADR 0018), elle: `node scripts/link-skills.mjs --targets agents`. `SKILL.md` içinde `name` + `description` zorunlu.
- **Otomatik Hook / Steering:** `SessionStart` hook'u (`startup`/`resume`/`clear`/`compact`); düz `stdout` "extra developer context" olarak eklenir. Proje hook'ları (`<repo>/.codex/hooks.json`) yalnız proje **trusted** ise yüklenir. Kit bu dosyaya `node scripts/kit.mjs open --hook` girdisini kurar (ADR 0018).

## 2. Bu Runtime'a Özel İhtiyaçlar ve Kısıtlar

- Toplam talimat boyutu `project_doc_max_bytes` (varsayılan **32 KiB**) üstünde kesilir; kit kökü `AGENTS.md` 16 KiB altında tutulur.
- İlk yetenek listesi bağlamın en fazla %2'sini (bilinmiyorsa 8.000 karakter) kullanır: çok skill varsa açıklamalar kısalır. Skill `description` alanını kısa ve ayırt edici yaz (R20: 30–500 karakter).
- `pwsh`/`powershell` yoksa `.ps1` betikleri çalışmaz; asgari ölçüm `node scripts/handoff-check.mjs`.

## 3. Subagent / Swarm / Loop Eşlemesi (`.agents/workflows/orchestration.md`)

- **Alt ajan ve paralel yürütme:** Codex'in alt ajan mekanizması bu repodaki araştırmada **kayıtlı değil**; doğrulanmadan varsayma. Araç yoksa orchestration §0 adım 4: seri ilerle, raporda "alt ajan yok, seri" yaz.
- **Bağımsız inceleme:** Ayrı bir oturum/ajan ile; `implementer != reviewer`. Aktarım `session.ps1 -Action End` devir kaydıyla.
- **Doğrulama Döngüsü (Loop):** `uygula → test/verify → düzelt`; 2 tekrar kilidi.
- **Kısıt / Sınır:** derinlik en fazla 2.

## 4. Bilinen Ortam Tuzakları

- `AGENTS.override.md` global veya dizin düzeyinde varsa aynı seviyedeki `AGENTS.md`'nin önüne geçer; beklenmedik talimat farkı bu dosyadan gelebilir.
- Kesilen talimat sessizdir: boyutu `wc -c AGENTS.md` ile kontrol et.

## 5. Diğer Agent'lara Notlar

- `.agents/skills` köprüsü Codex, Devin, Antigravity ve Zed/Cursor için ortaktır.
