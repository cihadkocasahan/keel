# Talimat arşivi — v0.62.0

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
