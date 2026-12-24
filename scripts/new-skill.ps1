# new-skill.ps1 — Şablon + sorularla yeni skill üretir (skills/<slug>/SKILL.md).
# Kullanım:
#   .\scripts\new-skill.ps1 -Name "Spec Yazımı"
#   .\scripts\new-skill.ps1 -Name "Stok Rezervasyon Kuralı" -Team ozellik-teslimi
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$Name,

    [string]$Team,

    [switch]$NonInteractive,

    [switch]$Force,

    [string]$Answers
)

# Uygulama: node scripts/keel.mjs new-skill (scripts/lib/make.mjs). Bu betik yalnız argümanları aktarır.
$arguments = @('new-skill', $Name)
if (-not [string]::IsNullOrWhiteSpace($Team)) { $arguments += "--team=$Team" }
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
