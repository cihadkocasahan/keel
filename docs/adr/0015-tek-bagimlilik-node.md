<!-- template: adr | schema: adr | üretim: scripts/fill.ps1 -Schema adr -Out docs/adr/NNNN-slug.md -->
# ADR 0015 — Tek bağımlılık: Node çekirdeği

- **Tarih:** 2026-12-12
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Kit 33 PowerShell betiği (7.235 satır) ile çalışıyordu; Node yalnız MCP, iş akışı ve asgari ölçüm için vardı. Ajanların çoğu (bulut, Linux, macOS) PowerShell'siz çalışır: tam `verify` yapamayıp "asgari ölçüm"e düşüyor, bazen ölçmeden "bitti" diyordu. PowerShell here-string kaçışları da üretilen `AGENTS.md`'yi sessizce bozdu ve denetim bunu yakalayamadı.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Kitin tek çalışma bağımlılığı Node'dur (>=18, yalnız standart kütüphane, npm paketi yok). Giriş noktası `node scripts/kit.mjs <komut>`. Komutlar sırayla taşınır; her taşıma `.ps1` ile aynı girdiden aynı bulgu ve çıkış kodunu verdiği bir eşdeğerlik testiyle kanıtlanır (ilk: `tests/verify-parity.ps1`). Taşınan `.ps1` Node varsa işi Node'a devreden ince sarmalayıcıya dönüşür; `-Legacy` eski uygulamayı yalnız eşdeğerlik ölçümü için çalıştırır. Yeni kural türleri yalnız Node'da yazılır. Açılış raporu (`Stack / Skill / Ekip / Mod / Eksik`) ajan ezberinden değil `kit.mjs open` çıktısından gelir.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
1) PowerShell 7'yi (pwsh) her platformda şart koşmak: bulut ajanlarının çoğunda kurulu değil, kurulum ajanın elinde değil. 2) Python: kitte hiç Python yok, ajan CLI'larının çoğu zaten Node ile gelir. 3) İki uygulamayı kalıcı paralel tutmak: her kural iki kez yazılır, sessiz ayrışma (drift) riski; yalnız geçiş süresince kabul edildi.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
Olumlu: PowerShell'siz ajan tam denetim ve açılış raporu alır; kural tek yerde yazılır; CI'de Linux işi Node yolunu ölçer. Olumsuz: geçiş süresince iki uygulama var, Node'suz ortamda PowerShell yedeği yeni kuralları atlar (WARN ile söyler). Geri dönüş maliyeti düşük: sarmalayıcı satırları kaldırılınca `.ps1` uygulamaları aynen çalışır.
<!-- @end -->
