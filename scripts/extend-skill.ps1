# extend-skill.ps1 — Var olan bir skillden projeye özel türev üretir.
# En küçük yapı taşı: skill → (türetme) → proje skill'i → team member → team.
# Kullanım:
#   .\scripts\extend-skill.ps1 -From rust-db -Name "rust-db-backend" -Project D:\projects\veri-api
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$From,

    [Parameter(Mandatory = $true, Position = 1)]
    [string]$Name,

    [string]$Project,

    [string]$Context,

    [string]$Delta,

    [switch]$NonInteractive,

    [switch]$Force
)

# Uygulama: node scripts/keel.mjs extend-skill (scripts/lib/make.mjs). Bu betik yalnız argümanları aktarır.
$arguments = @('extend-skill', $From, $Name)
if (-not [string]::IsNullOrWhiteSpace($Project)) { $arguments += "--project=$Project" }
if (-not [string]::IsNullOrWhiteSpace($Context)) { $arguments += "--context=$Context" }
if (-not [string]::IsNullOrWhiteSpace($Delta)) { $arguments += "--delta=$Delta" }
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
