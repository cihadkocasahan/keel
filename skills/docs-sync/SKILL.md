---
name: docs-sync
description: "Kod ile dokümanı aynı adımda senkron tutar: hangi dokümanın güncelleneceğini seçer, doküman düzenini (varsayılan mkdocs) kurar, ADR ve CHANGELOG yazar, doc-check ile hayali yol ve sapmayı denetler. Kod/kontrat değiştiğinde, karar alındığında veya kapanıştan önce kullanılır."
version: 0.1.0
updated: 2026-12-12
based_on: kit-akis, .agents/workflows/orchestration.md §2.6
---

# Docs Sync — kod ve doküman senkronu

> Orkestratör: `skills/kit-akis/SKILL.md`. Dokümana yalnız diskte var olan yollar ve bu oturumda ölçülmüş çıktılar yazılır.

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Kod, betik, API kontratı veya komut değiştiğinde (aynı adımda)
- Karar niteliğinde bir seçim yapıldığında (ADR)
- Projede henüz doküman düzeni seçilmemişse
- Kapanıştan ve commit'ten önce
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Değişen dosyalar (`git status --short`)
- `README.md`, `CONTEXT.md`, `CHANGELOG.md`, `docs/`
- Varsa `mkdocs.yml`
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Değişikliğin dokunduğu dokümanı bul: kullanıcıya görünen davranış → `README.md` veya `docs/<konu>.md`; aşama ve karar → `CONTEXT.md`; sürüm notu → `CHANGELOG.md` `[Unreleased]`.
2. Doküman düzeni yoksa seç: varsayılan `node scripts/kit.mjs docs-site init` (mkdocs); özel düzen istenirse `AGENTS.md` proje bölümüne yaz.
3. Karar için ADR: `node scripts/kit.mjs ask adr --answers .answers/adr-NNNN.json`, sonra `node scripts/kit.mjs fill adr --answers .answers/adr-NNNN.json --out docs/adr/NNNN-<konu>.md` (numara `docs/adr/` içindeki son numaradan bir fazla).
4. Yalnız ölçtüğünü yaz; yol yazmadan önce dosyanın var olduğuna bak.
5. `mkdocs.yml` varsa `node scripts/kit.mjs docs-site build`.
6. Denetle: `node scripts/kit.mjs doc-check` (gerekirse `--strict`). Kırık yol ve sapma kalmasın.
7. Dokümanı ait olduğu adımın commit'ine koy (`checkpoint-commit`).
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Güncel doküman, gerekiyorsa yeni ADR ve CHANGELOG satırı
- Temiz `doc-check`
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Doküman kodla aynı adımda güncellendi
- [ ] `doc-check` temiz
- [ ] Karar varsa ADR yazıldı
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Var olmayan yolu ya da ölçülmemiş sonucu dokümana yazmak
- Dokümanı "sonra yazarım" diye ayrı, geç bir commit'e bırakmak
- ADR'yi şablonu atlayıp serbest metinle yazmak
<!-- @end -->

## 7. Referanslar
<!-- @id:REFS @required:false -->
- `docs/adr/` (numaralı kararlar)
<!-- @end -->
