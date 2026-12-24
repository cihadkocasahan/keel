# verify-parity.ps1 — scripts/verify.ps1 ile `node scripts/keel.mjs verify` aynı bulguyu ve çıkış kodunu veriyor mu.
# Kullanım: .\tests\verify-parity.ps1 -Roots <klasör>,<klasör>   (varsayılan: Keel kökü)
# Çıkış: 0 hepsi eşit, 1 fark var.
param([string[]]$Roots)
$ErrorActionPreference = 'Stop'
$Keel = Split-Path -Parent $PSScriptRoot
if (-not $Roots) { $Roots = @($Keel) }
$env:NO_COLOR = '1'
$bad = 0
foreach ($r in $Roots) {
    $psOut = & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $Keel 'scripts/verify.ps1') -Root $r -Legacy 2>&1 | ForEach-Object { "$_" }
    $psExit = $LASTEXITCODE
    $nodeOut = & node (Join-Path $Keel 'scripts/keel.mjs') verify --root $r 2>&1 | ForEach-Object { "$_" }
    $nodeExit = $LASTEXITCODE
    # Yalnız Node'da olan kural türleri (yedek PowerShell "Bilinmeyen kural türü" der) karşılaştırma dışıdır.
    $nodeOnly = @($psOut | ForEach-Object { if ($_ -match '^\[WARN\] (R\d+) Bilinmeyen kural türü') { $Matches[1] } })
    $pick = { param($lines) @($lines | Where-Object { $_ -match '^\[(FAIL|WARN)\] (R\d+) ' -and $nodeOnly -notcontains $Matches[2] } | Sort-Object) }
    $a = & $pick $psOut
    $b = & $pick $nodeOut
    # Boş bulgu listesi (temiz kök) Compare-Object'e null gider; dizi olarak karşılaştır.
    $a = @($a); $b = @($b)
    $diff = if ($a.Count -and $b.Count) { Compare-Object -ReferenceObject $a -DifferenceObject $b -CaseSensitive }
            else { @($a | ForEach-Object { [pscustomobject]@{ SideIndicator = '<='; InputObject = $_ } }) + @($b | ForEach-Object { [pscustomobject]@{ SideIndicator = '=>'; InputObject = $_ } }) }
    $nodeOnlyFail = @($nodeOut | Where-Object { $_ -match '^\[FAIL\] (R\d+) ' -and $nodeOnly -contains $Matches[1] }).Count
    if ($nodeOnly.Count) { $psExit = [int]([bool]($a | Where-Object { $_ -like '`[FAIL`]*' }) -or $nodeOnlyFail -gt 0) }
    if ($diff -or $psExit -ne $nodeExit) {
        $bad++
        Write-Host "[FARK] $r  (ps exit $psExit, node exit $nodeExit)" -ForegroundColor Red
        foreach ($d in $diff) { Write-Host ('  ' + $d.SideIndicator.Replace('<=', 'ps  ').Replace('=>', 'node') + ' ' + $d.InputObject) }
    }
    else {
        Write-Host ("[EŞİT] $r  (exit $psExit, " + $a.Count + ' bulgu)') -ForegroundColor Green
    }
}
if ($bad) { Write-Host "VERIFY PARITY: $bad kökte fark"; exit 1 }
Write-Host 'VERIFY PARITY: TAMAM'
exit 0
