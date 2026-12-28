# Talimat defteri

> Kullanıcı talimatlarının niyet kaydı. Ajan işe başlamadan önce her talimatı buraya yazar: söylenen, anlaşılan, plan ve bitti ölçütü (`keel.mjs instruction add`).
> İş bitince kayda sonuç ve kanıt eklenir (`instruction done`). Commit ve CHANGELOG satırı kimliği (`T-YYYYMMDD-NN`) taşır.
> Söylenen alanı kullanıcının sözünün niyet aktarımıdır (kelime kelime alıntı değil); sır, token, parola ve kişisel yol yazılmaz.

## T-20261228-17 · bitti

- **Tarih:** 2026-12-28
- **Söylenen:** olur eklenecekse ekle
- **Anlaşılan:** keel setup'a Windows npm kurulumunda PowerShell execution policy algılama ve RemoteSigned önerisi/uygulaması eklensin
- **Plan:** setup.mjs'e psPolicyCheck + applyRemoteSigned; interaktif soru, --ps-policy remote-signed bayrağı, JSON raporlama; test + CHANGELOG
- **Bitti ölçütü:** setup --json psPolicy alanı döner; policy kısıtlıysa uyarı/uygulama çalışır; testler yeşil
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** setup psPolicy: npm shim execution policy RemoteSigned/CurrentUser kontrolu + uygulama
- **Kanıt:** 978da45; tests/backup-setup.test.mjs 3/3; verify --strict 0 FAIL
