# new-team.ps1 — Şablon + sorularla yeni ekip üretir (teams/<slug>/TEAM.md + members/).
# Kullanım:
#   .\scripts\new-team.ps1 -Name "Özellik Teslimi"
#   .\scripts\new-skill.ps1 -Name "Spec Yazımı" -Team ozellik-teslimi
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$Name,

    [switch]$NonInteractive,

    [switch]$Force,

    [string]$Answers,

    [string[]]$Members
)

# Uygulama: node scripts/keel.mjs new-team (scripts/lib/make.mjs). Bu betik yalnız argümanları aktarır.
$arguments = @('new-team', $Name)
if (-not [string]::IsNullOrWhiteSpace($Answers)) { $arguments += "--answers=$Answers" }
$memberList = @($Members | Where-Object { -not [string]::IsNullOrWhiteSpace([string]$_) })
if ($memberList.Count -gt 0) { $arguments += ('--members=' + ($memberList -join ',')) }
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
