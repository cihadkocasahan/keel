# Talimat defteri

> Kullanıcı talimatlarının niyet kaydı. Ajan işe başlamadan önce her talimatı buraya yazar: söylenen, anlaşılan, plan ve bitti ölçütü (`keel.mjs instruction add`).
> İş bitince kayda sonuç ve kanıt eklenir (`instruction done`). Commit ve CHANGELOG satırı kimliği (`T-YYYYMMDD-NN`) taşır.
> Söylenen alanı kullanıcının sözünün niyet aktarımıdır (kelime kelime alıntı değil); sır, token, parola ve kişisel yol yazılmaz.

## T-20261226-03 · bitti

- **Tarih:** 2026-12-26
- **Söylenen:** ortam-kurulum keel base pack'e eklensin, script adlari Ingilizce olsun
- **Anlaşılan:** payload base listesi + skills.rules + script rename
- **Plan:** skill kopyala, rules/schema guncelle, verify, commit
- **Bitti ölçütü:** verify 0 FAIL ve commit'li
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** ortam-kurulum base'e eklendi, 29 script adi Ingilizce, verify 0/0
- **Kanıt:** commit f4aa49e + 600cff1; skill-packs 3b7c882 smoke 61/61

## T-20261226-04 · bitti

- **Tarih:** 2026-12-26
- **Söylenen:** tum skillerde script adlari ve komutlar Ingilizce olsun
- **Anlaşılan:** keel skill'lerinde de canonical EN + TR alias
- **Plan:** env.py/analyze.mjs cevir + SKILL.md senkron + verify
- **Bitti ölçütü:** verify 0 FAIL ve commit'li
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** keel skill CLI Ingilizce+alias, verify 0/0
- **Kanıt:** commit asagida

## T-20261226-05 · bitti

- **Tarih:** 2026-12-26
- **Söylenen:** skill scriptleri Node .mjs olmali
- **Anlaşılan:** env.py'yi env.mjs'e port et, TR alias koru
- **Plan:** env.mjs yaz + SKILL.md senkron + verify + commit
- **Bitti ölçütü:** verify 0 FAIL ve env.mjs smoke gecti
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** env.mjs port tamam, verify 0/0, smoke mantigi canli gecti
- **Kanıt:** commit c0600a2
