# Talimat defteri

> Kullanıcı talimatlarının niyet kaydı. Ajan işe başlamadan önce her talimatı buraya yazar: söylenen, anlaşılan, plan ve bitti ölçütü (`keel.mjs instruction add`).
> İş bitince kayda sonuç ve kanıt eklenir (`instruction done`). Commit ve CHANGELOG satırı kimliği (`T-YYYYMMDD-NN`) taşır.
> Söylenen alanı kullanıcının sözünün niyet aktarımıdır (kelime kelime alıntı değil); sır, token, parola ve kişisel yol yazılmaz.

## T-20261228-13 · bitti

- **Tarih:** 2026-12-28
- **Söylenen:** chatHooks ayari olu kod, hook flaşlari icin opt-out gerek
- **Anlaşılan:** setup chatHooks yaziyor ama hicbir kod okumuyor; false ise sohbet hook'lari kurulmamali
- **Plan:** chatHooksEnabled() harness'e, ensureChatHooks strip yolu, normalizeAgentHookFiles chatOff, test
- **Bitti ölçütü:** tools.test 8/8, kapali ayarda hook'lar sokuluyor
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** chatHooks opt-in oldu: setup yalniz acikken sohbet hook'larini yazar, false'ta mevcut kayitlari soker; kod tarafi config'i okuyor
- **Kanıt:** Q-095: tests/tools.test 8/8 + topology.test guncellendi, commit'ler github+origin'de, verify 0 FAIL

## T-20261228-14 · bitti

- **Tarih:** 2026-12-28
- **Söylenen:** sohbet hook'u docs/chats'a doldurulacak iskeleti birakip diger oturumlarin verify/close kapilarini blokluyor; iskelet yalniz save/close sirasinda olusmali
- **Anlaşılan:** chat hook/export artik ozet iskeleti acmaz, yalniz dokum yazar; iskelet chat save/close'da olusur ve ayni akista doldurulur; ozet konumu profile gore docs/chats (normal) veya .agentwork/chats (thin/attached)
- **Plan:** chat.mjs: summary:false hook'ta, summaryDirFor/allSummaries, pendingMessages '(ozet yok)', chatProblems untracked-draft suzgeci korunur; testler + SKILL.md + CHANGELOG
- **Bitti ölçütü:** chat.test+close.test yesil, step run kanitli, commit'li
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** chat hook/export artik ozet iskeleti acmaz yalniz dokum yazar; iskelet chat save/close'da ayni akista olusur; ozet konumu profile gore docs/chats veya .agentwork/chats
- **Kanıt:** Q-097: chat.test 15/15 + close.test 1/1, step run kanitli, commit 1dc5195+ccfdc38, v0.60.0'da arsivlendi
