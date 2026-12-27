---
name: ops-workflow
description: "Yazılım dışı işletme ve operasyon ekipleri için Keel çalışma düzeni: talep kaydı, odak kilidi, kırmızı çizgi onay kapıları, doküman doğrulama ve onaylı teslim."
---

# Operasyon Çalışma Akışı (`ops-generic`)

## Adımlar
1. `keel open --task "<talep>"` ile güncel durumu, aktif işi ve açık talimatları oku.
2. `keel instruction add` ile ne söylendi, ne anlaşıldı, plan ve teslim ölçütünü kaydet.
3. Kırmızı çizgili bir aksiyon varsa (dış mail, fiyat/ödeme, sözleşme) `keel decision add --class kullanici` ile onay bekle.
4. `keel verify` → 0 FAIL sonrası `keel deliver --summary "<özet>" --approved-by "<onaylayan>"` ile teslimi kaydet.
