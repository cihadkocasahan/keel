<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs fill adr --out docs/adr/NNNN-slug.md -->
# ADR 0022 — Stack skill paketleri: dil ve teknoloji skill'leri projeye seçimle gider

- **Tarih:** 2026-12-12
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Kitte dile özgü skill olarak yalnız Rust vardı (`rust-core`, `rust-api`, `rust-db`, `rust-testing`, `rust-pro-coder`) ve bunlar lite projelere hiç gitmiyordu; full projede tüm `skills/` kopyalandığı için Rust skill'leri Python projesine de iniyordu. Kullanıcı Rust, Python, TypeScript, JavaScript, CSS, HTML, Markdown, Delphi (Awesome-Delphi-AI listesinden yararlanarak), Pascal ve Go desteği, çok kullanılan diğer temeller ve uygun olanlar için Anthropic'in herkese açık skill'lerini istedi.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Dil ve teknoloji skill'leri pakettir. Paket → skill eşlemesi `payload/payload.json` → `lite.packs`; paket adları ve tespit kuralı `scripts/lib/packs.mjs` (projede `.agents/bin/lib/packs.mjs`). Paketler: base (markdown-docs, json-yaml; her projede), rust, ts, js, react, web (html-core, css-core, frontend-design), webtest (webapp-testing; yalnız seçimle), py, go, delphi, pascal, sql, shell, powershell, docker. Lite proje künyedeki `skillPacks` paketlerinin `skills/<ad>/` klasörlerini kit malı olarak alır, kilide girer, `upgrade` günceller ve paketten çıkanı siler. `init` paketleri dosyalardan algılar (`--packs auto|a,b`, `auto,webtest` gibi ekleme). Sonradan `kit.mjs packs [--add] [--remove] [--set]` künyeyi değiştirir, dosyaları `upgrade` yazar; `--remove` ile çıkarılan paket `skillPacksSkip`'e yazılır ve önerilmez. Künyesinde seçim olmayan eski projede `upgrade` algılananı künyeye yazar. Projede aynı adla kendi skill'i varsa paket o klasöre dokunmaz, `[manual]` not düşer. `conform` algılanıp seçilmemiş paketi `paket` bulgusu olarak verir. Full proje tüm skill'leri taşımaya devam eder. Yeni skill'ler kitin biçiminde ve Türkçe yazıldı; Delphi ve Pascal kaynakları Awesome-Delphi-AI listesindeki kodlama köprüleri, analiz, LSP, test ve skill setlerini anar. frontend-design ve webapp-testing anthropics/skills deposundan (c82f95bc, Apache 2.0) değiştirilmeden alındı; LICENSE.txt ve NOTICE.md klasörlerinde, lite kopya bayt bayt aynıdır. Rust skill'lerindeki kit içi başvurular (`templates/`, persona, ekip) `@profile:full` bölümüne alındı.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- Tüm skill'leri her projeye koymak: lite proje şişer, `open` yanlış dildeki skill'i önerebilir, ajan bağlamı dolar.
- Paketleri kitte bırakıp projeden kit yoluyla okumak: proje kitsiz başka bilgisayarda çalışmaz, araçların skill klasörü projede olmalı.
- Anthropic skill'lerini Türkçeye çevirip uyarlamak: lisans uyarlama notu ister ve kaynak güncellemesi zorlaşır; değiştirmeden almak ve kendi skill'lerini yazmak daha temiz.
- Git, .NET ve MCP için paket: git işleri `dal-stratejisi` ve `checkpoint-commit`'te, .NET istenmedi, mcp-builder aday olarak not edildi.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Eski lite projeler bir sonraki `upgrade`'de base ve algılanan paketleri alır; plan `[paket]` satırıyla gösterir.
- Paket skill'i kit malıdır; projeye özgü kural için `skill-uretici` ile türev üretilir.
- Yeni paket eklemek: skill'i yaz, `lite.packs`'e ve `PACKS` listesine ekle, `skills.rules` satırı; `tests/packs.test.mjs` iki listenin aynı olduğunu denetler.
- webapp-testing Python Playwright ister; kit kurmaz, kurulum kullanıcıya sorulur.
<!-- @end -->
