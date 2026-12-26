# Talimat defteri

> Kullanıcı talimatlarının niyet kaydı. Ajan işe başlamadan önce her talimatı buraya yazar: söylenen, anlaşılan, plan ve bitti ölçütü (`keel.mjs instruction add`).
> İş bitince kayda sonuç ve kanıt eklenir (`instruction done`). Commit ve CHANGELOG satırı kimliği (`T-YYYYMMDD-NN`) taşır.
> Söylenen alanı kullanıcının sözünün niyet aktarımıdır (kelime kelime alıntı değil); sır, token, parola ve kişisel yol yazılmaz.

## T-20261226-03 · açık

- **Tarih:** 2026-12-26
- **Söylenen:** ortam-kurulum keel base pack'e eklensin, script adlari Ingilizce olsun
- **Anlaşılan:** payload base listesi + skills.rules + script rename
- **Plan:** skill kopyala, rules/schema guncelle, verify, commit
- **Bitti ölçütü:** verify 0 FAIL ve commit'li
- **Mod:** tek ajan — tek kapsam
