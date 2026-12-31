---
name: harness-architect
description: "Herhangi bir sektör veya işletme için (yazılım ya da yazılım dışı) Keel çekirdeğine dokunmadan sıfırdan Domain Pack tasarlar, üretir, doğrular ve hedef çalışma alanına bağlar."
metadata:
  version: 1.0.0
  updated: 2026-12-28
  based_on: "ADR 0053 — Kurulu CLI / Harness Çalışma Zamanı"
---

# Harness Architect — Sektöre ve İşletmeye Özel Domain Pack Üretimi

> İlgili karar: `<keel>/docs/adr/0053-harness-runtime.md` · Rehber: `<keel>/docs/harness-runtime.md` · Komutlar: `keel pack init|verify|list`, `keel attach --pack`, `keel deliver`

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Kullanıcı belirli bir sektör veya işletme için (ör. e-ticaret, lojistik, klinik, ajans, danışmanlık, üretim) Keel tabanlı bir çalışma düzeni / harness istediğinde
- Yazılım dışı (`vcs: "none"`) bir çalışma alanı için kural, şablon, rol ve onay kapısı kurulacağında
- Mevcut bir Domain Pack'i doğrulamak (`keel pack verify`) veya yeni bir işletme klasörüne bağlamak (`keel attach --pack`) gerektiğinde
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Sektör ve işletme tanımı (ana değer akışı, tekrarlayan 3–5 iş)
- Kırmızı çizgiler (insan/yönetici onayı olmadan yapılmayacaklar: ödeme, fiyat değişikliği, dış e-posta/SMS, sözleşme)
- Yasal ve sektörel kısıtlar (KVKK, gizlilik, yasaklı ifadeler)
- Kullanılan araçlar (klasör, Excel/Sheets, ERP, CRM, e-posta, Git varsa `vcs: "git"`, yoksa `vcs: "none"`)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. **Keşif görüşmesi:** Eksik bilgileri uydurma; işletmenin ana akışını, tekrarlayan işlerini, kırmızı çizgilerini, araçlarını ve yasal kısıtlarını tek turda kısa sorularla netleştir.
2. **İskeleti üret:** `keel pack init "<İşletme veya Sektör Adı>" --domain <alan> --vcs <none|git> [--path <klasör>]` ile standart Domain Pack yapısını oluştur. Keel çekirdeğine sektör kodu ekleme.
3. **Sektöre uyarla:**
   - `pack.json` içinde `approvalGates` (onay gerektiren kırmızı çizgiler) ve açıklamayı netleştir.
   - `rules/terminology.md` içine sektör sözlüğünü ve yasaklı ifadeleri yaz.
   - `rules/audit.rules` içine işletmeye özel makine kapılarını ekle.
   - `templates/` ve `schemas/` altında işletmenin temel 2–4 dokümanını (Teklif, SOP, Vardiya Devri, Rapor vb.) `@id` / `@required` anchor'larıyla tanımla.
   - `personas/` ve `skills/` altında işletme rollerini ve adım adım iş akışını yaz.
4. **Doğrula:** `keel pack verify <klasör>` çalıştır; 0 FAIL olana kadar düzelt.
5. **Bağla ve simüle et:** Hedef klasöre `keel attach <klasör> --pack <id|yol> [--mode thin|attached]` ile bağla. Ardından tek bir örnek talep üzerinden `keel open` → `keel instruction add` → `keel verify` → `keel deliver` (veya `vcs=git` ise `checkpoint`) akışını test et.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- `keel pack verify` → 0 FAIL geçen tam Domain Pack klasörü (`pack.json`, `rules/`, `templates/`, `schemas/`, `personas/`, `skills/`)
- Hedef çalışma alanına bağlanmış `thin` veya `attached` workspace kaydı (`keel workspaces`)
- Doğrulanmış ilk pilot çalışma izi (`open` + `verify` + `deliver` / `checkpoint`)
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Keel çekirdeğine sektör-özel kod veya müşteri verisi yazılmadı (her şey Domain Pack içinde)
- [ ] Kırmızı çizgiler (`approvalGates`) ve yasaklı ifadeler (`terminology.md`) tanımlandı
- [ ] `keel pack verify <klasör>` → 0 FAIL
- [ ] `keel attach <klasör> --pack <id>` sonrası `keel open` ve `keel verify` yeşil
- [ ] Kişisel veri / sır / yerel yol sızıntısı yok
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Sektöre veya müşteriye özel kuralları Keel'in ana deposuna gömmek (çekirdek sektörden bağımsız kalır)
- Yazılım dışı işletmeye zorla Git / commit akışı dayatmak (`vcs: "none"` + `keel deliver` kullan)
- Kırmızı çizgili aksiyonları (ödeme, dış gönderim, fiyat değişikliği) onaysız otomatiğe bağlamak
- `keel pack verify` geçmeden paketi teslim etmek
<!-- @end -->
