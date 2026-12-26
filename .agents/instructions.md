# Talimat defteri

> Kullanıcı talimatlarının niyet kaydı. Ajan işe başlamadan önce her talimatı buraya yazar: söylenen, anlaşılan, plan ve bitti ölçütü (`keel.mjs instruction add`).
> İş bitince kayda sonuç ve kanıt eklenir (`instruction done`). Commit ve CHANGELOG satırı kimliği (`T-YYYYMMDD-NN`) taşır.
> Söylenen alanı kullanıcının sözünün niyet aktarımıdır (kelime kelime alıntı değil); sır, token, parola ve kişisel yol yazılmaz.

## T-20261226-03 · bitti

- **Tarih:** 2026-12-26
- **Söylenen:** ortam-kurulum keel base pack'e eklensin, script adlari Ingilizce olsun
- **Anlaşılan:** payload base listesi + skills.rules + script rename
- **Plan:** skill kopyala, rules/schema guncelle, verify, commit
- **Bitti ölçütü:** verify 0 FAIL ve commit'li
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** ortam-kurulum base'e eklendi, 29 script adi Ingilizce, verify 0/0
- **Kanıt:** commit f4aa49e + 600cff1; skill-packs 3b7c882 smoke 61/61

## T-20261226-04 · bitti

- **Tarih:** 2026-12-26
- **Söylenen:** tum skillerde script adlari ve komutlar Ingilizce olsun
- **Anlaşılan:** keel skill'lerinde de canonical EN + TR alias
- **Plan:** env.py/analyze.mjs cevir + SKILL.md senkron + verify
- **Bitti ölçütü:** verify 0 FAIL ve commit'li
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** keel skill CLI Ingilizce+alias, verify 0/0
- **Kanıt:** commit asagida

## T-20261226-05 · bitti

- **Tarih:** 2026-12-26
- **Söylenen:** skill scriptleri Node .mjs olmali
- **Anlaşılan:** env.py'yi env.mjs'e port et, TR alias koru
- **Plan:** env.mjs yaz + SKILL.md senkron + verify + commit
- **Bitti ölçütü:** verify 0 FAIL ve env.mjs smoke gecti
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** env.mjs port tamam, verify 0/0, smoke mantigi canli gecti
- **Kanıt:** commit c0600a2

## T-20261226-06 · bitti

- **Tarih:** 2026-12-26
- **Söylenen:** yalit.mjs gibi turkceleri revize edelim, her sey eng olsun testler dahil, talimatlarda ve keel projelerinde de yazsin, veri dosyalari migration ile
- **Anlaşılan:** Keel kokundeki Turkce scripts/lib ve tests dosya adlarini Ingilizceye cevir, veri dosya yollarini (talimatlar/dersler/arsiv/sohbet) migration ile Ingilizceye tasi, Keel ve proje talimatlarina kod/test/dosya/klasor adlari Ingilizce kuralini ekle
- **Plan:** Haritalama -> scripts/lib + tests yeniden adlandirma ve import guncelleme -> veri yollari + migration -> talimatlar + payload -> test + verify + alignment-test
- **Bitti ölçütü:** verify 0 FAIL, testler yesil, alignment-test TAMAM, Turkce kod/test dosyasi kalmadi
- **Mod:** tek ajan — tek kapsam
- **Oturum:** ember-wren-6843
- **Sonuç:** Renamed 20 scripts/lib modules, 24 test files, and 6 data paths to English; added migrations/0.55.0.mjs and updated R4 instructions in Keel and project templates
- **Kanıt:** verify --strict 0 FAIL/0 WARN, alignment-test TAMAM, mcp-smoke TAMAM, topology 12/12, init-full 3/3, 15 renamed unit suites 70/70

## T-20261226-07 · bitti

- **Tarih:** 2026-12-26
- **Söylenen:** yedek aliyorsun ama sisme yapar, ne zaman sileceksin plan talimat ekle
- **Anlaşılan:** upgrade.mjs icinde el degmemis retire dosyalarini arsivlemeden sil, .agentwork/archive icin son 3 yukseltme saklama + otomatik budama ekle, keel-upgrade/workspace talimatlarini ve testleri guncelle
- **Plan:** upgrade.mjs (retire + pruneUpgradeArchives) -> workspace.mjs + keel-upgrade SKILL.md -> tests/upgrade.test.mjs -> step run + verify + checkpoint
- **Bitti ölçütü:** upgrade.test.mjs + verify --strict 0 FAIL + checkpoint TAMAM
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** Skipped archiving unmodified retired Keel files and added automatic retention pruning (keep last 3) for .agentwork/archive in upgrade.mjs; updated workspace.mjs, keel-upgrade SKILL.md, and tests
- **Kanıt:** tests/upgrade.test.mjs 10/10 PASS (step run green), verify --strict 0 FAIL

## T-20261226-08 · bitti

- **Tarih:** 2026-12-26
- **Söylenen:** v0.55.0 surumune devam, pilot projede dene
- **Anlaşılan:** v0.55.0 surumunu hazirla (bagimsiz inceleme, Linux testi, VERSION/package/CHANGELOG 0.55.0), pilot full proje uzerinde upgrade + migrations/0.55.0.mjs dogrula ve sprint close ile v0.55.0 cikar
- **Plan:** Onay + inceleme + Linux -> 0.55.0 hazirlik -> pilot proje upgrade -> sprint close --tag v0.55.0
- **Bitti ölçütü:** v0.55.0 etiketli, verify 0 FAIL, pilot full proje 0.55.0 upgrade temiz
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** Prepared v0.55.0 with independent review, Linux Docker run, and verified 0.53.0 -> 0.55.0 upgrade with migrations/0.55.0.mjs on pilot full project (90 changes, 0 manual, 6 old archives pruned, verify 0 FAIL/0 WARN)
- **Kanıt:** verify --strict 0 FAIL/0 WARN, alignment-test TAMAM, linux 32/32 + 2/2 PASS, independent review PASS WITH NOTES, pilot full project upgrade 0 FAIL
