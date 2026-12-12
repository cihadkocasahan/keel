# new-kit.ps1 — Bu kittten yeni bir fabrika kopyası üretir (kits/<slug>/).
# "Makineyi üreten makine": kopya, kendi şablonlarını ve projelerini üretebilir.
# Kullanım:
#   .\scripts\new-kit.ps1 -Name "Mobil Uygulama Kiti"
#   .\scripts\new-kit.ps1 -Name "Veri Kiti" -NonInteractive
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$Name,

    [string]$Destination,

    [string]$Answers,

    [switch]$NonInteractive,

    [switch]$Force
)

# Uygulama: node scripts/kit.mjs new-kit (scripts/lib/make.mjs). Bu betik yalnız argümanları aktarır.
$arguments = @('new-kit', $Name)
if (-not [string]::IsNullOrWhiteSpace($Destination)) { $arguments += "--destination=$Destination" }
if (-not [string]::IsNullOrWhiteSpace($Answers)) { $arguments += "--answers=$Answers" }
if ($NonInteractive) { $arguments += '--non-interactive' }
if ($Force) { $arguments += '--force' }

$node = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $node) {
    Write-Host '[ENGEL] Bu araç Node.js ister (ADR 0015). Node 18 veya üstünü kurun.' -ForegroundColor Red
    exit 2
}
$cli = Join-Path $PSScriptRoot 'kit.mjs'

# Göreli yollar PowerShell'in bulunduğu klasöre göre çözülsün.
[Environment]::CurrentDirectory = (Get-Location -PSProvider FileSystem).ProviderPath
# Tek ASCII argüman: yollar, tırnaklar ve Türkçe karakterler Windows PowerShell 5.1'de bozulmaz.
$payload = ConvertTo-Json -InputObject @($arguments) -Compress
$encoded = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($payload))
& $node.Source $cli "--powershell-args=$encoded"
exit $LASTEXITCODE
