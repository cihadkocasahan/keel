# new-project.ps1 — Kitten yeni bir full proje türetir (kit dosyalarını kopyalar, dokümanları varsayılanlarla doldurur).
# Tek uygulama Node'dadır: node scripts/kit.mjs init "<Ad>" --profile full --non-interactive (ADR 0015).
# Kullanım:
#   .\scripts\new-project.ps1 -Name "siparis-servisi"
#   .\scripts\new-project.ps1 -Name "demo" -Force -InitGit
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$Name,

    [string]$Destination,

    [switch]$Force,

    [switch]$InitGit
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_lib.ps1')

$root = Split-Path -Parent $PSScriptRoot
$slug = ConvertTo-Slug $Name
if ([string]::IsNullOrWhiteSpace($slug)) { throw "Proje adı boş olamaz: '$Name'" }

if (-not $Destination) { $Destination = Join-Path $root 'projects' }
if (-not [System.IO.Path]::IsPathRooted($Destination)) { $Destination = Join-Path $root $Destination }
$target = Join-Path $Destination $slug

if ((Test-Path -LiteralPath $target) -and (-not $Force)) {
    throw "Hedef klasör zaten var: $target`nÜzerine yazmak için -Force kullan."
}
if ((Test-Path -LiteralPath $target) -and $Force) {
    Remove-Item -LiteralPath $target -Recurse -Force
}

$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
    Write-Host '[ENGEL] Kurulum Node ister (ADR 0015: tek çalışma zamanı bağımlılığı). Node 18+ kurup tekrar çalıştırın.' -ForegroundColor Red
    exit 2
}
$nodeArgs = @((Join-Path $PSScriptRoot 'kit.mjs'), 'init', $Name, '--profile', 'full', '--path', $target, '--non-interactive')
if ($InitGit) { $nodeArgs += '--git' }
& $nodeCmd.Source @nodeArgs
exit $LASTEXITCODE
