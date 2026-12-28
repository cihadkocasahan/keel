# Talimat defteri

> Kullanıcı talimatlarının niyet kaydı. Ajan işe başlamadan önce her talimatı buraya yazar: söylenen, anlaşılan, plan ve bitti ölçütü (`keel.mjs instruction add`).
> İş bitince kayda sonuç ve kanıt eklenir (`instruction done`). Commit ve CHANGELOG satırı kimliği (`T-YYYYMMDD-NN`) taşır.
> Söylenen alanı kullanıcının sözünün niyet aktarımıdır (kelime kelime alıntı değil); sır, token, parola ve kişisel yol yazılmaz.

## T-20261228-15 · bitti

- **Tarih:** 2026-12-28
- **Söylenen:** skills pack ve PC genelinde SKILL.md Agent Skills uyumluluk duzeltmesi
- **Anlaşılan:** bozuk YAML ve spec disi frontmatter duzeltilecek
- **Plan:** her repoda tek dosya fix commit
- **Bitti ölçütü:** frontmatterlar parse ediliyor ve commit'li
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** PC geneli 915 SKILL.md tarandi: 2 bozuk YAML duzeltildi (maestro ornegi x2), 16 dosyada spec-disi ust duzey alanlar metadata:'ya tasindi. Kalan name!=dir uyusmazliklari skill dizini olmayan baglamlarda (samples/docs cikrim klasorleri, packaging, plugin payload) — spec kurali skill dizinleri icin gecerli, oldugu gibi birakildi. Bir projenin .claude/skills'indeki Claude-Code'a ozgu alanlar (argument-hint, disable-model-invocable, user-invocable) host-islevsel oldugundan korundu.
- **Kanıt:** yamlscan: 915 tarandi 0 bozuk; node checkSkillFrontmatter: spec-alan ihlali kalmadi (name!=dir haric); degisiklikler gitignore'lu samples agaclarinda oldugu icin commit gerektiren tracked dosya yok

## T-20261228-16 · bitti

- **Tarih:** 2026-12-28
- **Söylenen:** plugin skill vs her ne varsa standarda uygun olsun, standartlar değişebilir önlemi de al
- **Anlaşılan:** keel plugin paketini Agent Plugins 1.1.0'a uydur; spec değişimini yakalayan kalıcı denetim ekle
- **Plan:** plugin.json/mcp.json 1.1.0; verify'e plugin-spec handler + R39; ecosystem tarama ipucuna agent-plugins.org
- **Bitti ölçütü:** verify --strict temiz, plugin-spec testleri yeşil, commit atılmış
- **Mod:** tek ajan — tek kapsam
- **Ajan:** devin
- **Sonuç:** plugin.json/mcp.json 1.1.0'a cekildi; verify'e plugin-spec handler + audit.rules R39 eklendi; ecosystemRow ipucuna agent-plugins.org kaynak olarak islendi
- **Kanıt:** commit 225c9b5; verify --strict 0 FAIL 0 WARN; tests/plugin-spec.test.mjs 5/5 PASS
