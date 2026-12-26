---
name: {{ANS:SKILL_NAME}}
description: "{{ANS:DESCRIPTION}}"
metadata:
  version: {{ANS:VERSION}}
  updated: {{ANS:DATE}}
  based_on: {{ANS:BASED_ON}}
---

# {{ANS:TITLE}}

> Şablon: `templates/skill.md` · Üretim: `scripts/keel.mjs new-skill` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
(doldurulacak: tetikleyici durumlar — "kullanıcı şunu dediğinde" / "şu dosya göründüğünde")
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
(doldurulacak: zorunlu ve opsiyonel girdiler, nereden gelir)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
(doldurulacak: numaralı, tekrar üretilebilir adımlar; her adım tek fiil)
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
(doldurulacak: üretilen dosya/karar; her çıktının nereye yazıldığı)
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] (doldurulacak: bitmeden doğrulanacak madde)
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
(doldurulacak: bu skill'in sık yapılan hataları / sınır ihlalleri)
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
(doldurulacak: bu skill hangi önceki çalışmalardan/ kurallardan harmanlandı; her satır: kaynak — ne alındı)
<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
(doldurulacak: ilgili dosya, şablon, dış kaynak)
<!-- @end -->

## 9. Platform & uzak makine
<!-- @id:PLATFORM @required:false -->
(doldurulacak: yalnız Windows'a özgü mü? Değilse OS başına komut karşılığı
(tablosu) ve uzak makinede (ajan köprüsü/MCP exec) aynı işin nasıl koşacağı notu.
Windows script'i diğer platformlarda çalışmıyorsa alternatif yol ya da
"ajan kendisi shell ile uygular" ibaresi şart.)
<!-- @end -->
