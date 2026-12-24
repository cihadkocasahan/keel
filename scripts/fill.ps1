# fill.ps1 — Cevapları şablondaki anchor'lara basar, anchor'lı markdown üretir.
# Tek çıktı:  .\scripts\fill.ps1 -Schema prd
# Çoklu çıktı: .\scripts\fill.ps1 -Schema project      (şema "outputs" dizisi tanımlar)
# Yol ezme:   .\scripts\fill.ps1 -Schema spec -Out specs/002-x/spec.md
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$Schema,

    [string]$Answers,

    [string]$Out,

    # Yalnız seçilen çıktıları üret (şema "outputs" tanımlıyorsa).
    [string[]]$Only = @()
)

# Uygulama: node scripts/keel.mjs fill (scripts/lib/fill.mjs). Bu betik yalnız argümanları aktarır.
$arguments = @('fill', $Schema)
if (-not [string]::IsNullOrWhiteSpace($Answers)) { $arguments += "--answers=$Answers" }
if (-not [string]::IsNullOrWhiteSpace($Out)) { $arguments += "--out=$Out" }
if ($Only.Count -gt 0) { $arguments += ('--only=' + (($Only | ForEach-Object { [string]$_ }) -join ',')) }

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
