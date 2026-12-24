---
name: docs-sync
description: "Kod ile dokümanı aynı adımda senkron tutar: hangi dokümanın güncelleneceğini seçer, doküman düzenini (varsayılan mkdocs) kurar, ADR ve CHANGELOG yazar, doc-check ile hayali yol ve sapmayı denetler. Kod/kontrat değiştiğinde, karar alındığında veya kapanıştan önce kullanılır."
metadata:
  version: 0.3.0
  updated: 2026-12-12
  based_on: keel-akis, .agents/workflows/orchestration.md §2.6
---

# Docs Sync — kod ve doküman senkronu

> Orkestratör: `skills/keel-akis/SKILL.md`. Dokümana yalnız diskte var olan yollar ve bu oturumda ölçülmüş çıktılar yazılır.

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
1. Değişikliğin dokunduğu dokümanı bul: kullanıcıya görünen davranış → `README.md` veya `docs/<konu>.md`; aşama ve karar → `CONTEXT.md`; sürüm notu → `CHANGELOG.md` `[Unreleased]` altına bir satır (her `feat`/`fix` adımında zorunlu; sprint kapanışı bu satırları sürüm bölümüne taşır).
2. Doküman düzeni yoksa seç: varsayılan `node scripts/keel.mjs docs-site init` (mkdocs); özel düzen istenirse `AGENTS.md` proje bölümüne yaz.
3. Karar için ADR: cevapları bir JSON'a yaz (anahtarlar: `TITLE`, `STATUS`, `CONTEXT`, `DECISION`, `ALTERNATIVES`, `CONSEQUENCES`; soruları görmek için `node scripts/keel.mjs ask adr`), sonra `node scripts/keel.mjs adr new --title "<başlık>" --answers <json>`. Numarayı komut verir, `docs/adr/README.md` listesini yeniler. Elle ADR düzenlediysen `node scripts/keel.mjs adr index`.
4. `AGENTS.md` her oturumda kendiliğinden yüklenen tek dosyadır; bağlantılı dosyalar ancak gerekince açılır. Proje bölümüne kural eklerken kısa tut: tek satır kural, yanında onu zorlayan komut (kapı). Ayrıntı `docs/` ya da skill'e gider; kökte "<konu> işinde önce <dosya> oku" tetikleyicisi kalır. Alt klasördeki `AGENTS.md` (ör. `frontend/AGENTS.md`) her araçta kendiliğinden yüklenmez, kökten tetiklenmelidir. Bölüm 6000 karakteri aşınca `keel.mjs conform` uyarır.
5. Yalnız ölçtüğünü yaz; yol yazmadan önce dosyanın var olduğuna bak.
6. `mkdocs.yml` varsa `node scripts/keel.mjs docs-site build`.
7. Denetle: `node scripts/keel.mjs doc-check` (gerekirse `--strict`): kırık yol (`docs/**` dahil), sapma, CHANGELOG `[Unreleased]` bölümü ve ADR listesi temiz kalsın.
8. Dokümanı ait olduğu adımın commit'ine koy (`checkpoint-commit`). `checkpoint` doküman kapısı koşar: kod seçilip doküman seçilmezse ya da kod içeren `feat`/`fix` commit'inde `CHANGELOG.md` yoksa commit atmaz. Doküman gerçekten gerekmiyorsa (ör. iç yeniden adlandırma) `--no-docs "<neden>"`; gerekçe commit gövdesine yazılır.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Güncel doküman, gerekiyorsa yeni ADR ve CHANGELOG satırı
- Temiz `doc-check`, güncel ADR listesi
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
- ADR'yi şablonu atlayıp serbest metinle yazmak ya da numarayı elle vermek
- Gerekçesiz `--no-docs` ile kapıyı geçmek
<!-- @end -->

## 7. Referanslar
<!-- @id:REFS @required:false -->
- `docs/adr/` (numaralı kararlar)
<!-- @end -->
