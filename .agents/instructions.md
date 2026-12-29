# Talimat defteri

> Kullanıcı talimatlarının niyet kaydı. Ajan işe başlamadan önce her talimatı buraya yazar: söylenen, anlaşılan, plan ve bitti ölçütü (`keel.mjs instruction add`).
> İş bitince kayda sonuç ve kanıt eklenir (`instruction done`). Commit ve CHANGELOG satırı kimliği (`T-YYYYMMDD-NN`) taşır.
> Söylenen alanı kullanıcının sözünün niyet aktarımıdır (kelime kelime alıntı değil); sır, token, parola ve kişisel yol yazılmaz.

## T-20261229-01 · bitti

- **Tarih:** 2026-12-29
- **Söylenen:** agentskills.io'yu keel'de skill ihtiyaçları için ref ekle, plugins.org'u da eklemiştik resources gibi bir şey olsun
- **Anlaşılan:** dış skill/plugin kaynak listesi skills/README.md'ye eklenecek, skill-uretici işaret edecek; commit+push
- **Plan:** skills/README.md Dış kaynaklar bölümü + skill-uretici §7 işareti; commit+push
- **Bitti ölçütü:** README'de kaynak tablosu var, verify temiz, push'landı
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** skills/README.md'ye Dış kaynaklar bölümü eklendi (agentskills.io spec+5 rehber, agent-plugins.org, topluluk repoları, yerel scout); skill-uretici §7 işaret eklendi; ee8c19d+53a9989 develop'da, push'landı
- **Kanıt:** commit ee8c19d, 53a9989; verify 0 FAIL
