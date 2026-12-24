# AGENTS.md — {{NAME}}

Bu dosya bu projeye giren **her AI ajanın** ilk okuduğu sözleşmedir. `keel:begin` ile `keel:end` işaretleri arası kitindir; Keel yükseltmesi onu yeniler, elle değiştirme. İşaretlerin dışı projenindir.

{{KEEL_BLOCK}}

## 7. Proje Bölümü & Skill Referansları

- **Stack:** `{{STACK_DISPLAY}}`
- **Tür:** `{{KIND}}`{{TOP_DIRS_LINE}}
- **Kaynak Keel:** Keel (`node .agents/bin/keel.mjs upgrade --dry-run` ile güncellenir; Keel künyedeki `sourceKeel` yolundan bulunur)
- **Skill seçimi:** `keel session open` proje (`skills/`) ve makinedeki global skill dizinlerini tarar, işe uyanı raporlar. Listede olmayan skill'i varsayma; uyan yoksa `Skill: yok` yaz (ayrıntı: `skills/README.md`).
- Proje özelinde tekrarlayan işler için `skills/<skill>/SKILL.md` ekle; platform dizinlerine köprü: `node .agents/bin/link-skills.mjs`.
- `.agents/project-workflow.json` içindeki ekip ve doğrulama adımlarını işe başlamadan oku.

Stack doğrulaması ({{STACK}}):

```bash
{{VERIFY_CMDS}}
```
