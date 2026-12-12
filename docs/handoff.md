<!-- template: handoff | şema: handoff (veya project) | üretim: scripts/fill.ps1 -Schema handoff -->
# Handoff — agent-env-setup

- **Tarih:** 2026-12-09
- **Son iş:** Kalıcı iş akışına PowerShell girişi ve 13 kit kopyasına dağıtım.
- **Durum:** Yerel teslim tamamlandı.
## 1. Biten
<!-- @id:DONE @required:true -->
- Kitin `develop` dalında `f4d83a9` yürütücüyü ve MCP durum sorgusunu, `c4a049e` demo kopyası hizalamasını içeriyor. Önceki eklenti paketleme kaydı `1c2920e`.
- `28d5b03` PowerShell girişini ekledi. Windows PowerShell 5.1’de Init Lite/Full, hizalama ve tırnaklı Türkçe kanıt aktarımı geçti. `List` komutu 13 kopyada doğrulandı.
- 12 dış proje doğrulandı: proje-e, proje-m, proje-t, proje-a, proje-p, proje-c, proje-d, proje-e-delphi, proje-g, proje-h, proje-r ve proje-s. Demo dahil 13 kopyada son `DryRun` fark bulmadı.
- Handoff pilotunda kit ve relay adımları tamamlandı. Node testleri 4/4, Init Lite/Full, hizalama, yeniden üretim ve MCP sorgusu geçti.
<!-- @end -->
## 2. Yarım kalan
<!-- @id:WIP @required:true -->
- Dış proje hizalamaları çalışma ağaçlarında. Demo dilim 004 ayrı iş olarak açık.
<!-- @end -->
## 3. Sıradaki komut
<!-- @id:NEXT @required:true -->
ADR 0016 dilim 2: `payload/` ayrımı ve proje içi `.agents/` ad alanı; `kit.mjs init` yeni düzene göre Node'da (varsayılan lite, etkileşimsiz). Önce `node scripts/kit.mjs manifest` çıktısını yeni yerleşime eşle; kilit ve `status` dilim 1'de hazır.
<!-- @end -->
## 4. Tuzaklar
<!-- @id:TRAPS @required:false -->
- Windows’ta dış yol `-Only` ile süzülüyorsa `Resolve-Path` ile normalleştir. Çalıştırma kayıtları yerel `.zwork/workflow-runs/` dizininde.
<!-- @end -->

## 5. Dosya işaretleri
<!-- @id:ANCHORS @required:false -->
- [Kullanım kılavuzu](project-workflow.md) ve [canlı durum](../CONTEXT.md).
<!-- @end -->
