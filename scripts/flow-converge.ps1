# flow-converge.ps1 — flow-test'i tekrar koşar; hat ardışık yeşil turlarla olgunlaşmalı.
# Kullanım:
#   .\scripts\flow-converge.ps1                       # en çok 3 tur, 2 ardışık yeşil
#   .\scripts\flow-converge.ps1 -Runs 5 -RequireGreen 3
# Çıkış: 0 olgun · 1 tur sınırında yeşil yok · 2 aynı hata tekrar etti
[CmdletBinding()]
param(
    [int]$Runs = 3,
    [int]$RequireGreen = 2
)

# Uygulama: node scripts/keel.mjs flow-converge (scripts/lib/flow-test.mjs). Bu betik yalnız argümanları aktarır.
$arguments = @('flow-converge', ('--runs=' + $Runs), ('--require-green=' + $RequireGreen))

$node = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $node) {
    Write-Host '[ENGEL] Bu araç Node.js ister (ADR 0015). Node 18 veya üstünü kurun.' -ForegroundColor Red
    exit 2
}
$cli = Join-Path $PSScriptRoot 'keel.mjs'

# Göreli yollar PowerShell'in bulunduğu klasöre göre çözülsün.
[Environment]::CurrentDirectory = (Get-Location -PSProvider FileSystem).ProviderPath
# Tek ASCII argüman: yollar, tırnaklar ve Türkçe karakterler Windows PowerShell 5.1'de bozulmaz.
$payload = ConvertTo-Json -InputObject @($arguments) -Compress
$encoded = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($payload))
& $node.Source $cli "--powershell-args=$encoded"
exit $LASTEXITCODE
