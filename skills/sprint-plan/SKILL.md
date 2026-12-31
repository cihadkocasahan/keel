---
name: sprint-plan
description: "Alt dilimleri sprintlere böler: her sprintin hedefi, kapsamı, kapasitesi (S/M/L), kapıları ve demo anı ayrı bir `docs/sprint-NNN.md` olarak yazılır; iş dilimlere ayrıldıktan sonra, uygulamaya geçmeden önce kullanılır."
metadata:
  version: 0.3.0
  updated: 2026-12-23
  based_on: coding-work-plan, spec-to-slices
---

# Sprint Planlama — dilimleri sprintlere bölme

> Şablon: `templates/skill.md` · Üretim: `scripts/keel.mjs new-skill` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- İş listesi hazır ve iş birden çok oturuma yayılacaksa
- "Sprintlere bölelim" dendiğinde
- Kapasite sınırı var (tek ajan, kısa süre)
- Demo tarihi verildiğinde
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- İş listesi: `specs/NNN-<slug>/tasks.md` varsa alt dilimleri (S/M/L), yoksa `CONTEXT.md` → Sıradaki adım ve `docs/prd.md` hedefleri
- `CONTEXT.md` (açık sorular); ekip varsa `teams/<ekip>/TEAM.md` (bütçe sınıfları)
- Kapasite: kaç dilim, kaç paralel dal, süre
- `templates/sprint.md` + `.agents/schemas/sprint.json`
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Sprint hedefini tek cümleye indir: "sonunda şu komut çalışır".
2. Alt dilimleri sırayla sprintlere dağıt; her sprint 1–3 alt dilim (S/M) taşısın, L taşımasın.
3. Her sprintin kapasitesini yaz: dilim sayısı + bütçe sınıfı + paralel dal sayısı.
4. Sprint kapılarını yaz: komut + beklenen (ör. `npm test` → yeşil, `verify --strict` → 0 FAIL).
5. Demo anını yaz: sprint sonunda çalışır gösterilecek **tek komut** ve beklenen çıktı.
6. Bağımlılık kontrolü: sprint N'in kapısı geçmeden N+1 başlamaz.
7. Her sprint için şablondan üret (NNN = 001, 002 …): `node scripts/keel.mjs ask sprint --answers .answers/sprint-NNN.json --non-interactive` → `node scripts/keel.mjs fill sprint --answers .answers/sprint-NNN.json --out docs/sprint-NNN.md`.
8. Doğrula: `node scripts/keel.mjs verify --strict` 0 FAIL, `node scripts/keel.mjs index --check` 0; sprint kapsamı iş listesiyle birebir eşleşiyor mu.
9. Devret: `CONTEXT.md` → "Sıradaki adım" = sprint 1'in ilk alt dilimi.
10. Sprinti aç: `node scripts/keel.mjs sprint open NNN` (aynı anda tek açık sprint; iş dalı `agent.config.json` → `branchStrategy`).
11. Sprinti kapat: `node scripts/keel.mjs sprint close NNN` (önce `--dry-run`): kapılar + `verify --strict` yeşilse `CHANGELOG.md` → `[Unreleased]` satırları sürüm bölümüne taşınır, milestone checkpoint, dal stratejisine göre merge + tag. Sürüm kullanıcının kayıtlı onayını ve `--evidence "CI: …; yükseltme: …"` beyanını ister (`dal-stratejisi`); onay yoksa `--no-release` ile kapat, onay gelince `--tag vX.Y.Z` ile çıkar.
12. Kapanış analizi: her sprint kapanışında `sistem-analiz` skill'iyle repo taranır (`node skills/sistem-analiz/scripts/analyze.mjs scan .` → nodes/edges), E4/E5/E7 risk kuyruğu gözden geçirilir ve hüküm `keel.mjs decision add --class ajan` ile `docs/decisions.md`'ye yazılır. Bulgular `.agentwork/` altında `bulgular.txt`'ye satır satır yazılır (isteğe bağlı `[Pn]` öneki) ve `keel.mjs queue add --file .agentwork/bulgular.txt` ile tek komutta kuyruğa girer; analiz çıktısı git dışı kalır.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- `docs/sprint-NNN.md` — sprint başına bir dosya: hedef, kapsam, kapasite, kapılar, demo, risk
- Sprint→alt dilim eşlemesi (kayıp veya çift dilim yok)
- `CONTEXT.md` güncel sıradaki adım
- Kapanışta milestone commit'i ve onaylıysa sürüm etiketi (`keel.mjs release` önerisi ya da `--tag`)
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Her sprintin hedefi tek cümle ve ölçülebilir
- [ ] Hiçbir alt dilim iki sprintte değil, hiçbiri boşta değil
- [ ] Sprint başına 1–3 alt dilim; L dilim yok
- [ ] Her sprintin kapıları komut + beklenen
- [ ] Her sprintin demo komutu var
- [ ] `verify --strict` → 0 FAIL, `index --check` → 0
- [ ] Kapanış `sprint close` ile; kapılar elle geçilmedi
- [ ] Kapanış analizi yapıldı: `sistem-analiz` taraması + `decision add` kaydı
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
1. Shape Up — https://basecamp.com/shapeup — iştah (appetite) ve kapsam budama
2. github/spec-Keel — https://github.com/github/spec-Keel — aşamalı teslim ve `Converged` kapısı
<!-- @profile:full -->
3. `templates/tasks.md` — alt dilim ve S/M/L
4. `docs/adr/0010-ekip-tasarimi.md` — bütçe sınıfı ve kapı disiplini (K4/K6)
<!-- @end-profile -->
<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
- `templates/sprint.md`
<!-- @profile:full -->
- `skills/coding-work-plan/SKILL.md`
- `skills/spec-to-slices/SKILL.md`
<!-- @end-profile -->
<!-- @end -->
