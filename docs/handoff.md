<!-- template: handoff | şema: handoff (veya project) | üretim: scripts/fill.ps1 -Schema handoff -->
# Handoff — agent-env-setup

- **Tarih:** 2026-12-12
- **Son iş:** ADR 0016 dilim 2b üçüncü kısım: `doc-check`, `docs-site`, `session-retro` ve `project-workflow` Node'da.
- **Durum:** Bulut oturumunda tamamlandı; Windows CI sonucu GitHub'da okunmalı.
## 1. Biten
<!-- @id:DONE @required:true -->
- Dilim 2b üçüncü kısım: `kit.mjs doc-check|docs-site|session-retro|project-workflow`; dört `.ps1` ince sarmalayıcı, çıktıları eski PowerShell sürümüyle karşılaştırıldı; `context close`, `checkpoint` ve `init --docs` PowerShell başlatmıyor (yalnız `memory-sink` kaldı); 10 yeni Node testi (toplam 52).
- Dilim 2b ikinci kısım: `kit.mjs session|checkpoint|context`; `session.ps1`, `checkpoint.ps1`, `sync-context.ps1` ince sarmalayıcı (argümanlar tek base64 JSON olarak geçer); proje kilidi Node'da geçici klasörde; `_lib.ps1`'den dört yardımcı kalktı; 16 yeni Node testi (toplam 42).
- Dilim 2b ilk kısım: `payload/payload.json` + `payload/lite/*.tpl`; `kit.mjs init --align` mevcut projeyi hizalar ve hizalama kaydını yazar; `init-project.ps1` lite her durumda Node'a devreder; `-Legacy` ve `tests/init-parity.ps1` kalktı, `tests/init.test.mjs` eklendi; full init ekibi `kit.mjs workflow-init` ile yazar.
- Dilim 2a: `f436290` (INDEX Node'da), `ae088e9` (lite init Node'da, ortak lite şablonları, bugün `payload/lite/*.tpl`), ardından CI düzeltmesi (INDEX `docs/team` satırı, Node 22), `init-project.ps1` varsayılanı lite + Node'a devir, `tests/init-parity.ps1` (boş, Rust, Python, `--git`).
- Linux `pwsh` 7.7 ile geçenler: verify -Strict, index -Check, flow, project-workflow, alignment, verify-parity, evals, self-test, Node testleri (2b sonrası: 26/26).
- Geçmiş `67e4fff` ile kit 0.34.0'da temiz başladı; eski 39 commit ve demo projesi depo dışında bundle olarak arşivli.
- `scripts/workflow.ps1` PowerShell girişi eklendi. Windows PowerShell 5.1’de Init Lite/Full, hizalama ve tırnaklı Türkçe kanıt aktarımı geçti. `List` komutu dış kopyalarda doğrulandı.
- 12 dış proje doğrulandı: proje-e, proje-m, proje-t, proje-a, proje-p, proje-c, proje-d, proje-e-delphi, proje-g, proje-h, proje-r ve proje-s. Son `DryRun` fark bulmadı.
- Handoff pilotunda kit ve relay adımları tamamlandı. Node testleri 4/4, Init Lite/Full, hizalama, yeniden üretim ve MCP sorgusu geçti.
<!-- @end -->
## 2. Yarım kalan
<!-- @id:WIP @required:true -->
- Windows PowerShell 5.1 ve `D:\projects` klasörleriyle ölçüm bulutta yapılamadı; Windows CI ve yerel bir tur gerekir. `index-parity` Linux'ta sıralama yüzünden fark verir (Windows sözcük sıralaması); Windows'ta ölçülmeli.
- Dış proje hizalamaları çalışma ağaçlarında.
<!-- @end -->
## 3. Sıradaki komut
<!-- @id:NEXT @required:true -->
Dilim 2b'nin kalanı: projede kitin `.agents/` ad alanına taşınması. Projeye giden betikleri `.agents/bin/` altına al ve `AGENTS.md` yönetilen bloğunu ekle; bu sırada Node karşılığı olmayan son PowerShell parçalarını (`memory-sink` ve `_lib.ps1`'in kalanı) da taşı. Ardından dilim 3: `kit.mjs upgrade`.
<!-- @end -->
## 4. Tuzaklar
<!-- @id:TRAPS @required:false -->
- Windows’ta dış yol `-Only` ile süzülüyorsa `Resolve-Path` ile normalleştir. Çalıştırma kayıtları yerel `.zwork/workflow-runs/` dizininde.
<!-- @end -->

## 5. Dosya işaretleri
<!-- @id:ANCHORS @required:false -->
- [Kullanım kılavuzu](project-workflow.md) ve [canlı durum](../CONTEXT.md).
<!-- @end -->
