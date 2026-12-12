# Yetenekler (skills/)

Bu klasör projenin yetenek (skill) kaynağıdır. Platform dizinleri (`.agents/skills`, `.claude/skills`, `.kiro/skills`) kopya değil, buraya bağlantıdır: `node scripts/link-skills.mjs`.

## Seçim

`node scripts/kit.mjs open` buradaki ve platform dizinlerindeki `SKILL.md` dosyalarının `description` satırlarını okur, işe ve stack'e uyanı raporlar. Uyan skill yoksa rapor `Skill: yok` der. Bu durumda:

1. Skill varmış gibi davranma, başka projeden skill adı uydurma.
2. İş tek seferlikse `AGENTS.md` komutları ve stack'in resmî araçlarıyla ilerle; raporda `Skill: yok` yaz.
3. İş bu projede tekrarlanacaksa aşağıdaki iskeletle `skills/<ad>/SKILL.md` ekle (en fazla 2–4 proje skill'i) ve `node scripts/kit.mjs verify` çalıştır.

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
