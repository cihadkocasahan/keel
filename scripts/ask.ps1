# ask.ps1 — Şemadan soru sorar, cevapları .answers/<id>.json dosyasına yazar.
# Kullanım:
#   .\scripts\ask.ps1 -Schema prd
#   .\scripts\ask.ps1 -Schema prd -NonInteractive        # varsayılanlarla (duman testi)
#   .\scripts\ask.ps1 -Schema adr -Answers .answers/adr-0002.json -Force
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$Schema,

    [string]$Answers,

    [switch]$NonInteractive,

    [switch]$Force
)

# Uygulama: node scripts/keel.mjs ask (scripts/lib/ask.mjs). Bu betik yalnız argümanları aktarır.
$arguments = @('ask', $Schema)
if (-not [string]::IsNullOrWhiteSpace($Answers)) { $arguments += "--answers=$Answers" }
if ($NonInteractive) { $arguments += '--non-interactive' }
if ($Force) { $arguments += '--force' }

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
