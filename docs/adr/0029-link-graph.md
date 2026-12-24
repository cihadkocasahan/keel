<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0029 — Generated link graph for queue, sprint, ADR and spec (JSON store, TOON view)

- **Tarih:** 2026-12-17
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Kullanıcı (2026-12-17), kitte ve ürettiği projelerde iş sırası (`.agents/queue.md`), sprint (`docs/sprint-NNN.md`), ADR ve spec/dilim gibi birbirine bağlı yapıların ortak bir ağaç ya da haritası olup olmadığını, yoksa hangi formatta olması gerektiğini ve bunun hiza kaybını önleyip önlemeyeceğini sordu. Tarama sonucu: her yapı ayrı bir Markdown dosyasıdır; bağlar düz metindir ("ADR 0023"); `story.json` içindeki `SPEC_PATH` ve `DEPS` alanları serbest metindir ve denetlenmez. Tek otomatik çapraz kontrol `adr index --check` (ADR listesi bayat mı). "Bu kuyruk işi hangi sprintte, hangi ADR'ye dayanıyor" sorusunu ne ajan ne `verify` mekanik olarak cevaplayabiliyor; bağ kopunca kimse fark etmiyor. TOON (token-oriented object notation) kitte hiç kullanılmıyor.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Yapılar arası bağlar için tek bir üretilmiş harita kurulur; elle yazılmaz.

- **Kimlik:** her izlenen öğenin sabit kimliği olur: `Q-NNN` (iş sırası), `SPR-NNN` (`docs/sprint-NNN.md`), `ADR-NNNN`, `SPEC-<ad>` (projede docs/spec.md → `SPEC-main`), `PLAN-<ad>` (projede docs/tasks.md → `PLAN-main`), `STORY-NNN`. Klasörlü biçimde klasör adı kimliktir (2026-12-24): `specs/NNN-<slug>/spec.md` → `SPEC-NNN-<slug>`, `specs/NNN-<slug>/tasks.md` → `PLAN-NNN-<slug>`; bu dosyalardaki kopuk `refs` yalnız uyarıdır, çünkü eskiden okunmuyorlardı. Dosya adındaki numara kimliğe doğrudan çevrilir; iş sırası satırları `kit.mjs queue add` ile numara alır, kimliksiz eski satırlar ilk kayıtta numaralanır, numara geri kullanılmaz (`queue:last-id`). Dilim içi kimlik (alt dilim) sonraki adımdır; bugün plan dokümanı düğümdür.
- **Bağ alanı:** bağ kaynak dosyada tek satırdır: `refs: ADR-0023, SPR-003`. İş sırası satırında `· refs: …` eki, üretilen dokümanlarda `@id:REFS` bloğu olarak durur. Gerçek kaynak Markdown'dır (R1, R2 korunur).
- **Harita:** `node scripts/kit.mjs graph` kaynakları tarar ve `.agents/graph.json` yazar: düğümler (kimlik, tür, durum, yol) ve kenarlar (kaynak, hedef, tür). Kayıt biçimi JSON'dur: Node'da yerleşik okunur, şemayla doğrulanır, diff'i okunur.
- **Ajan görünümü:** `graph --format toon [--focus <kimlik>]` aynı haritayı ajana bağlam olarak TOON biçiminde verir (düz tablolarda daha az token). TOON yalnız çıktıdır; ajan TOON'a geri yazmaz, değişikliği Markdown kaynağa yapar. `kit.mjs open` açılış raporu aktif işin bağlarını gösterir.
- **Denetim:** `verify` R35 yalnız açıkça yazılmış bağ (`refs`, `@id:REFS`) olmayan kimliğe gidiyorsa FAIL verir; bayat `.agents/graph.json` verify uyarısı değildir (denetim haritayı her seferinde kaynaktan üretir; `checkpoint` dosyayı commit'ten önce tazeler ve commit'e alır). Hiza belirtileri (sprintsiz aktif iş, kapanmış sprintte açık iş, yerine başkası geçen karara dayanma) ve örtük kopuk bağ (SCOPE kimliği, spec yolu) yalnız `graph check` ve `open` raporunda görünür: eski projeler kırmızıya dönmez, `sprint close` (0 WARN kapısı) bunlara takılmaz; kapanış kapılardan önce haritayı tazeler. ADR metnindeki "ADR NNNN" anışı açık bağ sayılmaz (projeler kitin kararlarına da anar).
- **Taşıma:** önce kit kökünde uygulanır, `upgrade` ile projelere gider: `graph.mjs` lite yük listesinde; `audit.rules` lite projede tohum dosyası olduğundan `0.44.0` göçü R35 satırını ve R33 bilinen yolunu ekler. `graph.json` projede kendiliğinden oluşmaz; `kit.mjs graph` yazar, sonra `queue`, `adr new` ve `sprint` komutları tazeler.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **Elle tutulan harita dosyası (JSON ya da Markdown tablo):** ilk günden bayatlar; hiza kaybını önlemek yerine yeni bir hiza kaynağı olur.
- **TOON'u kayıt biçimi yapmak:** ajan okur, ama Node'da yerleşik ayrıştırıcı ve şema doğrulayıcı yoktur; ajan yazarken girinti/satır sayısı hatası yapabilir. Yalnız çıktı olarak tutuldu.
- **Bağları yalnız ADR/sprint metninde serbest bırakmak (bugünkü durum):** mekanik denetim yok; kopuk bağ fark edilmez.
- **Harici izleme aracı (issue tracker):** kit depo içi ve çevrimdışı çalışır; ajanın dosyadan okuyabilmesi şartı bozulur.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Olumlu: iş sırası → sprint → spec/dilim → ADR zinciri izlenebilir; kopuk ve bayat bağ `verify`'da yakalanır; taze ajan ilk bakışta "ne, nereye bağlı" cevabını alır; TOON görünümüyle bağlam küçülür.
- Olumsuz: şablonlara `@id:REFS` bloğu (cevapsız kalınca geçerli sabit gövde), iş sırası satırlarına kimlik eklenir. Anlamca yanlış karar yakalanmaz, yalnız yapısal kopukluk. Projede kitin ADR'sine açık `refs` yazmak FAIL verir: açık bağ yerel öğeye gider.
- Geri dönüş: `graph.json` üretilmiş dosyadır, silinebilir; `verify` denetimi kaldırılınca kaynaklar bugünkü gibi çalışmaya devam eder.
<!-- @end -->
