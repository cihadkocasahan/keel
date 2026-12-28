# Evrensel Agent Adaptör Dizini

Bu dizin, farklı AI agent runtime'larının (Antigravity, Claude Code, Codex, Devin, Kiro, Qoder, Cursor vb.) **evrensel çekirdeği bozmadan** (ADR 0001: kopya/shim yok) kendi özel ihtiyaçlarını (hook, subagent, worktree, steering, araç kısıtları) tanımlaması ve oturum açılışında birbirinden haberdar olması için vardır.

## Nasıl Çalışır?

1. **Tek Evrensel Çekirdek:** Tüm agent'lar önce `AGENTS.md` ve `CONTEXT.md` kurallarına uyar.
2. **Oturum Açılışı (`session-openup`):** Her agent oturum başında bu dosyadaki **Kayıtlı Adaptörler** tablosunu ve kendi runtime dosyasını okur (kısayol: `node scripts/keel.mjs context open`).
3. **Kendi Kendini Genişletme (Self-Extension):** Kullandığın runtime için burada henüz adaptör yoksa veya yeni bir özel ihtiyaç keşfettiysen:
   - [`_template.md`](_template.md) şablonundan `.agents/adapters/<runtime>.md` oluştur.
   - Aşağıdaki **Kayıtlı Adaptörler** tablosuna satır ekle.
   - Runtime alt ajan tanımı gerekirse `node <bin>/keel.mjs agent new "<ad>" --runtime <rt> [--role <rol>]` üretir (claude-code → `.claude/agents/<ad>.md`, devin → `.devin/agents/<ad>.md`, kiro → `.kiro/agents/<ad>.md`, antigravity → `.agents/agents/<ad>.md`; `--role` `.agents/roles/<rol>.md` davranış sözleşmesini enjekte eder); mekanizması olmayan runtime'da yetenek kaydı düşer. Eksik ekip/pack/alt-ajan önerilerini `keel.mjs recon` taraması kanıtla iş sırasına ve `.agents/capabilities.json` kaydına düşürür (Q-011/Q-086, ADR 0033).
4. **Kök Dizin Kuralı (ADR 0001):** Bir araç kök dizinde kendi dosyasını zorunlu kılıyorsa (ör. `CLAUDE.md`, `.cursor/rules/`), kuralları kopyalama; yalnızca `AGENTS.md` ve `.agents/adapters/<runtime>.md` dosyalarına işaretçi bırak.

## Kayıtlı Adaptörler

| Runtime / Araç | Adaptör Dosyası | Özel Mekanizma / Not | Son Güncelleme |
|---|---|---|---|
| Claude Code | [`claude-code.md`](claude-code.md) | `AGENTS.md` yalnız `CLAUDE.md` yoksa okunur; skill dizini `.claude/skills` (köprü: `node scripts/link-skills.mjs --targets claude`); `SessionStart` hook | 2026-12-12 |
| Codex | [`codex.md`](codex.md) | `AGENTS.md` birincil zincir, 32 KiB sınır; skill `.agents/skills`; `SessionStart` hook (trusted proje) | 2026-12-12 |
| Kiro | [`kiro.md`](kiro.md) | `AGENTS.md` her zaman eklenir; skill `.kiro/skills`; etkileşimli init kilidi (`--non-interactive` şart) | 2026-12-12 |
| Devin | [`devin.md`](devin.md) | `AGENTS.md` ilk 16 KiB enjekte edilir; skill `.agents/skills`; `.devin/rules` | 2026-12-12 |
| Antigravity | [`antigravity.md`](antigravity.md) | `AGENTS.md`/`GEMINI.md` always_on, `.agents/rules/*.md`; skill `.agents/skills` | 2026-12-12 |
| Yeni Runtime Şablonu | [`_template.md`](_template.md) | Yeni bir AI agent eklenirken kopyalanacak şablon | 2026-12-04 |

> Platform davranışı kaynakları: Keel deposu research/2026-11-16-platform-dortlu.md, Keel deposu research/2026-11-16-platform-editorler.md. Bu repodaki araştırmada kayıtlı olmayan bilgi (ör. alt ajan mekanizması) adaptörlerde "doğrulanmadı" diye işaretlidir; uydurma. Yetenek köprüsü: `node scripts/link-skills.mjs` (PowerShell gerekmez).
