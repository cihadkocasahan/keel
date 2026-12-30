# Yetenekler (skills/)

Bu klasör projenin yetenek (skill) kaynağıdır. Platform dizinleri (`.agents/skills`, `.claude/skills`, `.kiro/skills`) kopya değil, buraya bağlantıdır: `node scripts/link-skills.mjs`.

## Seçim

`keel session open` buradaki ve platform dizinlerindeki `SKILL.md` dosyalarının `description` satırlarını okur, işe ve stack'e uyanı raporlar. Uyan skill yoksa rapor `Skill: yok` der. Bu durumda:

1. Skill varmış gibi davranma, başka projeden skill adı uydurma.
2. İş tek seferlikse `AGENTS.md` komutları ve stack'in resmî araçlarıyla ilerle; raporda `Skill: yok` yaz. Tekrar eden bir betikse skill değil araç: `node scripts/keel.mjs toolbox new <ad>` (`skills/arac-disiplini/SKILL.md`).
3. İş bu projede tekrarlanacaksa aşağıdaki iskeletle `skills/<ad>/SKILL.md` ekle (en fazla 2–4 proje skill'i) ve `node scripts/keel.mjs verify` çalıştır.

## İskelet

```markdown
---
name: <ad>
description: "<ne zaman kullanılır ve ne üretir; 30–500 karakter, seçim anında görünen tek metin>"
---

# <Başlık>

## 1. Ne zaman kullanılır
## 2. Adımlar
## 3. Doğrulama (komut → beklenen sonuç)
## 4. Yapma
```

`name` ve `description` zorunludur; `description` çift tırnak içindeyse içinde kaçışsız `"` olamaz.

## Stack paketleri

Dil ve teknoloji skill'leri paket olarak gelir. Lite proje yalnız künyedeki (`agent.config.json` → `skillPacks`) paketlerin skill'lerini alır; full proje hepsini. `init` paketleri projedeki dosyalardan algılar (`--packs auto,webtest` ya da `--packs rust,sql` ile değişir). Sonradan: `node scripts/keel.mjs packs` (`--add`, `--remove`, `--set`), sonra `node scripts/keel.mjs upgrade` dosyaları yazar. Paket skill'leri Keel malıdır; projeye özgü kural için `skill-uretici` ile türev üret, paket dosyasını elle değiştirme.

| Paket | Skill'ler | Algılama |
|---|---|---|
| base | markdown-docs, json-yaml, release-boyut, komut-ciktisi-ayristirma, sistematik-hata-ayiklama, test-gudumlu-gelistirme, kod-incelemesi, guvenlik-sikilastirma, api-tasarimi, sistem-analiz, ortam-kurulum | her projede |
| rust | rust-core, rust-testing, rust-api, rust-db, rust-pro-coder | Cargo.toml |
| ts | typescript-core, javascript-core | package.json + TypeScript |
| js | javascript-core | package.json ya da .js, TypeScript yok |
| react | react-ui | react, next, preact bağımlılığı |
| web | html-core, css-core, frontend-design, arayuz-metni | .html, .css, .scss, .vue, .svelte |
| webtest | webapp-testing | yalnız seçimle (Python Playwright ister) |
| saas | saas-urun-akislari | yalnız seçimle (çok müşterili ürün) |
| py | python-core | pyproject.toml, requirements.txt |
| go | go-core | go.mod |
| flutter | flutter-core | pubspec.yaml |
| kotlin | kotlin-android | *.kt, *.kts |
| swift | swift-ios | *.swift |

| sql | sql-core | .sql |
| shell | shell-bash | .sh |
| powershell | powershell-core | .ps1, .psm1 |
| docker | docker-core | Dockerfile, compose dosyası |

frontend-design ve webapp-testing Anthropic'in herkese açık skill deposundan değiştirilmeden alınmıştır (Apache 2.0); kaynak ve lisans her birinin klasöründe NOTICE.md ve LICENSE.txt dosyalarındadır. sistematik-hata-ayiklama (obra/superpowers) ile test-gudumlu-gelistirme, kod-incelemesi, guvenlik-sikilastirma, api-tasarimi (addyosmani/agent-skills) popüler topluluk repolarından Türkçeye uyarlanmıştır (MIT); kaynak ve lisans yine NOTICE.md + LICENSE.txt içindedir.

## Dış kaynaklar

Skill ihtiyacı çıkınca önce buraya bak: standart ve hazır örnek için resmî kaynaklar, içerik için topluluk depoları, yerel envanter için `local-skill-scout`. Dışarıdan alınan skill/plugin `node scripts/keel.mjs capability scan <klasör>` ile taranır ve `capability add --source resmi|topluluk --url --version --license --by user` ile kaydedilir; içeriği okunmadan alınmaz.

| Kaynak | Ne için |
|---|---|
| https://agentskills.io/home | Agent Skills'e genel bakış |
| https://agentskills.io/specification | Agent Skills açık standardı (SKILL.md, frontmatter, `compatibility`) |
| https://agentskills.io/clients | Hangi ajan/ürünlerin skill formatını desteklediği |
| https://agentskills.io/client-implementation/adding-skills-support | Bir ajana skill desteği ekleme rehberi (platform-adapter için) |
| https://agentskills.io/skill-creation/quickstart | İlk skill'in elden geçişi |
| https://agentskills.io/skill-creation/best-practices | Skill yazımında iyi/kötü örnekler |
| https://agentskills.io/skill-creation/optimizing-descriptions | `description`'ın tetiklenme güvenilirliği |
| https://agentskills.io/skill-creation/evaluating-skills | Skill çıktısını ölçen eval döngüsü |
| https://agentskills.io/skill-creation/using-scripts | `scripts/` dizini, tek seferlik komutlar (uvx/npx/…), ajan dostu betik arayüzü |
| https://agent-plugins.org/specification | Agent Plugins 1.1.0: plugin.json, mcp.json, hooks.json manifestleri |
| https://github.com/anthropics/skills | Anthropic'in resmî skill deposu |
| https://github.com/obra/superpowers | Topluluk skill koleksiyonu (MIT) |
| https://github.com/addyosmani/agent-skills | Topluluk skill koleksiyonu (MIT) |
| yerel mağazalar | Bu makinedeki editör/ajan skill dizinleri — `local-skill-scout` |
