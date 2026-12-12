<!-- template: handoff | şema: handoff (veya project) | üretim: scripts/fill.ps1 -Schema handoff -->
# Handoff — agent-env-setup

- **Tarih:** 2026-12-12
- **Son iş:** ADR 0016 dilim 2a: INDEX ve lite init Node'da, `init-project.ps1` varsayılanı lite.
- **Durum:** Bulut oturumunda tamamlandı; Windows CI sonucu GitHub'da okunmalı.
## 1. Biten
<!-- @id:DONE @required:true -->
- Dilim 2a: `f436290` (INDEX Node'da), `ae088e9` (lite init Node'da, ortak `scripts/lib/lite/*.tpl`), ardından CI düzeltmesi (INDEX `docs/team` satırı, Node 22), `init-project.ps1` varsayılanı lite + Node'a devir, `tests/init-parity.ps1` (boş, Rust, Python, `--git`).
- Linux `pwsh` 7.7 ile geçenler: verify -Strict, index -Check, flow, project-workflow, alignment, verify-parity, init-parity, evals, self-test, Node testleri.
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
ADR 0016 dilim 2b: `payload/` ayrımı ve projede kitin `.agents/` ad alanına taşınması; `project-workflow.ps1` içindeki ekip metni `team.md.tpl` ile birleşir. Full profil init'i Node'a taşınana kadar `init-project.ps1 -Profile full` kalır. Önce `node scripts/kit.mjs manifest` çıktısını yeni yerleşime eşle.
<!-- @end -->
## 4. Tuzaklar
<!-- @id:TRAPS @required:false -->
- Windows’ta dış yol `-Only` ile süzülüyorsa `Resolve-Path` ile normalleştir. Çalıştırma kayıtları yerel `.zwork/workflow-runs/` dizininde.
<!-- @end -->

## 5. Dosya işaretleri
<!-- @id:ANCHORS @required:false -->
- [Kullanım kılavuzu](project-workflow.md) ve [canlı durum](../CONTEXT.md).
<!-- @end -->
