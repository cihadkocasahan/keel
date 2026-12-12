---
name: kit-gelistirme
description: "Kitin kendisini geliştiren ekip: keşif → plan → spec → alt dilim → tasarım/üretim → denetim → kapanış. Paralel dallar, altı alanlı devir sözleşmesi ve komuta bağlı kapılarla çalışır; “kit için şu özellik lazım”, “şablon/skill ekle”, “verify kırmızı” dendiğinde çağrılır."
version: 0.1.0
updated: 2026-11-16
---

# Kit Geliştirme — kitin kendi organizasyonu

> Şablon: `templates/team.md` · Üretim: `scripts/new-team.ps1` · Üyeler: `scripts/new-skill.ps1 -Team <bu-team>`

## 1. Misyon
<!-- @id:MISSION @required:true -->
Kitin kendisini uçtan uca geliştirmek: yeni şablon/skill/ekip üretmek, denetimi yeşile almak, sürümü ve dizini güncellemek.
Her iş **önce kit kökünde** yapılır, sonra `sync-kit` ile kopyalara taşınır; kopyada düzeltme yapılmaz.
Bütçe sınıfı işin başında yazılır: S = ≤3 tur / ≤2 dosya, M = ≤6 tur / ≤5 dosya, L = gerekçeli. Sınıf sessizce büyümez; yükseltme tek satır gerekçeyle `CONTEXT.md`ye yazılır.
<!-- @end -->

## 2. Ne zaman çağrılır
<!-- @id:WHEN @required:true -->
- "Kit için şu özellik/şablon/skill lazım" dendiğinde
- `verify` kırmızı olduğunda veya CI kırıldığında
- Sürüm çıkışı / kapanış gerektiğinde
- Araştırma sonrası kararın yapıya bağlanması istendiğinde
- Tek skill yetmediğinde: iş birden çok artefakt (şablon + skill + ekip + ADR) üretiyorsa
<!-- @end -->

## 3. Üyeler

| Üye | Skill yolu | Çıktısı |
|---|---|---|
<!-- @id:MEMBERS @required:true -->
| Konduktör (`kit-yonetimi`) | `skills/kit-yonetimi/SKILL.md`, `skills/session-bootstrap/SKILL.md` | yürütme sırası, künye hizası, INDEX |
| Kâşif (`repo-research`) | `skills/repo-research/SKILL.md`, `skills/local-skill-scout/SKILL.md` | `research/<tarih>-<konu>.md` (LOCAL dolu) |
| Planlayıcı (`coding-work-plan`) | `skills/coding-work-plan/SKILL.md` | dilim tablosu + `docs/stories/STORY-00N.md` |
| Sözleşmeci (`plan-to-spec`) | `skills/plan-to-spec/SKILL.md` | `specs/NNN-<slug>/spec.md` |
| Kırılımcı (`spec-to-slices`) | `skills/spec-to-slices/SKILL.md` | `specs/NNN-<slug>/tasks.md` |
| Tasarımcı (`template-designer`) | `skills/template-designer/SKILL.md` | `templates/<id>.md` + `.agents/schemas/<id>.json` |
| Denetçi (`audit-triage`) | `skills/audit-triage/SKILL.md` | triyaj tablosu + yeşil `verify -Strict` |
| Kalite Kontrol (`quality-review`) | `skills/quality-review/SKILL.md` | lens'li bulgu raporu + geçti/koşullu/red |
| Kâtip (`session-close`) | `skills/session-close/SKILL.md` | `CONTEXT.md` + `CHANGELOG.md` + `docs/handoff.md` + `INDEX.md` |
<!-- @end -->

## 4. Devir teslim (handoff)
<!-- @id:HANDOFF @required:true -->
**Omurga (seri):** Kâşif → Planlayıcı → Sözleşmeci → Kırılımcı → Tasarımcı/üretici → Denetçi → Kâtip. Her halka, kendi çıktısı üretilmeden devredilmez.

**Paralel dallar (K2 — paralel oku, seri yaz):**
- Dal A: Kâşif içinde `repo-research` ∥ `local-skill-scout` (salt-okunur, ayrı raporlar).
- Dal B: Tasarımcı (`templates/` + `.agents/schemas/`) ∥ Sözleşmeci/Kırılımcı (`specs/`) — yollar ayrık.
- Dal C: Denetçi kökte ∥ kopyalarda; yazma yetkisi yalnız kökte.

**Çakışma kuralı:** iki dalın "dokunulan yollar" listesi kesişirse dallar seri çalışır. `CONTEXT.md`, `INDEX.md`, `CHANGELOG.md`, `agent.config.json`, `.agents/VERSION` **tek yazarlıdır**; yalnız birleştirme anında Konduktör yazar.

**Devir sözleşmesi — altı alan, eksikse devir kabul edilmez:**
1. Girdi dosyaları (yol listesi)
2. Çıktı yolu + şablon id
3. Kabul komutu + beklenen (ör. `verify.ps1` → 0 FAIL); alıcı komutu **kendi çalıştırır**
4. Dokunulmayacak yollar
5. Bütçe sınıfı (S/M/L)
6. Dönüş biçimi: tek satır özet + dosya yolu (sohbet dökümü değil)
<!-- @end -->

## 5. Kalite kapıları
<!-- @id:GATES @required:true -->
1. Kök denetim: `scripts/verify.ps1 -Strict` → 0 FAIL / 0 WARN
2. Kopya hizası: `scripts/sync-kit.ps1 -DryRun` → exit 0 (fark varsa 2)
3. Dizin: `scripts/index.ps1 -Check` → exit 0
4. Devir kabulü: alıcı `scripts/verify.ps1` çalıştırır → exit 0
5. Kapsam: `git status --porcelain` → yalnız devredilen yollar
6. Şablon paritesi: `scripts/verify.ps1` → R14 FAIL yok (yeni şablon eklendiyse)
<!-- @end -->

## 6. Eskalasyon
<!-- @id:ESCALATION @required:false -->
- Kullanıcının yazılı kararını geçersiz kılmak (onayladığı yönü değiştirmek)
- Güvenlik, lisans veya sır sınıfı bulguyu ezmek (R7)
- İki üyenin aynı dosyada çelişen kararı
- Kendi doğrulayamadığın içerik (ürün sahibi, dış servis, lisans, erişim)
- Geri alınamaz işlem (silme, force-push, dış servise yazma)
<!-- @end -->
