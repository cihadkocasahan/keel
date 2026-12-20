<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0030 — Encoding integrity gate with baseline for existing debt

- **Tarih:** 2026-12-17
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Kullanıcı (2026-12-17), kodlamayı (encoding) bozan ajanlar için yalnız talimat mı verileceğini, yoksa doğrulamaya mı ekleneceğini sordu. Kitte yalnız R32 vardı: üç dosyada kontrol karakteri ve açılmamış değişken. `.editorconfig` ve `.gitattributes` satır sonunu sabitler, kodlamayı denetlemez. Ajanların bilinen bozma yolları: dosyayı ANSI/cp1254 ile yeniden yazmak (Windows PowerShell `Set-Content` varsayılanı), UTF-8 baytlarını latin1/cp1252 sanıp tekrar kodlamak (çift kodlama), çözemediği baytı U+FFFD ile değiştirmek, `.ps1` dosyasından BOM'u düşürmek (PowerShell 5.1 BOM'suz dosyayı ANSI okur, Türkçe bozulur). Bunlar talimata rağmen olur: talimatı okumayan ya da yanlış uygulayan ajanı ancak mekanik kapı durdurur.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Kodlama bütünlüğü hem talimat hem kapıdır; kapı esastır.

- **Denetim:** `scripts/lib/encoding.mjs`, git'in izlediği metin dosyalarında dört bozulmayı arar: UTF-8 olarak çözülemeyen dosya, U+FFFD, çift kodlanmış metin (UTF-8 öncü baytının cp1252/latin1 karşılığı ve devamı) ve ASCII dışı karakter taşıyan BOM'suz `.ps1`. Markdown'da ters tırnak içi taranmaz (bozulmayı anlatan doküman örnek verebilsin). Eski kodlamayı meşru kullanan türler (Delphi/Pascal, `.bat`/`.cmd`) ve `tests/fixtures` taranmaz.
- **Kapı:** `verify` R36 bu bulgularda FAIL verir; pre-commit hook'u verify'ı zaten koştuğu için bozuk dosya commit'e girmez, `checkpoint` ve `sprint close` de durur. `.ps1` dışı dosyada BOM yalnız `kit.mjs encoding` bilgisidir, verify'a girmez.
- **Eski borç:** projede bugün var olan bozulma yükseltmeden sonra işi durdurmasın diye temel çizgi (`.agents/encoding-baseline.json`, dosya yolu + içerik özeti) vardır: aynı içerikle duran dosya sayılmaz, dosya değişince yeniden denetlenir. `0.45.0` göçü temel çizgiyi bir kez yazar; `kit.mjs encoding --baseline` yeniden yazar.
- **Araç:** `kit.mjs encoding` yeni bozulma, eski borç ve bilgiyi ayrı gösterir; `--fix-bom` yalnız BOM baytını düzeltir (ASCII dışı `.ps1`'e ekler, diğerlerinden kaldırır). Çift kodlamayı kendiliğinden onarmaz: doğru metni ajan ya da insan geri koyar.
- **Talimat:** kit `AGENTS.md` R12 ve lite kit bloğundaki "Kodlama" satırı: metin UTF-8 (BOM'suz), ASCII dışı `.ps1` BOM'lu yazılır, dosya yeniden yazılmadan önce okunur.
- **Taşıma:** `encoding.mjs` lite yük listesinde; lite `audit.rules` tohum dosyası olduğundan R36 satırı göçle eklenir.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **Yalnız talimat:** bozan ajan genellikle talimatı okumayan ya da aracın varsayılanını bilmeyen ajandır; ölçülmeyen kural tutulmaz.
- **Yalnız pre-commit hook'unda ayrı betik:** hook makineye özgüdür ve atlanabilir; verify kuralı aynı denetimi CI, checkpoint ve sprint kapısına da taşır.
- **Çift kodlamayı otomatik onarmak:** latin1 → UTF-8 geri dönüşümü karışık dosyada doğru metni de bozabilir; sessiz onarım yerine raporlayıp doğrusunu koydurmak güvenli.
- **Eski borcu da FAIL saymak:** yükseltilen proje bir anda kırmızıya döner, commit atılamaz; temel çizgi yeni bozulmayı durdurur, eskiyi görünür tutar.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Olumlu: bozuk Türkçe metin ve BOM'suz `.ps1` commit'e girmeden yakalanır; kit kökünde 350+ dosya 1 saniyenin altında taranır; eski projeler kırmızıya dönmez.
- Olumsuz: verify her koşuda metin dosyalarını okur (çok büyük depoda süre artar; 2 MiB üstü dosya atlanır). Kasıtlı olarak çift kodlanmış örnek taşıyan dosya Markdown'da ters tırnağa alınmalı ya da temel çizgiye yazılmalıdır.
- Geri dönüş: `audit.rules`'tan R36 satırı silinirse denetim kalkar; temel çizgi dosyası silinebilir.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
ADR-0029
<!-- @end -->
