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
