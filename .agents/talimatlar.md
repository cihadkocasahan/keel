# Talimat defteri

> Kullanıcı talimatlarının niyet kaydı. Ajan işe başlamadan önce her talimatı buraya yazar: söylenen, anlaşılan, plan ve bitti ölçütü (`keel.mjs instruction add`).
> İş bitince kayda sonuç ve kanıt eklenir (`instruction done`). Commit ve CHANGELOG satırı kimliği (`T-YYYYMMDD-NN`) taşır.
> Söylenen alanı kullanıcının sözünün niyet aktarımıdır (kelime kelime alıntı değil); sır, token, parola ve kişisel yol yazılmaz.

## T-20261225-06 · bitti

- **Tarih:** 2026-12-25
- **Söylenen:** v0.53.0, önce CI
- **Anlaşılan:** v0.53.0 çıksın: develop GitHub'a gider, CI yeşilse yerelde birleştirme ve etiket, sonra yerel Gitea'ya gönderim; GitHub master ve etiket ile proje yükseltmeleri dahil değil
- **Plan:** bağımsız inceleme, ekosistem taraması, numara, sprint 010, Windows ve Linux testleri, CI, sprint close
- **Bitti ölçütü:** v0.53.0 etiketi yerelde ve Gitea'da, CI yeşil
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 2c085565 · 2026-12-25 13:31
- **Sonuç:** v0.53.0 etiketlendi; Windows, Linux ve GitHub CI yeşil; Gitea'ya gönderim kapanış zincirinde
- **Kanıt:** GitHub Actions 51773822984; etiket v0.53.0 5c71207; pass=398 kirmizi-is=0
