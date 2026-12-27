# Talimat arşivi — v0.58.0

## T-20261227-01 · bitti

- **Tarih:** 2026-12-27
- **Söylenen:** Keel kurulabilir CLI/harness ve sektore ozel Domain Pack mimarisi
- **Anlaşılan:** 3 koklu harness (thin/attached/--migrate), Domain Pack (pack/deliver/vcs:none/ops-generic) ve harness-architect skill
- **Plan:** harness.mjs, pack.mjs, ops-generic, harness-architect, MCP cwd, testler ve ADR 0053
- **Bitti ölçütü:** harness+pack+bindings testleri ve verify --strict 0 FAIL
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** Kurulu CLI harness (thin/attached/--migrate), Domain Pack (pack/deliver/vcs:none/ops-generic) ve harness-architect skill develop dalina birlestirildi
- **Kanıt:** 5822055 + harness/pack/bindings/chat testleri + verify --strict 0 FAIL

## T-20261227-02 · bitti

- **Tarih:** 2026-12-27
- **Söylenen:** komple ve proje bazli export/import ile etkilesimli/parametreli keel setup
- **Anlaşılan:** backup.mjs (export/import) ve setup.mjs (interaktif/parametreli kurulum + settings.json) ekle
- **Plan:** backup.mjs, setup.mjs, CLI baglantisi, harness settings okuma, dokuman ve testler
- **Bitti ölçütü:** backup-setup + command-bindings testleri ve verify --strict 0 FAIL
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** keel export/import ve setup komutlari eklendi ve dogrulandi
- **Kanıt:** backup-setup + command-bindings 7/7 PASS, verify --strict 0 FAIL

## T-20261227-03 · bitti

- **Tarih:** 2026-12-27
- **Söylenen:** ayni projede farkli istemciler/oturumlar kuyruktan is secsin, biri orkestre edip dagitsin
- **Anlaşılan:** queue claim/assign/release ve oturum bazli done; assign hedef oturumun posta kutusuna mesaj birakir
- **Plan:** queue.mjs claim/assign/release, mail.mjs stateRoot + assign turu, CLI bayraklari, dokuman ve paralel test
- **Bitti ölçütü:** queue-parallel + queue testleri ve verify --strict 0 FAIL
- **Mod:** tek ajan — tek kapsam
- **Ajan:** antigravity
- **Sonuç:** queue claim/assign/release eklendi
- **Kanıt:** queue-parallel + queue 8/8 PASS, verify --strict 0 FAIL
