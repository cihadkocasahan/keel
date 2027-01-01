# Talimat defteri

> Kullanıcı talimatlarının niyet kaydı. Ajan işe başlamadan önce her talimatı buraya yazar: söylenen, anlaşılan, plan ve bitti ölçütü (`keel.mjs instruction add`).
> İş bitince kayda sonuç ve kanıt eklenir (`instruction done`). Commit ve CHANGELOG satırı kimliği (`T-YYYYMMDD-NN`) taşır.
> Söylenen alanı kullanıcının sözünün niyet aktarımıdır (kelime kelime alıntı değil); sır, token, parola ve kişisel yol yazılmaz.

## T-20270101-01 · açık

- **Tarih:** 2027-01-01
- **Söylenen:** orkestratör modu keel'de gerçek özellik olsun
- **Anlaşılan:** calisma.mod alanı + workstyle komutu + open satırı + orchestration §1b
- **Plan:** workstyle.mjs, keel.mjs kaydı, open.mjs, orchestration.md, ADR 0056, test
- **Bitti ölçütü:** workstyle set/get çalışır, open Çalışma satırı basar, testler yeşil
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
