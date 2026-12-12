# AGENTS.md — {{NAME}}

Bu dosya bu projeye giren **her AI ajanın** ilk okuduğu sözleşmedir. `kit:begin` ile `kit:end` işaretleri arası kitindir; kit yükseltmesi onu yeniler, elle değiştirme. İşaretlerin dışı projenindir.

{{KIT_BLOCK}}

## 7. Proje Bölümü & Skill Referansları

- **Stack:** `{{STACK_DISPLAY}}`
- **Tür:** `{{KIND}}`{{TOP_DIRS_LINE}}
- **Kaynak Kit:** `agent-env-setup` (`node .agents/bin/kit.mjs upgrade --dry-run` ile güncellenir; kit künyedeki `sourceKit` yolundan bulunur)
- **Skill seçimi:** `node .agents/bin/kit.mjs open` proje (`skills/`) ve makinedeki global skill dizinlerini tarar, işe uyanı raporlar. Listede olmayan skill'i varsayma; uyan yoksa `Skill: yok` yaz (ayrıntı: `skills/README.md`).
- Proje özelinde tekrarlayan işler için `skills/<skill>/SKILL.md` ekle; platform dizinlerine köprü: `node .agents/bin/link-skills.mjs`.
- `.agents/project-workflow.json` içindeki ekip ve doğrulama adımlarını işe başlamadan oku.

Stack doğrulaması ({{STACK}}):

```powershell
{{VERIFY_CMDS}}
```
