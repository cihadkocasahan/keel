---
name: platform-adapter
description: "Her platformun okuduğu talimat/hook/steering yüzeyini tespit eder ve yalnız işaretçi adaptör tasarlar (kopya değil): Claude Code SessionStart hook, Kiro steering, Cursor rules, Gemini context.fileName, Copilot instructions. Proje mi kullanıcı mı sorusunu ayırır; “hook kur”, “steering ekle”, “bu editör beni görsün” dendiğinde kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-11-16
  based_on: session-bootstrap, kit-yonetimi
---

# Platform Adaptörü — hook, steering ve talimat tasarımı

> Şablon: `templates/skill.md` · Üretim: `node scripts/kit.mjs new-skill` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Yeni bir editör/ajan kurulduğunda ve kiti görmediği düşünüldüğünde
- Oturum açılışında talimat okunmuyorsa (platform AGENTS.md tüketmiyor)
- Hook ile oturum başında otomatik kontrol isteniyorsa
- Kullanıcı bazlı (global) kural gerektiğinde
- Proje bazlı steering/rules dosyası tasarlanacağında
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `session-bootstrap` platform çıktısı (platform adı + kanıt)
- Platform talimat yüzeyi: `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, `.kiro/steering`, `.cursor/rules`, `.github/copilot-instructions.md`
- Kapsam bilgisi: kural projeye mi (repo içi, ekipçe paylaşılır) kullanıcıya mı (profil) ait
- `docs/adr/0001-kit-ve-projects-birlikte.md` (shim yok kuralı)
- Hook hedefi: `node scripts/kit.mjs verify`, `node scripts/kit.mjs index --check`, `scripts/session-bootstrap` çıktısı
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Platformu `session-bootstrap` çıktısından al; en az iki imza yoksa adaptör tasarlama.
2. Platformun talimat yüzeyini yaz: hangi dosya/dizin okunuyor, öncelik kuralı ne (AGENTS.md native mi, ek dosya mı).
3. Kapsamı seç ve yaz: **proje** (repo içi, commit edilir) veya **kullanıcı** (`~/.codex`, `~/.claude`, `~/.kiro`). İkisi birden gerekiyorsa iki ayrı adaptör.
4. Adaptör türünü seç: (a) işaretçi talimat dosyası, (b) hook (SessionStart), (c) ayar (`context.fileName` gibi).
5. İşaretçi kuralı: **içerik kopyalanmaz**; en fazla 5 satır ve tek kaynağa işaret (ADR 0001).
6. Hook tasarımı: tetikleyici + komut + kısa stdout; hook hatası oturumu **bloklamaz** (exit 0), yalnız uyarı basar.
7. Kullanıcı bazlıysa profil yoluna, proje bazlıysa repoya yaz; ikisini karıştırma, sır yazma (R7).
8. Doğrula: dosya platformun beklediği yolda mı, `node scripts/kit.mjs verify` 0 FAIL, `node scripts/kit.mjs index --check` 0.
9. Kaydet: `CHANGELOG.md` satırı; kapsam kararı karar niteliğindeyse ADR.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Adaptör dosyası: işaretçi talimat, hook yapılandırması veya platform ayarı
- Kapsam kararı (proje / kullanıcı) ve gerekçesi
- Doğrulama çıktısı (`verify`, `index -Check`)
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Platform en az iki imzayla doğrulandı
- [ ] Kapsam (proje/kullanıcı) yazılı
- [ ] İşaretçi ≤5 satır ve tek kaynağa işaret ediyor (kopya yok)
- [ ] Hook stdout kısa; hata oturumu bloklamıyor
- [ ] Sır yok (R7)
- [ ] `node scripts/kit.mjs verify` → 0 FAIL, `node scripts/kit.mjs index --check` → 0
- [ ] `CHANGELOG.md` satırı var
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- `AGENTS.md` içeriğini platform dosyasına kopyalamak (iki kaynak doğar)
- Her platforma ayrı tam talimat yazmak
- Hook içinde tüm ağacı taramak (`verify` her oturumda ağır çalışır)
- Hook hatasında oturumu bloklamak
- Kullanıcı ve proje ayarını aynı dosyada karıştırmak
- Sır/ token yazmak
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
1. Claude Code hooks — https://code.claude.com/docs/en/hooks — `SessionStart` ve çıktı sözleşmesi
2. Claude Code memory — https://code.claude.com/docs/en/memory — `CLAUDE.md` / `AGENTS.md` önceliği
3. Kiro steering — https://kiro.dev/docs/steering/ — `.kiro/steering`, inclusion modes
4. Cursor rules — https://cursor.com/docs/rules — `.cursor/rules/*.mdc`
5. Gemini CLI — https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/gemini-md.md — `context.fileName`
6. GitHub Copilot — https://docs.github.com/en/copilot/how-tos/configure-custom-instructions/add-repository-instructions
7. OpenAI Codex — https://developers.openai.com/codex/guides/agents-md — AGENTS.md zinciri
8. Yerel: `research/2026-11-16-platform-dortlu.md`, `research/2026-11-16-platform-editorler.md`
<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
- `skills/session-bootstrap/SKILL.md`
- `docs/adr/0001-kit-ve-projects-birlikte.md`
- `research/2026-11-16-platform-*.md`
<!-- @end -->
