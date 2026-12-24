# Talimat defteri

> Kullanıcı talimatlarının niyet kaydı. Ajan işe başlamadan önce her talimatı buraya yazar: söylenen, anlaşılan, plan ve bitti ölçütü (`kit.mjs talimat add`).
> İş bitince kayda sonuç ve kanıt eklenir (`talimat done`). Commit ve CHANGELOG satırı kimliği (`T-YYYYMMDD-NN`) taşır.
> Söylenen alanı kullanıcının sözünün niyet aktarımıdır (kelime kelime alıntı değil); sır, token, parola ve kişisel yol yazılmaz.

## T-20261224-10 · bitti

- **Tarih:** 2026-12-24
- **Söylenen:** Onaylıyorum, çıkar: develop'u gönder, CI yeşilse master'a birleştirip etiketle ve ikisini gönder
- **Anlaşılan:** v0.51.0 çıksın; CI kırmızıysa dur ve bildir
- **Plan:** develop push, CI, sprint close 008, master ve etiket push
- **Bitti ölçütü:** v0.51.0 etiketi iki uzak depoda, CI yeşil
- **Mod:** tek ajan — tek kapsam
- **Sohbet:** fbf5fa9a · 2026-12-24 11:39
- **Sonuç:** v0.51.0 yayımlandı: develop, master ve etiket iki uzak depoda
- **Kanıt:** f6d4f73 (v0.51.0); CI 51547654439 yeşil
