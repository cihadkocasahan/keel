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

## T-20261228-02 · bitti

- **Tarih:** 2026-12-28
- **Söylenen:** committer korumasina yeni ekip uyesi ekleme izni, ajanlar ekleyemesin veya kendilerini eklemek isterse sorsun
- **Anlaşılan:** committer.mjs ve keel.mjs icinde members listesi (--add-member, --remove-member, --list-members); ekleme/cikarma yalniz kullanici onayli (--by), ajan kimlikleri reddedilir
- **Plan:** committer.mjs + keel.mjs + committer.test.mjs + docs/calisma-duzeni.md
- **Bitti ölçütü:** committer.test.mjs 14/14, verify 0 FAIL, step secrets TEMIZ
- **Mod:** tek ajan — tek kapsam
- **Ajan:** antigravity
- **Sonuç:** committer.mjs/keel.mjs/docs/tests icinde members allowlist eklendi (dd5a04a)
- **Kanıt:** committer.test.mjs 14/14 pass, verify --strict 0 FAIL 0 WARN, step secrets TEMIZ
