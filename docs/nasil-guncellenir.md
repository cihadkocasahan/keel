# Dokümantasyon Güncelleme Rehberi

Kod veya kontrat değişikliği yapan her ajan ilgili `docs/*.md` sayfasını **aynı commit'te** günceller.

## Adımlar

1. Değişen modül/kontratın `docs/` altındaki ilgili sayfasını güncelle (yoksa `mkdocs.yml` `nav:` altına ekle).
2. Gerçeklik ve drift kontrolünü çalıştır:
   ```powershell
   .\scripts\doc-check.ps1 -Strict
   ```
3. MkDocs derlemesini doğrula:
   ```powershell
   .\scripts\docs-site.ps1 -Action Build
   ```
4. Canlı önizleme için:
   ```powershell
   .\scripts\docs-site.ps1 -Action Serve -Port 8899
   ```
