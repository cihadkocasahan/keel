# ADR 0006 — Kit tazelemesinin tek komuta indirilmesi

- **Tarih:** 2026-11-16
- **Durum:** Kabul edildi; lite projelerde klasör kopyalama modelinin yerini [ADR 0016](0016-kit-yuku-ve-yukseltme.md) aldı (`kit.mjs upgrade`/`adopt`, 2026-12-12)

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Kit kökü değiştiğinde kopyalar (kits/* ve projects/*) elle tazeleniyordu: son üç turda init-project iki kez ve Copy-Item bir kez kullanıldı. Elle taşıma iki risk üretiyor: (1) kopya eski scripts/ ile kalır ve fill sessizce hiçbir şey doldurmaz, (2) hangi kopyanın hangi kit sürümünde olduğu agent.config.json'dan okunamaz. Ayrıca kit-malı klasör listesi iki scriptte ayrı ayrı yazılıydı; biri güncellenip diğeri unutulabilirdi.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Tazeleme scripts/sync-kit.ps1 ile tek komuta indirilir. Komut kit-malı klasörleri (.agents, templates, scripts, designer, skills, teams) ve .gitignore'u hedefe kopyalar; docs/ ile AGENTS.md, CONTEXT.md, agent.config.json taşınmaz. Kopyanın kimlik kartında kitVersion güncellenir ve history'ye sync kaydı düşülür; ardından her kopyada kendi verify.ps1'i çalışır. Kök verify kırmızıysa taşıma hiç başlamaz. Hedefte olup kökte olmayan dosyalar silinmez, yalnız raporlanır. Kit-malı klasör listesi tek kaynaktan, _lib.ps1 içindeki Get-KitOwnedDirs fonksiyonundan okunur.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
1) init-project.ps1'i her kopyada çalıştırmak: proje dosyalarını da sorar, kit kopyalarında anlamsız; ayrıca init akışını yeniden tetikler. 2) Elle Copy-Item: mevcut yöntem; drift ve sürüm belirsizliği üretiyor. 3) Kopyaları köke junction/symlink ile bağlamak: Windows'ta taşınabilirliği bozar, kopya başka makineye klasörle taşınamaz.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
Olumlu: tek komut, üç kopyada 0 FAIL; ikinci çalıştırma 0 yeni/0 güncel (idempotent); sürüm geriliği verify R15'te WARN olarak görünür; proje türevi skill ve kopyaya özel şablon korunur. Olumsuz: sync silme yapmadığı için kökten kaldırılan dosya kopyalarda kalır (bilinçli tercih); taşıma sonrası verify her kopyada ayrı çalıştığı için toplam süre birkaç saniye artar. Geri dönüş maliyeti düşük: komut silinir, init-project akışı aynen durur.
<!-- @end -->
