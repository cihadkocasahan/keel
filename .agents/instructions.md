# Talimat defteri

> Kullanıcı talimatlarının niyet kaydı. Ajan işe başlamadan önce her talimatı buraya yazar: söylenen, anlaşılan, plan ve bitti ölçütü (`keel.mjs instruction add`).
> İş bitince kayda sonuç ve kanıt eklenir (`instruction done`). Commit ve CHANGELOG satırı kimliği (`T-YYYYMMDD-NN`) taşır.
> Söylenen alanı kullanıcının sözünün niyet aktarımıdır (kelime kelime alıntı değil); sır, token, parola ve kişisel yol yazılmaz.

## T-20261231-19 · bitti

- **Tarih:** 2026-12-31
- **Söylenen:** gerçek kurulumu dene, suzekv2'de bir iş yap; kapı gereksiz durdurursa Keel'de düzelt
- **Anlaşılan:** gerçek işte çıkan Keel hataları: bağlı projede oturum kapanmıyor, open yanlış komut öneriyor
- **Plan:** doc-check motor dosyalarını tanısın, open hizası ve komut adı
- **Bitti ölçütü:** gerçek projede keel close biter, testler geçer
- **Mod:** tek ajan — tek kapsam
- **Ajan:** claude-code
- **Sohbet:** ec210301 · 2026-12-31 19:31
- **Sonuç:** bağlı projede close biter, open doğru sürümü ve komutu yazar
- **Kanıt:** tests/harness.test.mjs gerçek kullanım; gerçek bir attached projede KAPAT: TAMAM

## T-20261231-20 · bitti

- **Tarih:** 2026-12-31
- **Söylenen:** v0.64.1'i çıkar
- **Anlaşılan:** Q-130 düzeltmesi yama sürümü olarak çıkar, kurulur, temiz projeler yenilenir
- **Plan:** inceleme, CI, sprint close 025, push, kurulum, upgrade
- **Bitti ölçütü:** etiket iki depoda, CI yeşil, temiz projeler 0.64.1
- **Mod:** tek ajan — tek kapsam
- **Ajan:** claude-code
- **Sohbet:** ec210301 · 2026-12-31 19:46
- **Sonuç:** v0.64.1 hazırlandı, inceleme bulguları düzeltildi; etiket ve kurulum sprint kapanışında
- **Kanıt:** docs/sprint-025.md; tests/harness.test.mjs
