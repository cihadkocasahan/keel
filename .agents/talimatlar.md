# Talimat defteri

> Kullanıcı talimatlarının niyet kaydı. Ajan işe başlamadan önce her talimatı buraya yazar: söylenen, anlaşılan, plan ve bitti ölçütü (`kit.mjs talimat add`).
> İş bitince kayda sonuç ve kanıt eklenir (`talimat done`). Commit ve CHANGELOG satırı kimliği (`T-YYYYMMDD-NN`) taşır.
> Söylenen alanı kullanıcının sözünün niyet aktarımıdır (kelime kelime alıntı değil); sır, token, parola ve kişisel yol yazılmaz.

## T-20261223-32 · bitti

- **Tarih:** 2026-12-23
- **Söylenen:** Evet, sürümü çıkar
- **Anlaşılan:** v0.50.1 çıksın: develop gönderilsin, testler yeşilse master'a birleşip etiketlensin
- **Plan:** inceleme, numara, sprint 007, CI, sprint close
- **Bitti ölçütü:** v0.50.1 etiketi iki uzak depoda, CI yeşil
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** 37954230 · 2026-12-23 15:22
- **Sonuç:** v0.50.1 yayımlandı: develop, master ve etiket iki uzak depoda
- **Kanıt:** 5cb1cf2; CI 51339081694 yeşil; linux ve windows 347/347
