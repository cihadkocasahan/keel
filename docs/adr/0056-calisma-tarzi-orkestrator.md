<!-- template: adr | schema: adr | üretim: node scripts/keel.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0056 — Kalıcı çalışma tarzı: orkestratör tercihi

- **Tarih:** 2027-01-01
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Kullanıcı, ard arda farklı paralel işler yapılan domain'lerde ajanın "söylemeden" orkestratör/team-lead konumuna geçmesini istedi: bağımsız işler alt ajana dağıtılsın, ajan plan/doğrulama/sentez/kayıt tutsun, araya söylenenler akışı bozmadan triage edilsin. Keel'de bugün iki ayrı eksen var: künyedeki `mode` (proje arketipi: paket/rol/kapı) ve `Mod:` kararı (modplan: iş bazlı tek-ajan/subagent). İkisi de kalıcı bir "çalışma tarzı"nı karşılamıyor; orkestratör protokolü ajanın iyi niyetine kalıyordu.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Künyeye `calisma.mod` alanı eklenir: `auto` (varsayılan; alan yoksa — ajan orkestratör ölçütlerini her işte değerlendirip kendisi karar verir), `tek-ajan` (asla orkestratör) ya da `orkestrator` (her zaman). Ayarlanır: `keel workstyle [--set <deger>|auto] [--json]` (Türkçe takma ad `calisma`).

Dallanmalar (tercih hangi adımda neyi değiştirir):

- **Açılış:** `keel open` raporu `Mod:` satırından ayrı `Çalışma:` satırı basar; orkestratörse protokol işaretçisi (orchestration.md §1b) eklenir. `Mod:` kararı (modplan) değişmez — iş bazlı doğruluk korunur.
- **İcra protokolü:** `.agents/workflows/orchestration.md`'ye "Çalışma tarzı" bölümü eklenir: `auto`'da ajan ölçüt tablosuna göre (paralel bağımsız iş, ard arda farklı domain + ara sözler, dolu kuyruk) orkestratör protokolünü iş bazında açar; `orkestrator`'da her zaman, `tek-ajan`'da asla. Orkestratörde bağımsız işler subagent'lara dağıtılır, orkestratör plan/doğrulama/sentez/kalıcı kayıtları tutar; kullanıcı ara sözleri triage edilir (akışı bozmayan → `keel queue`, acil → anında); kota düşünce P2 ertelenir.
- **Kapanış/devir:** ek yükümlülük yok — mevcut `queue`, `session` ve devir mekanizmaları protokolü taşır.

Tercih beyan/protokol katmanıdır: makine yalnız alanı saklar ve açılışta hatırlatır; davranış sözleşmesi metindedir, `Mod:` gibi deterministik kapı değildir.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- `secimler`'e seçim satırı: o mekanizma yalnız algılanan değeri onaylar, keyfi tercih değeri yazamaz — uymaz.
- `modplan`'a tercih parametresi: iş bazlı kararı kullanıcı tercihine bağlamak "her oturum orkestratör" isteğini iş kararına karıştırırdı; tek kapsamlı işte de orkestratör zorlamak yanlış olurdu.
- Yalnız AGENTS.md'ye protokol yazmak: her projeye elle taşınır, açık raporu hatırlatmaz, standart dışı kalırdı.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
`agent.config.json`/`keel.json`'a `calisma` alanı eklenir; `open` çıktısında yeni satır; `orchestration.md` projelere yükseltmeyle gider. Testler: `tests/workstyle.test.mjs`. Mod kararı ve kapılar etkilenmez.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
Q-010 (mod kararı), ADR 0012 (derinlik ≤2), ADR 0053 (runtime konumu)
<!-- @end -->
