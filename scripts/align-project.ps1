# align-project.ps1 — Mevcut / eski bir projeyi kayipsiz olarak agentic harness standardina hizalar.
# Varsayilan davranis salt-okunur Gap Raporudur (-DryRun). Degisiklik icin -Apply verin.
# Kullanim:
#   .\scripts\align-project.ps1 -Path D:\eski-proje -DryRun
#   .\scripts\align-project.ps1 -Path D:\eski-proje -Apply
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$Path,

    [string]$Name,

    [ValidateSet('auto', 'generic', 'rust', 'ts', 'py', 'delphi', 'go', 'dotnet')]
    [string]$Stack = 'auto',

    [switch]$Apply,

    [switch]$DryRun,

    [switch]$InitGit,

    [switch]$NormalizeBranches
)

# Uygulama: node scripts/keel.mjs align (scripts/lib/align-project.mjs). Bu betik yalnız argümanları aktarır.
$arguments = @('align', $Path, "--stack=$Stack")
if (-not [string]::IsNullOrWhiteSpace($Name)) { $arguments += "--name=$Name" }
if ($Apply) { $arguments += '--apply' }
if ($DryRun) { $arguments += '--dry-run' }
if ($InitGit) { $arguments += '--git' }
if ($NormalizeBranches) { $arguments += '--normalize-branches' }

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
