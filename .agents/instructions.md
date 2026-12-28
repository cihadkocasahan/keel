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

## T-20261228-01 · bitti

- **Tarih:** 2026-12-28
- **Söylenen:** global keel icin update komutu ekle
- **Anlaşılan:** keel update [--tag|--branch|--local|--dry-run] komutu eklenir ve global guncelleme tek komutla yapilir
- **Plan:** scripts/lib/update.mjs, keel.mjs baglantisi, command-bindings, README ve tests/update.test.mjs
- **Bitti ölçütü:** update + command-bindings testleri ve verify --strict 0 FAIL
- **Mod:** tek ajan — 2 bağımsız parça; alt ajan yok, seri [scripts/ | tests/]
- **Ajan:** antigravity
- **Sonuç:** keel update komutu eklendi ve dogrulandi
- **Kanıt:** update + command-bindings 6/6 PASS, verify --strict 0 FAIL
