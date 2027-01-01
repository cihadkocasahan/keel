# Adaptör: Antigravity

> Kaynak: Keel deposu research/2026-11-16-platform-editorler.md (antigravity.google/docs/rules, /docs/skills). İçerik kopyalanmaz (ADR 0001).

## 1. Runtime Kimliği ve Otomatik Yükleme

- **Çalışma ortamı:** Antigravity (Google). Kullanıcı dizini `~/.gemini/`.
- **Kök yönlendirme dosyası:** `AGENTS.md` veya `GEMINI.md` (her dizinde, dizin kapsamlı); frontmatter kullanmaz, sürekli aktiftir (`always_on`). Ek kurallar: `.agents/rules/*.md` (frontmatter `trigger`).
- **Yetenek keşfi:** `.agents/skills/` ve `~/.gemini/config/skills/`. Keel için: `node scripts/link-skills.mjs --targets agents`.
- **Otomatik Hook / Steering:** Rules + Skills; ayrı hook dosyası bu araştırmada kayıtlı değil.
- **Sohbet kaydı:** `hatırlatmalı` — hook dosyası bu araştırmada kayıtlı değil; kararları özete ajan yazar, `close` boş özeti geçirmez.

## 2. Bu Runtime'a Özel İhtiyaçlar ve Kısıtlar

- Antigravity kuralları `.agents/rules/*.md` olarak okur (araştırmada yalnız bu desen kayıtlı). Keel'in `.agents/rules/terminology.md` dosyası bu desene uyar; `audit.rules` ve `skills.rules` uzantıları desene uymaz ama bu repoda ölçülmedi. Bu dizine yeni `.md` eklerken frontmatter `trigger` etkisini hesaba kat.
- Keel `BOOTSTRAP.md` Antigravity'yi destekli runtime olarak sayar; komutlar Node'dadır (`node scripts/keel.mjs …`), PowerShell gerekmez.

## 3. Subagent / Swarm / Loop Eşlemesi (`.agents/workflows/orchestration.md`)

- **Alt ajan ve paralel yürütme:** Workspace düzeyi tanım `.agents/agents/<ad>.md` (frontmatter: `name`, `description`, `tools`, `subagent: true`, `mainAgent: false`). `keel.mjs agent new "<ad>" --runtime antigravity [--role <rol>]` üretir. Araç yoksa seri ilerle ve raporda yaz.
- **Bağımsız inceleme:** Ayrı oturum/ajan; `implementer != reviewer`.
- **Doğrulama Döngüsü (Loop):** `uygula → test/verify → düzelt`; 2 tekrar kilidi.
- **Kısıt / Sınır:** derinlik en fazla 3 (ana ajan → takım lideri/usta → çırak; çırak açmaz, ADR 0057).

## 4. Bilinen Ortam Tuzakları

- Eski `.agent/rules` yolu da kayıtlı; ikisini birden doldurma.
- `AGENTS.md` ve `GEMINI.md` aynı dizinde birlikte durursa birleşme/öncelik kuralı araştırmada kayıtlı değil; aynı kuralı iki yere yazma.

## 5. Diğer Agent'lara Notlar

- Gemini CLI `AGENTS.md`'yi varsayılan okumaz (`GEMINI.md` ister); aynı makinede Antigravity ile Gemini CLI farklı davranır.
