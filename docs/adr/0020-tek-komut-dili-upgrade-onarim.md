<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs fill adr --out docs/adr/NNNN-slug.md -->
# ADR 0020 — Talimatlarda tek komut dili, yükseltme sonrası denetim ve onarım

- **Tarih:** 2026-12-12
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
ADR 0015 ve 0016 ile kitin komutları Node'a (`kit.mjs`) taşındı, ama skill, ekip, adaptör, şablon ve doküman metinleri hâlâ `.\scripts\verify.ps1 -Strict` gibi PowerShell komutları öğretiyordu; `audit-triage` ve `quality-review` yalnız kitte vardı. Eski düzendeki projeler yükseltilince `scripts/*.ps1` kopyaları kalkıyor, ama projenin kendi metinlerindeki eski komut yolları kırık kalıyor ve kimse ölçmüyordu. Lite kurulum soru sormadığı için projenin amacı, alanı ve bitiş ölçütü hiçbir yere yazılmıyordu.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Ajanın okuduğu her talimat tek dilde yazılır: `node scripts/kit.mjs <komut> --uzun-ad` (lite'ta `node .agents/bin/kit.mjs`). PowerShell yalnız Windows sarmalayıcısı olarak kalır. `scripts/lib/commands.mjs` eski `.ps1` çağrılarını parametreleriyle `kit.mjs` alt komutuna çevirir (metin ve JSON); kitin metinleri bununla bir kez çevrildi, `0.36.0` göçü ve yükseltme sonrası denetim projenin kendi metinlerine uygular. `upgrade`/`adopt` uygulamadan sonra denetler: proje metnini onarır, bayat `INDEX.md`'yi üretir, `verify` ve `doc-check` koşar, kalan FAIL'de çıkış 3 verir. `adopt` kitin geçmişindeki ama artık taşımadığı kopyaları tanır: dokunulmamışsa siler, elle değişmişse korur ve `[manual]` yazar. `kit.mjs conform [--fix]` uyumu ölçer (eski komut, eski kopya, kilit sapması, skill dizini, INDEX, stack skill'i). Üç yeni skill: `upgrade-onarim`, `uyum-denetimi`, `proje-tarifi`; `audit-triage` ve `quality-review` lite'a girer. Hepsi `kit-akis` ve `AGENTS.md` dizininde; `upgrade` eski projelere taşır. `proje-tarifi` algılanabileni sormaz, cevabı `CONTEXT.md` → `## Proje tarifi`, `agent.config.json` → `brief` ve `AGENTS.md` proje bölümüne yazar; `open` tarif yoksa önerir.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- Metinleri elle tek tek düzeltmek: projelerdeki kopyalar kırık kalır, yeni yazılan metin yine kayar.
- Eski `.ps1` kopyalarını projelerde bırakmak: iki komut dili yaşamaya devam eder.
- Lite kuruluma soru eklemek: ajanların ve CI'ın kullandığı etkileşimsiz kurulum bozulur; görüşme ajanın işidir.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Kitte yaklaşık 70 metin dosyası tek dile çevrildi; `INDEX.md` Komutlar bölümü `kit.mjs` yardımından üretilir.
- Eski düzendeki lite projede `scripts/` tümüyle kalkar, Windows sarmalayıcıları `.agents/bin/` altında kalır; full projede `scripts/*.ps1` sarmalayıcıları kalır, `_lib.ps1` gider.
- Serbest metinde çevrilemeyen komut `[denetim] ps1` satırı ve `upgrade-onarim` ile kapanır.
- `tests/commands.test.mjs` çeviriyi, yükseltme denetimini, `conform`'u ve tarif önerisini ölçer.
<!-- @end -->
