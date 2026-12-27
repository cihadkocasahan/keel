<!-- template: adr | schema: adr | üretim: node scripts/keel.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0053 — Kurulu CLI / Harness Çalışma Zamanı (thin ve attached kipleri)

- **Tarih:** 2026-12-28
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Mevcut `lite` ve `full` profilleri Keel motorunu (`.agents/bin/*`, `scripts/lib/*`, çekirdek `skills/*`, şemalar, şablonlar, `.githooks/*`) hedef projenin Git deposuna kopyalar (vendoring). Bu yaklaşım projeyi bağımsız kılsa da iki sorun doğurur: (1) her Keel sürümünde tüm projelerde onlarca dosyalık `upgrade` farkı oluşur, (2) başkasının veya şirketin deposunda `.agents/` ve `CONTEXT.md` gibi dosyalar depoya sokulamaz. Keel'in geliştirme deposuna dokunulmadan, sürümlü bir npm/CLI paketi olarak makineye kurulup hedef projeleri dışarıdan yönetebilmesi gerekir.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Keel çalışma zamanı üç kökü birbirinden ayırır: `engineRoot` (makinede kurulu salt-okunur `keel` paketi), `stateRoot` (`~/.keel/workspaces/<id>/`, `KEEL_STATE_DIR` ile özelleştirilebilir kalıcı süreç deposu) ve `projectRoot` (hedef çalışma alanı). `scripts/lib/harness.mjs` bu üç kökü çözer ve iki yeni kip ekler: varsayılan `thin` (hedefte yalnız `keel.json`, kısa `AGENTS.md`, `CONTEXT.md` ve `docs/` kalır; tüm motor ve süreç kayıtları dışarıdadır) ve `attached` (sıfır-iz; hedefe tek dosya bile yazılmaz). Yönetim komutları `keel attach`, `keel detach`, `keel workspaces`, `keel hook`, `keel pack` (`list`/`init`/`verify`) ve `keel deliver` olarak eklenir. Sektöre özel kurallar çekirdeğe gömülmez; dış `Domain Pack` (`pack.json`, `vcs: "git" | "none"`) olarak yüklenir (`packs/ops-generic/` yerleşik referans, `skills/harness-architect/SKILL.md` üretici akış). `.git/hooks/` altına Git'e girmeyen 3 satırlık köprü kurulur; `keel attach --migrate` eski `lite`/`full` projeleri kayıpsız taşır. Mevcut `lite` ve `full` projeler `stateRoot === projectRoot` davranışı ile kırılmadan çalışmaya devam eder.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
1. **Ayrı bir depo / kopya başlatmak:** İki paralel Keel kod tabanı oluşturur; kural, kapı ve skill düzeltmeleri hızla ayrışır. Seçilmedi.
2. **Yalnız `attached` (sıfır-iz) kipi sunmak:** Sahibi geliştirici olan ürün repolarında `CONTEXT.md`, kısa `AGENTS.md` ve `docs/` (PRD/ADR/spec) ürünle birlikte Git geçmişinde yaşamalıdır; başka makineye klonlandığında ürün kendini anlatabilmelidir. Bu yüzden varsayılan `thin`, harici/şirket depoları için `--mode attached` birlikte sunulur.
3. **Kayıtları kurulu paketin kendi dizininde tutmak:** Paket güncellendiğinde (`npm i -g`) süreç kayıtları silinirdi. Kalıcı veriler `~/.keel/workspaces/<id>/` dizinine ayrıldı.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- **Olumlu:** Hedef projelerde motor kirliliği sıfırlanır; Keel güncellemesi `npm pack` + `npm i -g ./keel-kit-<sürüm>.tgz` ile tek hamlede tüm projelere geçer; dış depolarda sıfır-iz çalışma mümkün olur; `mcp/keel-server.mjs` opsiyonel `cwd` ve `keel_workspaces`/`keel_workspace_info` araçlarıyla her ajana bağlam sunar.
- **Olumsuz / Dikkat:** CI veya başka makinede `keel` CLI'ın kurulu olması gerekir (ESLint/Terraform modeli). Eski projeler için `--migrate` adımı `--dry-run` ile önizlenmeli ve temiz çalışma ağacında çalıştırılmalıdır.
- **Geri dönüş maliyeti:** Düşük. Eski `lite`/`full` profilleri aynen korunur; `keel detach` hook'ları ve kaydı temizler, state verisini varsayılan olarak saklar.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
ADR-0016, ADR-0021, ADR-0023, ADR-0038
<!-- @end -->
