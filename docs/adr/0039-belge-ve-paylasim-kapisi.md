<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0039 — Belge ve paylaşım kapısı

- **Tarih:** 2026-12-23
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Belge kapısı herhangi bir belgenin değişmesini yeterli sayıyordu; yalnız CHANGELOG satırı ekleyen özellik geçiyordu. 2026-12-23 ölçümünde kitin 56 özellik commit'inden 25'i, bir üründe 96'nın 25'i kullanıcı belgesine dokunmuştu. Ayrıca paylaşılan kit deposunda başka projelerin adları ve kişisel e-posta bulundu.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
- **Belge:** kod içeren `feat` ve kırıcı değişiklik README ya da `docs/` kılavuzunu aynı commit'te günceller; çevrilmiş README'ler birlikte değişir. Gerekmiyorsa `--no-docs "<neden>"` ve bu gerekçe commit gövdesine yazılır. Aynı kural commit-msg hook'unda, kapanışta ve sürümde ölçülür.
- **Paylaşım:** kit deposunda ve künyesinde `paylasim: "public"` yazan projede eklenen satırlar pre-commit'te; tüm depo kapanış ve sürümde taranır: aynı makinedeki projelerin adları, gerçek e-posta, kullanıcı klasörü, iç ağ adresi. Aranacak adlar depoya yazılmaz, kardeş klasörlerdeki künyelerden ve makine yapılandırmasından okunur.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **Yasak ad listesini depoda tutmak:** listenin kendisi sızıntı olurdu.
- **README'yi her commit'te zorunlu kılmak:** düzeltmelerde gereksiz satır üretir.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Olumlu: özellik belgesiz, depo proje adıyla paylaşılamaz.
- Olumsuz: kısa ya da sözlük kelimesi olan proje adı yanlış uyarı verebilir; makine yapılandırmasında `gizli.haric` ile çıkarılır.
- Sınır: kapı belgenin değiştiğini ölçer, doğruluğunu ölçmez. CI başka makinede çalıştığı için proje adlarını bilmez.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
(bağ yok — kimlikleri virgülle yaz: iş Q-…, sprint SPR-…, karar ADR-…, spec SPEC-…, plan PLAN-…, hikâye STORY-…)
<!-- @end -->
