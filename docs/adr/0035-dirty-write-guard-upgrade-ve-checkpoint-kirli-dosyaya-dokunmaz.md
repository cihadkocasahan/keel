<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0035 — Dirty-write guard: upgrade ve checkpoint kirli dosyaya dokunmaz

- **Tarih:** 2026-12-22
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
İki ayrı yerde commit'lenmemiş iş, başka bir işlemin yazmasıyla sessizce kaybolabiliyordu:

- **Upgrade:** `kit.mjs upgrade`/`adopt` planın yazacağı, sileceği ya da `AGENTS.md` bloğunu güncelleyeceği dosyaların git'te kirli olup olmadığına bakmıyordu. 2026-12-17'de iki projede başka işin commit'siz `AGENTS.md`/`CONTEXT.md`/`SKILL.md` değişiklikleri yükseltmeyle yedeksiz ezildi (`replace` dışı aksiyonlar — `update`, `block`, `retire` — arşivlemiyordu ya da göçler önce yazıyordu). Tek savunma satır sonu `git status`'un genel bir uyarısıydı; dosya bazlı değildi ve durdurmuyordu.
- **Checkpoint:** `--files` ile seçici commit'te `verify --strict` tüm depoyu ölçüyordu. Seçilmeyen, bu işle ilgisiz kirli bir dosyadaki FAIL/WARN, seçici commit'i durduruyordu (ör. proje-k'de R38 i18n bulgusu).
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
İki kapı da "yalnız kendi işine ait olanı ölç/yaz" ilkesine bağlandı.

1. **Upgrade kirli-dosya bekçisi:** `planUpgrade` yazma hedeflerini (tüm `actions` yolları; `.kit-new` artıkları hariç) `git status --porcelain` ile kesiştirir ve `plan.dirtyWrite`'a yazar; plan çıktısında `[kirli]` satırı olarak görünür. `applyUpgrade` `dirtyWrite` boş değilse ve `--allow-dirty` verilmediyse hiçbir dosyaya dokunmadan çıkış 2 ile durur. `--allow-dirty` verilirse her kirli dosyanın yükseltme **öncesi** hali `<arşiv>/oncesi/<yol>` altına kopyalanır — göçler ve `replace`/`retire`'ın kendi arşivi göç sonrası içeriği yakalayabileceğinden tek noktadan, yazımdan önce alınır. Kapsam dışı: `agent.config.json`, `kit.lock.json`, `INDEX.md` (kit defteri/üretilmiş dosya) ve göçlerin beyan edemediği yazıları (göçler `ctx.archive` ile kendi arşivini tutar). Git deposu olmayan ya da git'i okunamayan hedefte bekçi sessizdir.
2. **Checkpoint seçici verify:** `--files`/`--files-from` ile yapılan commit'te `verify` süreç içinde koşup bulguları `scopeFindings` ile seçilen dosya kümesine indirger; dosyasız (proje düzeyi) bulgular her zaman sayılır. `--strict` eşdeğeri korunur: kapsam içindeki her bulgu (WARN dahil) commit'i durdurur. `--all` davranışı değişmez: tüm depo ölçülür.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **Yalnız uyarı bırakmak:** Mevcut `git status` uyarısı durdurmuyordu ve 2026-12-17 kaybı tam olarak bundandı; reddedildi.
- **Kirli dosyayı otomatik stash'lemek:** Kullanıcının commit'siz işini stash'e taşımak geri dönüşü belirsiz bir durum yaratır; reddedildi — kullanıcı önce commit'ler ya da `--allow-dirty` ile bilinçli geçer.
- **Checkpoint'te verify'ı tümden atlamak:** Seçilen dosyadaki gerçek hatayı da kaçırırdı; bulguları seçime indirgemek ikisini birden çözer.
- **`replace`/`retire`'ı muaf tutmak:** Bu aksiyonlar zaten arşivliyor ama göç `before` adımları dosyayı önce değiştirebilir; tek noktadan `oncesi/` snapshot'ı her durumda gerçek önceki hali korur.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
Olumlu: yükseltme artık başkasının commit'siz işini ezemez; `--allow-dirty` yolu kayıp yerine arşiv üretir; seçici commit'ler ilgisiz kirli dosyalar yüzünden kilitlenmez. Olumsuz: commit'siz çok sayıda kit dosyası olan projede ilk `upgrade` `--allow-dirty` ister (dosyalar commit'lenmemişse hepsi `??` sayılır); `verify` artık hedefin değil kit kökünün kopyasıyla koşar (sürüm farkı olabilir — kapı standardı budur). Geri dönüş: `dirtyWrite` hesabı ve `scopeFindings` kaldırılıp eski davranışa dönülebilir; `oncesi/` arşivleri silinmez.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
Q-012, ADR 0016, ADR 0033
<!-- @end -->
