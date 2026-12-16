---
name: powershell-core
description: "PowerShell betiği yazar ve inceler: StrictMode ve ErrorActionPreference, parametre doğrulama, Windows PowerShell 5.1 ile pwsh 7 uyumu, dosya kodlaması ve PSScriptAnalyzer kapısı. Windows otomasyonu veya sarmalayıcı betik yazılırken kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-12-12
  based_on: "(kök skill)"
---

# PowerShell Core — öngörülebilir betik

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- `.ps1`/`.psm1` betiği yazılırken veya incelenirken
- Windows kurulum, bakım ya da CI adımı yazılırken
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Hedef sürüm: Windows PowerShell 5.1 mi, PowerShell 7 (`pwsh`) mi, ikisi de mi
- Betiğin parametreleri ve dokunduğu yollar, kayıt defteri veya servisler
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Başa `Set-StrictMode -Version Latest` ve `$ErrorActionPreference = 'Stop'`.
2. Girdiyi `param()` bloğunda tipli al; `[ValidateSet()]`, `[ValidateNotNullOrEmpty()]` ile doğrula; değiştiren işlemde `[CmdletBinding(SupportsShouldProcess)]` ve `-WhatIf`.
3. Yolu `Join-Path` ile kur; dışarıdan gelen yolda `-LiteralPath` kullan.
4. Dosya yazarken kodlamayı açık ver (`-Encoding utf8`); 5.1'de `utf8` BOM yazar, BOM'suz gerekiyorsa `[IO.File]::WriteAllText` ile `UTF8Encoding($false)`. Türkçe karakter içeren `.ps1` dosyasını 5.1 için UTF-8 BOM'lu kaydet.
5. Dış komutun çıkış kodunu `$LASTEXITCODE` ile kontrol et; betik hata durumunda `exit 1` ile bitsin.
6. Kapı: `Invoke-ScriptAnalyzer -Path . -Recurse` (kuruluysa) ve betiği hem 5.1 hem `pwsh` ile bir kez çalıştır.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Parametreleri doğrulanan, `-WhatIf` destekli betik
- Temiz analiz çıktısı
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] StrictMode ve `Stop` var
- [ ] Parametreler tipli ve doğrulanıyor
- [ ] Dış komutların çıkış kodu kontrol ediliyor
- [ ] Kodlama açık; Türkçe karakterler bozulmuyor
- [ ] Parola düz metin değil (`SecureString` ya da kimlik deposu)
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- `Invoke-Expression` ile kullanıcı girdisi çalıştırmak
- Takma ad (`%`, `?`, `ls`) ile betik yazmak; tam cmdlet adı kullan
- `Write-Host` ile veri döndürmek (çıktı için `Write-Output`)
- Yürütme ilkesini (`Set-ExecutionPolicy`) betik içinden gevşetmek
<!-- @end -->
