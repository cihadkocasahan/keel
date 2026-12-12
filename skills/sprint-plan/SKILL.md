---
name: sprint-plan
description: "Alt dilimleri sprintlere böler: her sprintin hedefi, kapsamı, kapasitesi (S/M/L), kapıları ve demo anı `docs/sprint.md` olarak yazılır; iş dilimlere ayrıldıktan sonra, uygulamaya geçmeden önce kullanılır."
version: 0.1.0
updated: 2026-11-16
based_on: coding-work-plan, spec-to-slices
---

# Sprint Planlama — dilimleri sprintlere bölme

> Şablon: `templates/skill.md` · Üretim: `scripts/new-skill.ps1` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- `tasks.md` hazır ve iş birden çok oturuma yayılacaksa
- "Sprintlere bölelim" dendiğinde
- Kapasite sınırı var (tek ajan, kısa süre)
- Demo tarihi verildiğinde
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `specs/NNN-<slug>/tasks.md` (alt dilimler, S/M/L)
- `CONTEXT.md` (açık sorular) ve `TEAM.md` (bütçe sınıfları)
- Kapasite: kaç dilim, kaç paralel dal, süre
- `templates/sprint.md` + `.agents/schemas/sprint.json`
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Sprint hedefini tek cümleye indir: "sonunda şu komut çalışır".
2. Alt dilimleri sırayla sprintlere dağıt; her sprint 1–3 alt dilim (S/M) taşısın, L taşımasın.
3. Her sprintin kapasitesini yaz: dilim sayısı + bütçe sınıfı + paralel dal sayısı.
4. Sprint kapılarını yaz: komut + beklenen (ör. `cargo test` → yeşil, `verify -Strict` → 0).
5. Demo anını yaz: sprint sonunda çalışır gösterilecek **tek komut** ve beklenen çıktı.
6. Bağımlılık kontrolü: sprint N'in kapısı geçmeden N+1 başlamaz.
7. Şablondan üret: `scripts/ask.ps1 -Schema sprint` → `scripts/fill.ps1 -Schema sprint -Out docs/sprint.md`.
8. Doğrula: `verify.ps1` 0 FAIL, `index.ps1 -Check` 0; sprint kapsamı `tasks.md` ile birebir eşleşiyor mu.
9. Devret: `CONTEXT.md` → "Sıradaki adım" = sprint 1'in ilk alt dilimi.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- `docs/sprint.md` — hedef, kapsam, kapasite, kapılar, demo, risk
- Sprint→alt dilim eşlemesi (kayıp veya çift dilim yok)
- `CONTEXT.md` güncel sıradaki adım
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Her sprintin hedefi tek cümle ve ölçülebilir
- [ ] Hiçbir alt dilim iki sprintte değil, hiçbiri boşta değil
- [ ] Sprint başına 1–3 alt dilim; L dilim yok
- [ ] Her sprintin kapıları komut + beklenen
- [ ] Her sprintin demo komutu var
- [ ] `verify -Strict` → 0, `index -Check` → 0
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Sprinti "iki hafta" gibi takvimle tanımlamak (kapasite = dilim + bütçe)
- L dilimi sprint içine sıkıştırmak
- Demosuz sprint kapatmak
- Aynı alt dilimi iki sprinte yazmak
- Kapıları metinle geçmek (komut yoksa kapı değildir)
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
1. `templates/tasks.md` — alt dilim ve S/M/L
2. `docs/adr/0010-ekip-tasarimi.md` — bütçe sınıfı ve kapı disiplini (K4/K6)
3. Shape Up — https://basecamp.com/shapeup — iştah (appetite) ve kapsam budama
4. github/spec-kit — https://github.com/github/spec-kit — aşamalı teslim ve `Converged` kapısı
<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
- `templates/sprint.md`
- `skills/coding-work-plan/SKILL.md`
- `skills/spec-to-slices/SKILL.md`
<!-- @end -->
