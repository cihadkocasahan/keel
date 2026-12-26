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
| web | html-core, css-core, frontend-design | .html, .css, .scss, .vue, .svelte |
| webtest | webapp-testing | yalnız seçimle (Python Playwright ister) |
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
