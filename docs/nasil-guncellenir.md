# Dokümantasyon Güncelleme Rehberi

Kod veya kontrat değişikliği yapan her ajan ilgili `docs/*.md` sayfasını **aynı commit'te** günceller.

## Adımlar

1. Değişen modül/kontratın `docs/` altındaki ilgili sayfasını güncelle (yoksa `mkdocs.yml` `nav:` altına ekle).
2. Gerçeklik ve drift kontrolünü çalıştır:
   ```bash
   node scripts/keel.mjs doc-check --strict
   ```
3. MkDocs derlemesini doğrula:
   ```bash
   node scripts/keel.mjs docs-site build
   ```
4. Canlı önizleme için:
   ```bash
   node scripts/keel.mjs docs-site serve --port 8899
   ```

Yeni özellikte README (Türkçe ve İngilizce birlikte) ya da `docs/` kılavuzu değişmeden commit geçmez; gerekmiyorsa `--no-docs "<neden>"`.
