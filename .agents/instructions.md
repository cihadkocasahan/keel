# Talimat defteri

> Kullanıcı talimatlarının niyet kaydı. Ajan işe başlamadan önce her talimatı buraya yazar: söylenen, anlaşılan, plan ve bitti ölçütü (`keel.mjs instruction add`).
> İş bitince kayda sonuç ve kanıt eklenir (`instruction done`). Commit ve CHANGELOG satırı kimliği (`T-YYYYMMDD-NN`) taşır.
> Söylenen alanı kullanıcının sözünün niyet aktarımıdır (kelime kelime alıntı değil); sır, token, parola ve kişisel yol yazılmaz.

## T-20261226-09 · açık

- **Tarih:** 2026-12-26
- **Söylenen:** keel'e proaktif yonlendirme eksenleri eklensin (is degerlendirmesi, oneri etiketleri)
- **Anlaşılan:** yeni skill is-degerlendirmesi + orkestrasyon kayitlari; advisory blok, onay kapisi degil
- **Plan:** new-skill ile uret, icerigi doldur, keel-akis+AGENTS.md+skills.rules isle, verify yesil
- **Bitti ölçütü:** verify 0 FAIL ve skill acilis raporunda gorunur
- **Mod:** tek ajan — tek kapsam

## T-20261228-03 · açık

- **Tarih:** 2026-12-28
- **Söylenen:** step check thin profili tanimiyor; 19 thin projede close kapisi kirmizi
- **Anlaşılan:** step.mjs profil kontrolune thin/attached destegi; karari workspace state veya keel.json'dan oku
- **Plan:** step.mjs + profile.mjs incele, failing test, fix, testler
- **Bitti ölçütü:** thin profilli projede step check profil satiri cikmaz; npm test yesil
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin

## T-20261228-04 · açık

- **Tarih:** 2026-12-28
- **Söylenen:** Harici thin projede bulunan keel hatalari: capability decide onceki karari eziyor, step apply mod kapilarini thin state'e isleyemiyor, findBlock attribute'lu keel:begin tanimiyor
- **Anlaşılan:** Uc ince duzeltme: capability karar korumasi, mod cozumunun motor fallback'i, blok isareti regex'i; hepsi testli
- **Plan:** capability.mjs + mode.mjs + block.mjs + conform.mjs duzeltmeleri ve block/mode/capability testleri (yapildi)
- **Bitti ölçütü:** npm test yesil; thin projede adopt/upgrade/capability/step apply dogru calisir
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
