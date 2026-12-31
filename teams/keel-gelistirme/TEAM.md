---
name: keel-gelistirme
description: "Keel'in kendisini geliştiren ekip: keşif → plan → spec → alt dilim → tasarım/üretim → denetim → kapanış. Paralel dallar, altı alanlı devir sözleşmesi ve komuta bağlı kapılarla çalışır; “Keel için şu özellik lazım”, “şablon/skill ekle”, “verify kırmızı” dendiğinde çağrılır."
version: 0.1.0
updated: 2026-11-16
---

# Keel Geliştirme — Keel'in kendi organizasyonu

> Şablon: `templates/team.md` · Üretim: `node scripts/keel.mjs new-team` · Üyeler: `node scripts/keel.mjs new-skill --team <bu-team>`

## 1. Misyon
<!-- @id:MISSION @required:true -->
Keel'in kendisini uçtan uca geliştirmek: yeni şablon/skill/ekip üretmek, denetimi yeşile almak, sürümü ve dizini güncellemek.
Her iş **önce Keel kökünde** yapılır, sonra `sync-keel` ile kopyalara taşınır; kopyada düzeltme yapılmaz.
Bütçe sınıfı işin başında yazılır: S = ≤3 tur / ≤2 dosya, M = ≤6 tur / ≤5 dosya, L = gerekçeli. Sınıf sessizce büyümez; yükseltme tek satır gerekçeyle `CONTEXT.md`ye yazılır.
<!-- @end -->

## 2. Ne zaman çağrılır
<!-- @id:WHEN @required:true -->
- "Keel için şu özellik/şablon/skill lazım" dendiğinde
- `verify` kırmızı olduğunda veya CI kırıldığında
- Sürüm çıkışı / kapanış gerektiğinde
- Araştırma sonrası kararın yapıya bağlanması istendiğinde
- Tek skill yetmediğinde: iş birden çok artefakt (şablon + skill + ekip + ADR) üretiyorsa
<!-- @end -->

## 3. Üyeler

| Üye | Skill yolu | Çıktısı |
|---|---|---|
<!-- @id:MEMBERS @required:true -->
| Konduktör (`keel-yonetimi`) | `skills/keel-yonetimi/SKILL.md`, `skills/session-bootstrap/SKILL.md` | yürütme sırası, künye hizası, INDEX |
| Kâşif (`repo-research`) | `skills/repo-research/SKILL.md`, `skills/local-skill-scout/SKILL.md` | `research/<tarih>-<konu>.md` (LOCAL dolu) |
| Planlayıcı (`coding-work-plan`) | `skills/coding-work-plan/SKILL.md` | dilim tablosu + `docs/stories/STORY-00N.md` |
| Sözleşmeci (`plan-to-spec`) | `skills/plan-to-spec/SKILL.md` | `specs/NNN-<slug>/spec.md` |
| Kırılımcı (`spec-to-slices`) | `skills/spec-to-slices/SKILL.md` | `specs/NNN-<slug>/tasks.md` |
| Tasarımcı (`template-designer`) | `skills/template-designer/SKILL.md` | `templates/<id>.md` + `.agents/schemas/<id>.json` |
| Denetçi (`audit-triage`) | `skills/audit-triage/SKILL.md` | triyaj tablosu + yeşil `verify --strict` |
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
3. Kabul komutu + beklenen (ör. `node scripts/keel.mjs verify` → 0 FAIL); alıcı komutu **kendi çalıştırır**
4. Dokunulmayacak yollar
5. Bütçe sınıfı (S/M/L)
6. Dönüş biçimi: tek satır özet + dosya yolu (sohbet dökümü değil)
<!-- @end -->

## 5. Kalite kapıları
<!-- @id:GATES @required:true -->
1. Kök denetim: `node scripts/keel.mjs verify --strict` → 0 FAIL / 0 WARN
2. Kopya hizası: `node scripts/keel.mjs sync --dry-run` → exit 0 (fark varsa 2)
3. Dizin: `node scripts/keel.mjs index --check` → exit 0
4. Devir kabulü: alıcı `node scripts/keel.mjs verify` çalıştırır → exit 0
5. Kapsam: `git status --porcelain` → yalnız devredilen yollar
6. Şablon paritesi: `node scripts/keel.mjs verify` → R14 FAIL yok (yeni şablon eklendiyse)
<!-- @end -->

## 6. Eskalasyon
<!-- @id:ESCALATION @required:false -->
- Kullanıcının yazılı kararını geçersiz kılmak (onayladığı yönü değiştirmek)
- Güvenlik, lisans veya sır sınıfı bulguyu ezmek (R7)
- İki üyenin aynı dosyada çelişen kararı
- Kendi doğrulayamadığın içerik (ürün sahibi, dış servis, lisans, erişim)
- Geri alınamaz işlem (silme, force-push, dış servise yazma)
<!-- @end -->
