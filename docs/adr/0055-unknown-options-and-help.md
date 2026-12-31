<!-- template: adr | schema: adr | üretim: node scripts/keel.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0055 — Tanınmayan seçenek yutulmaz, --help yalnız yardım yazar

- **Tarih:** 2026-12-31
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Ajan kayıtlarında komutlara tanınmayan seçenekler ve --help verildiği görüldü. Tanınmayan seçenek sessizce yutuluyordu: yanlış yazılmış bir önizleme seçeneği gerçek yazma olabiliyor, queue done --help aktif işi kapatıyordu.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
<komut> --help yalnız yardım yazar. Tanınmayan seçenekte birden çok dosyaya ya da başka projeye yazan komutlar (upgrade, adopt, align, sync, sprint, close, detach, rebuild, archive, import) çıkış 2 ile durur; öbürleri stderr'e uyarı yazıp sürer. Geçerli liste help metnidir; öğretilmeyen iç seçenekler scripts/keel.mjs içindeki INTERNAL_FLAGS listesindedir.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
Her komutta durmak: eski kopyadan ya da hook'tan bir fazla seçenekle gelen çağrı kırılırdı. Yalnız uyarmak: yazma zaten yapılmış olurdu.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
Yeni seçenek help metnine yazılmadan kullanılırsa uyarı verir. tests/doc-commands.test.mjs üç davranışı da sınar.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
(bağ yok — kimlikleri virgülle yaz: iş Q-…, sprint SPR-…, karar ADR-…, spec SPEC-…, plan PLAN-…, hikâye STORY-…)
<!-- @end -->
