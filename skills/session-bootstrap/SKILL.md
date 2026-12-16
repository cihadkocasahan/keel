---
name: session-bootstrap
description: "Her oturum başında hangi AI platformunda (Claude Code, Codex, Copilot, Gemini, Kiro, Cursor, Windsurf, Zed, Trae, Qoder, Antigravity, CodeBuddy, Devin, AutoClaw) çalıştığını klasör/env imzalarıyla tespit eder, evrensel kit yapısının yerinde olup olmadığını denetler, eksikse kurar ve oturumu hizalı başlatır; “nerede çalışıyorum”, “yapı hazır mı”, oturum açılışı dendiğinde kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-11-16
  based_on: session-openup, kit-yonetimi
---

# Session Bootstrap — platform tespiti ve yapı hizası

> Şablon: `templates/skill.md` · Üretim: `node scripts/kit.mjs new-skill` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Her oturumun ilk eyleminde, `session-openup`'tan önce
- Kit başka bir makineye veya başka bir ajana taşındığında
- Yeni bir editör/ajan kurulduğunda ("bu platform beni görüyor mu")
- `AGENTS.md`/`CONTEXT.md` eksik ya da bayat göründüğünde
- Kopya (proje/kit) ile ana kit sürümü ayrıştığında
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Çalışma dizini ve `agent.config.json` (kind: kit/project)
- Ortam değişkenleri: `ZWORK_SKILL_*` (AutoClaw), `CLAUDECODE`, `CLAUDE_CONFIG_DIR`, `CODEX_HOME`, `COPILOT_HOME`, `GEMINI_*`, `AMP_*`
- Kullanıcı profili ve proje kökündeki platform izleri (`.codex/config.toml`, `.gemini/settings.json`, `.kiro/steering`, `.cursor/rules`, `.windsurf/rules`, `.trae/rules`, `.qoder/rules`, `.codebuddy/rules`, `.devin/rules`, `.antigravity`, `.agents/skills`)
- Yapı ölçütü: `AGENTS.md`, `CONTEXT.md`, `CHANGELOG.md`, `.agents/VERSION`, `.agents/rules/audit.rules`, `templates/`, `node scripts/kit.mjs verify`, `skills/`, `teams/`
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. İmza topla: (a) env değişkenleri, (b) `$env:USERPROFILE` altındaki platform klasörleri, (c) çalışma dizinindeki talimat dosyaları. En az iki bağımsız imza eşleşmeden platform adı yazma.
2. Platformu yaz: tek platform ya da "çoklu" (ör. AutoClaw + Codex). Her satırda kanıt: env adı veya klasör yolu.
3. Talimat dosyası desteğini kontrol et: platform `AGENTS.md` okuyor mu? Claude Code yalnız `CLAUDE.md` yoksa; Gemini varsayılan olarak `GEMINI.md` (ayarla `AGENTS.md`); Trae yalnız elle import. Okumuyorsa **kopya dosya üretme**, ayar önerisi yaz (ADR 0001: shim yok); adaptör tasarımı için `skills/platform-adapter/SKILL.md`.
4. Yapıyı denetle: `AGENTS.md`, `CONTEXT.md`, `CHANGELOG.md`, `.agents/VERSION`, `.agents/rules/audit.rules`, `templates/`, `node scripts/kit.mjs verify`, `skills/`, `teams/`, `agent.config.json`. Eksikleri listele; var olanı okumadan ezme.
5. Eksikse kur: klasör boşsa `node scripts/kit.mjs init`; kitle kurulmuş projeyse `node .agents/bin/kit.mjs upgrade --dry-run` (ayrıntı: `skills/project-bootstrap/SKILL.md` Mod D); yalnız tek dosya eksikse şablonundan üret (`node scripts/kit.mjs fill`).
6. Hizala: `kit.mjs open` "Kit hizası" satırı bekleyen değişiklik ya da "Kit güncellemesi" gösteriyorsa ya da künyedeki `kitVersion` kitin `.agents/VERSION` değerinden geriyse `kit.mjs upgrade` ile yükselt (önce `--dry-run`, kilitsizse adopt yapar; `[manual]` satırlarını çöz). "Kit hizası: kit klasörü bilinmiyor" ise kullanıcıya kit klasörünü sor ve `AGENT_KIT_DIR=<kit>` ile tekrarla. `node scripts/kit.mjs verify` 0 FAIL olmalı.
7. Skill keşfi: platformların ortak skill kökü `.agents/skills`; kit `skills/` kullanıyor. `Test-Path .agents/skills` sonucunu raporla; istenirse tek kaynak korunarak junction öner (`New-Item -ItemType Junction -Path .agents\skills -Target ..\skills`), kopyalama yapma.
8. Raporu yaz (dört satır): `Platform:` kanıt · `Yapı:` tam/eksik · `Kurulan:` dosya yok · `Sonraki:` `session-openup`.
9. Oturum açılışına devret: `skills/session-openup/SKILL.md` (dört satırlık açılış raporu + başlangıç verify).
10. Bir sonraki oturumda 1–7'yi tekrar çalıştır; adım idempotenttir, var olan dosyayı değiştirmez.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Platform raporu: platform adı + iki kanıt (env/klasör) + talimat dosyası desteği
- Yapı tablosu: her ölçüt için var/yok
- Kurulan/değişen dosya listesi (yoksa "değişiklik yok")
- Hiza durumu: künye sürümü, `verify` sonucu, `.agents/skills` durumu
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Platform en az iki bağımsız imzayla doğrulandı
- [ ] `AGENTS.md` tüketimi platforma göre yazıldı (okumuyorsa ayar önerisi)
- [ ] Yapı ölçütlerinin tamamı denetlendi
- [ ] Eksik varsa hattan kuruldu; var olan dosya ezilmedi
- [ ] Künye sürümü = `.agents/VERSION`
- [ ] `node scripts/kit.mjs verify` → 0 FAIL
- [ ] Dört satırlık rapor yazıldı ve `session-openup`a devredildi
- [ ] `.agents/skills` durumu raporlandı (kopya değil, junction önerisi)
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Tek imzayla platform adı uydurmak (env yoksa klasör, klasör yoksa dosya)
- Platforma özel kopya talimat dosyası üretmek (`GEMINI.md`, `.cursor/rules` vb.) — ADR 0001 ihlali
- Var olan `AGENTS.md`/`CONTEXT.md` üzerine yazmak
- `skills/` içeriğini `.agents/skills`e kopyalamak (tek kaynak bozulur)
- Sürüm farkını görüp `kit.mjs upgrade` çalıştırmamak
- Yapı denetimini atlayıp doğrudan açılış raporuna geçmek
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
1. Claude Code — https://code.claude.com/docs/en/hooks · https://code.claude.com/docs/en/memory — `SessionStart` hook; `CLAUDE.md`; `AGENTS.md` yalnız `CLAUDE.md` yoksa
2. OpenAI Codex — https://developers.openai.com/codex/guides/agents-md · https://developers.openai.com/codex/hooks — `AGENTS.md` zinciri, 32 KiB, `SessionStart`
3. GitHub Copilot — https://docs.github.com/en/copilot/reference/hooks-reference · https://docs.github.com/en/copilot/reference/custom-instructions-support — `sessionStart`, en yakın `AGENTS.md`
4. Gemini CLI — https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/gemini-md.md · https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/skills.md — `GEMINI.md`, `context.fileName`, `.agents/skills` alias
5. Kiro — https://kiro.dev/docs/steering/ · https://kiro.dev/docs/skills/ — `.kiro/steering`, `AGENTS.md` desteği
6. Cursor — https://cursor.com/docs/rules · https://cursor.com/docs/skills — `.cursor/rules/*.mdc`, dört skill kökü
7. Windsurf — https://docs.windsurf.com/windsurf/cascade/memories · Zed — https://zed.dev/docs/ai/instructions
8. Antigravity — https://antigravity.google/docs/rules · https://antigravity.google/docs/skills — `.agents/rules`, `.agents/skills`
9. Devin — https://docs.devin.ai/onboard-devin/agents-md · CodeBuddy — https://www.workbuddy.ai/docs/ide/User-guide/Rules
10. Yerel tarama (2026-11-16) — 12 mağaza, 1.202 `SKILL.md`; `research/2026-11-16-local-skill-envanteri.md`
<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
- `skills/session-openup/SKILL.md`
- `AGENTS.md` §1 (okuma sırası)
- `research/2026-11-16-platform-dortlu.md` · `research/2026-11-16-platform-editorler.md`
<!-- @end -->
