<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0032 — Rename the kit to Keel

- **Tarih:** 2026-12-17
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Kitin adı depo adıyla aynıydı (`agent-env-setup`): ne yaptığını anlatmıyor, komut olarak uzun ve paylaşıma uygun değildi. Kullanıcı (2026-12-17) `Keel` adını seçti (gemiyi düz tutan omurga: kitin işi ajanların ve projelerin hizada kalması). Eski ad makinede kayıtlı: `AGENT_KIT_DIR` ortam değişkeni, `%APPDATA%\agent-env-setup\config.json`, `~/.agent-env-setup`, kabuk profilindeki blok; 13 projenin künyesinde `sourceKit` eski klasör yolunu gösteriyor ve lite projeler kitin bir kopyasını `.agents/bin` altında taşıdığı için yükseltilene kadar eski adları okuyor. npm'de `keel` adı başkasına ait, `keel-kit` boş.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Kitin adı **Keel** olur; eski adlar bir geçiş dönemi boyunca hem yazılır hem okunur.

- **Ad ve paket:** ürün adı Keel; npm paketi `keel-kit`; komutlar `keel` (yeni), `kit` ve `agent-env-setup` (eski, geriye uyum); MCP sunucusu `keel`; künye `name: Keel`, `slug: keel`. Gitea deposu `keel`, kit klasörü `D:\projects\keel` (kullanıcı taşır).
- **Bulma sırası:** künyedeki `sourceKit`, `sourceKits`, `KEEL_KIT_DIR`, eski `AGENT_KIT_DIR`, yapılandırma (`keel/config.json`, yoksa eski `agent-env-setup/config.json`), `~/.keel`, eski `~/.agent-env-setup`. Yapılandırma yolu `KEEL_KIT_CONFIG` (eski `AGENT_KIT_CONFIG`) ile değişir.
- **Kurulum:** `install` `KEEL_KIT_DIR` ve `AGENT_KIT_DIR`'i birlikte yazar, yapılandırmayı yeni ve eski adla aynı içerikle yazar, kabuk bloğunu `# >>> keel >>>` işaretiyle yazar (eski işaretli bloğu siler), Linux/macOS'ta `keel` ve `kit` komutlarını kurar. `uninstall` ikisini de kaldırır. Böylece eski kit kopyasını taşıyan projeler yükseltilmeden de kiti bulur.
- **Bilinçli olarak eski kalanlar:** mem0 `user_id` (`agent-env-setup`; değişirse eski bellek kayıtları kopar) ve tarih kayıtları (CHANGELOG, CONTEXT, ADR, handoff, araştırma raporları, test fikstürleri).
- **Projeler:** göç gerekmez; bir sonraki `upgrade` yeni kitin yolunu `sourceKit`'e yazar, eski yol `sourceKits` listesinde kalır.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **Ani geçiş (yalnız yeni adlar):** eski kit kopyalı projeler `AGENT_KIT_DIR` ve eski yapılandırmayı aradığı için kiti bulamaz; 13 projenin hepsi aynı anda yükseltilmek zorunda kalırdı.
- **npm'de `keel`:** başkasına ait. Kapsamlı ad (`@<kullanıcı>/keel`) yayım kararıyla birlikte değerlendirilebilir.
- **mem0 `user_id`'yi de değiştirmek:** eski bellek kayıtları ayrı kimlikte kalır; bilinçli olarak eski ad korunur.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Olumlu: kısa ve anlamlı ad (`keel open`, `keel upgrade`); eski kurulum ve projeler kırılmadan geçer.
- Olumsuz: geçiş süresince iki ortam değişkeni ve iki yapılandırma dosyası vardır. Klasör taşındıktan sonra `install` yeni yoldan yeniden koşulmalı; Claude Code/Codex klasör yoluna bağlı proje kayıtlarını (güven, oturum geçmişi, proje belleği) yeni klasör için yeniden oluşturur.
- Geri dönüş: eski adlar hâlâ okunduğu için eski klasöre ve kayda dönmek çalışır. Eski adlar, bütün projeler Keel sürümüne yükseldikten sonra ayrı bir kararla kaldırılır.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
ADR-0021
<!-- @end -->
