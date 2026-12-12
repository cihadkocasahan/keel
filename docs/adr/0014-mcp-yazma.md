# ADR 0014 — MCP yazma araçları: onay, doğrulama ve kütük kapısı

- **Tarih:** 2026-11-16
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
ADR 0013 MCP'yi salt-okunur tuttu: yazma adımları ajanın onayıyla scriptlerden yürüyecekti. Hedef zincir ise 'yeni proje aç' adımını da oturumdan yürütmek istiyor; ayrıca istemciden bağımsız çalışan tek yüzey olması gerekiyor. Yazmayı tamamen dışarıda bırakmak her istemcide ayrı betik çağrısı demek; serbest bırakmak ise altı alanlı devir ve kapıları atlatma riski.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Üç yazma aracı eklenir: `kit_init_project`, `kit_sync`, `kit_index`. Üç kural: (1) **Onay** — her araçta `confirm: true` zorunlu; yoksa yan etki olmadan `RED` döner. (2) **Doğrulama** — `kit_init_project` sonrası projede `verify -Strict`, `kit_sync` sonrası kopyalarda verify (sync zaten yapar), `kit_index` sonrası `index -Check` çalışır ve çıkış kodları döner. (3) **Kütük** — her yazma `docs/team/mcp-ledger.json`'a (yerel, `.gitignore`) yazılır: zaman, araç, argüman, exit. Ayrıca `kit_init_project` yalnız `projects/` altına yazar; yol çözümlemesi bu sınırın dışına çıkarsa RED.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
1) Yazmayı tamamen dışarıda bırakmak (ADR 0013): zincir her istemcide ayrı betik çağrısına bölünür. 2) Serbest yazma: onaysız dosya üretimi, kapı atlama; reddedildi. 3) Onayı istemcinin insan prompt'una bırakmak: MCP'de standart bir onay mekanizması yok, istemciye göre değişir; `confirm` sunucu tarafında asgari garanti.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
Olumlu: zincir MCP üzerinden yürüyebiliyor (proje açma dahil), her yazma izli, yol kaçışı engelli, doğrulama çıktısı aynı yanıtta dönüyor. Olumsuz: `confirm` bir klişe güvenliktir — istemci yine kullanıcıdan onay almalı; kütük yerel olduğu için ekipler arasında paylaşılmaz. Geri dönüş maliyeti düşük: üç araç `mcp/kit-server.mjs`'ten çıkarılır, ADR 0013 durumu geri gelir.
<!-- @end -->
