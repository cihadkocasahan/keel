# flow-converge.ps1 — Hattı olgunlaşana kadar koşturur: flow-test'i tekrarlar, aynı hata tekrarlarsa durur.
# Kullanım:
#   .\scripts\flow-converge.ps1                          # 3 tur, 2 ardışık yeşil yeter
#   .\scripts\flow-converge.ps1 -Runs 5 -RequireGreen 2
# Çıkış: 0 olgun · 1 tur sınırında yeşile ulaşmadı · 2 ilerleme yok (aynı hata tekrar etti)
[CmdletBinding()]
param(
    [int]$Runs = 3,
    [int]$RequireGreen = 2
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_lib.ps1')
$root = (Resolve-Path -LiteralPath (Split-Path -Parent $PSScriptRoot)).Path
$flow = Join-Path $root 'scripts/flow-test.ps1'

$green = 0
$lastSig = ''
$rows = @()
$verdict = 1

for ($i = 1; $i -le $Runs; $i++) {
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $out = & powershell -NoProfile -ExecutionPolicy Bypass -File $flow 6>&1 | Out-String
    $code = $LASTEXITCODE
    $sw.Stop()

    $fails = @($out -split "`r?`n" | Where-Object { $_ -match '^\[FAIL\]' })
    $sig = ($fails -join '|')
    $state = 'TAMAM'
    if ($code -ne 0) { $state = 'FAIL (' + $fails.Count + ')' }

    $rows += [PSCustomObject]@{ Run = $i; State = $state; Seconds = [math]::Round($sw.Elapsed.TotalSeconds, 1) }
    Write-Host ('tur ' + $i + ': ' + $state + '  (' + [math]::Round($sw.Elapsed.TotalSeconds, 1) + ' sn)') -ForegroundColor $(if ($code -eq 0) { 'Green' } else { 'Red' })

    if ($code -eq 0) {
        $green++
        if ($green -ge $RequireGreen) { $verdict = 0; break }
        continue
    }

    $green = 0
    # Aynı hata iki tur üst üste → ilerleme yok, döngüyü uzatma
    if ($sig -and $sig -eq $lastSig) {
        Write-Host ''
        Write-Host 'İLERLEME YOK: aynı hata iki tur üst üste tekrar etti. Hat revizyonu gerekiyor.' -ForegroundColor Yellow
        Write-Host ('  ' + (($fails | Select-Object -First 3) -join "`n  ")) -ForegroundColor DarkGray
        $verdict = 2
        break
    }
    $lastSig = $sig
}

Write-Host ''
Write-Host '──── özet ────' -ForegroundColor DarkGray
foreach ($r in $rows) { '  tur {0}: {1,-10} {2,5} sn' -f $r.Run, $r.State, $r.Seconds }

if ($verdict -eq 0) {
    Write-Host ('OLGUN: ' + $green + ' ardışık yeşil tur.') -ForegroundColor Green
    exit 0
}
if ($verdict -eq 2) {
    Write-Host 'HAT OLGUN DEĞİL: aynı kusur tekrar ediyor; kaynakta düzelt, sonra tekrar koş.' -ForegroundColor Red
    exit 2
}
Write-Host ('HAT OLGUN DEĞİL: ' + $Runs + ' turda ' + $RequireGreen + ' ardışık yeşil yok.') -ForegroundColor Red
exit 1
