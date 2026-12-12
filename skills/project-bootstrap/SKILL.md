---
name: project-bootstrap
description: "Yeni bir projeyi kurmak veya mevcut/eski bir projeyi agentic harness standardina hizalamak icin kullanilir; agent-env-setup BOOTSTRAP.md rehberini calistirir, once 4 soruyu sorar, dis klasore lite kurulum veya kayipsiz hizalama yapar."
version: 0.1.0
updated: 2026-12-04
based_on: session-bootstrap, session-openup
---

# Project Bootstrap — Kurulum ve Hizalama

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Yeni bir proje veya çalışma klasörü açılırken ("bu projeyi bootstrap et / kur")
- Mevcut veya eski bir proje standarda geçirilirken ("bu projeyi hizala / revize et")
- Kullanıcı `BOOTSTRAP.md` veya `agent-env-setup` referansı verdiğinde
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Kit kökü: `$env:AGENT_KIT_DIR\BOOTSTRAP.md` (varsayılan: `$env:USERPROFILE\.agent-env-setup\BOOTSTRAP.md`)
- Hedef klasör yolu ve (varsa) mevcut `Cargo.toml` / `package.json` / `AGENTS.md` / `CONTEXT.md`
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Önce kullanıcıya 4 soruyu sor (zaten cevaplandıysa tekrarlama): proje adı/amacı, hedef dış klasör, profil (`lite` önerilen / `full`), stack (`rust`/`ts`/`py`/`generic`) ve `git init`.
2. **Yeni veya boş dış klasör (Mod A/B):** `node scripts/kit.mjs init "<Ad>" --path "<Klasor>" --profile lite --stack <stack> [--git] --non-interactive` çalıştır. Kit reposu içine gerçek proje açma.
3. **Kitle kurulmuş proje (Mod D — Yükseltme, `agent.config.json` var):** Projede `node .agents/bin/kit.mjs upgrade --dry-run` (eski düzende bu komut yoksa kit kökünden `node <kit>/scripts/kit.mjs upgrade "<Klasor>" --dry-run`); kilit yoksa komut kendisi `adopt` yapar. Planı oku, sonra `--dry-run` olmadan uygula. Her `[manual]` satırını çöz: `.kit-new` dosyasını eldeki dosyayla birleştir ve sil; `AGENTS.md.kit-old` varsa projeye özgü satırları proje bölümüne taşı ve sil. `verify` ile bitir, yükseltmeyi ayrı commit at. Kullanıcıya komut çalıştırtma; sonucu (sürüm, değişiklik ve manual sayısı) kısa raporla.
4. **Kitle kurulmamış mevcut proje (Mod C — Hizalama):** Önce `node scripts/kit.mjs align "<Klasor>" --dry-run` ile salt-okunur rapor çıkar, sonra `--apply` (gerekirse `--normalize-branches` ile `main` → `master` + `develop`) ile kayıpsız kurulum yap. Eski `CONTEXT.md` >60 satırsa tarihçeyi `docs/handoffs/`'a arşivle; eski `CLAUDE.md`/`.cursorrules` kurallarını kopyalamadan `AGENTS.md` + `.agents/adapters/`'a taşı.
5. Makinedeki global dil/stack skill'lerini kopyalamadan `AGENTS.md` tetikleme tablosuna bağla; kendi runtime adaptörünü `.agents/adapters/<runtime>.md`'ye kaydet.
6. `node scripts/kit.mjs context open --compact` ve `node scripts/kit.mjs verify --compact` (`0 FAIL`) çalıştırıp gerekirse yeni workspace'e devir talimatını ver.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Hizalı/kurulu harness (`AGENTS.md`, `CONTEXT.md`, `.agents/claims.md`, `.agents/adapters/`, `.githooks/pre-commit`)
- Yeşil `node scripts/kit.mjs verify --compact` çıktısı (`0 FAIL`) ve gerekiyorsa Workspace Devir Talimatı
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Önce 4 soru soruldu ve kit dışına kuruldu
- [ ] Mevcut kod, `CONTEXT.md` tarihçesi veya özel `core.hooksPath` ezilmedi
- [ ] `CONTEXT.md` <= 60 satır, `AGENTS.md` <= 160 satır
- [ ] `node scripts/kit.mjs verify --compact` `0 FAIL` döndü
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- `agent-env-setup\projects\` içine gerçek proje açmak
- Eski `CONTEXT.md`/`AGENTS.md`/özel hook'ları silip ezmek
- Global dil/stack skill'lerini proje içine kopyalamak
<!-- @end -->
