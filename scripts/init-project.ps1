# init-project.ps1 — Evrensel iskeleti o projeye özel doldurur (lite veya full profil).
# Kullanım:
#   .\scripts\init-project.ps1 -Name "Sipariş Servisi" -Path D:\projects\siparis-servisi -Profile lite -Stack rust -InitGit
#   .\scripts\init-project.ps1 -Name "Sipariş Servisi" -Profile full -NonInteractive
# Varsayılan profil lite. İki profilin de tek uygulaması Node'dadır: node scripts/kit.mjs init [--profile full]
# (ADR 0015/0016). Mevcut proje (agent.config.json var) veya -RecordAlignment, --align ile kayıpsız hizalanır.
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$Name,

    [string]$Path,

    [string]$Answers,

    [ValidateSet('full', 'lite')]
    [string]$Profile = 'lite',

    [ValidateSet('auto', 'generic', 'rust', 'ts', 'py', 'delphi', 'go', 'dotnet')]
    [string]$Stack = 'auto',

    [switch]$InitGit,

    [switch]$NonInteractive,

    [switch]$Force,

    [switch]$WithDocs,
    [switch]$RecordAlignment
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_lib.ps1')

$root = Split-Path -Parent $PSScriptRoot
$slug = ConvertTo-Slug $Name
if ([string]::IsNullOrWhiteSpace($slug)) { throw "Proje adı boş olamaz: '$Name'" }

# Bu script kit kökünden çalışır.
$rootCard = Join-Path $root 'agent.config.json'
if (Test-Path -LiteralPath $rootCard) {
    $rootMeta = $null
    try { $rootMeta = [System.IO.File]::ReadAllText($rootCard, [System.Text.Encoding]::UTF8) | ConvertFrom-Json } catch { $rootMeta = $null }
    if ($rootMeta -and ([string]$rootMeta.kind -eq 'project')) {
        Write-Host ('init-project kit kökünden çalışır; bu klasör bir proje: ' + $root) -ForegroundColor Red
        Write-Host '  Proje tazelemesi için kit kökünde: .\scripts\sync-kit.ps1 -Only <proje>' -ForegroundColor Red
        exit 2
    }
}

# Hedef yol belirleme:
# - lite profilde varsayılan = kit dışı klasör ((Split-Path -Parent $root)\<slug>)
# - full profilde geriye uyumluluk için projects\<slug>
$defaultExternal = Join-Path (Split-Path -Parent $root) $slug
if (-not $Path) {
    if ($Profile -eq 'lite') {
        if (-not $NonInteractive) {
            $ansPath = Read-Host "Hedef proje klasörü (kit dışı önerilir) [$defaultExternal]"
            if ([string]::IsNullOrWhiteSpace($ansPath)) { $Path = $defaultExternal }
            else { $Path = Resolve-AbsPath $root $ansPath.Trim() }
        }
        else {
            $Path = $defaultExternal
        }
    }
    else {
        $Path = Join-Path $root ('projects/' + $slug)
        if (-not $NonInteractive) {
            Write-Host ('[NOT] -Path verilmediği için kit içi projects/ altına kuruluyor. Bağımsız proje için -Path "' + $defaultExternal + '" kullanın.') -ForegroundColor Yellow
        }
    }
}
else {
    $Path = Resolve-AbsPath $root $Path
}

# Tek uygulama Node'da (ADR 0015): kit.mjs init aynı yük listesini, şablonları ve project şemasını okur.
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
    Write-Host '[ENGEL] Kurulum Node ister (ADR 0015: tek çalışma zamanı bağımlılığı). Node 18+ kurup tekrar çalıştırın.' -ForegroundColor Red
    exit 2
}
$nodeArgs = @((Join-Path $PSScriptRoot 'kit.mjs'), 'init', $Name, '--path', $Path, '--stack', $Stack, '--profile', $Profile)
if ($InitGit) { $nodeArgs += '--git' }
if ($Force) { $nodeArgs += '--force' }
if ($WithDocs) { $nodeArgs += '--docs' }
if ($NonInteractive) { $nodeArgs += '--non-interactive' }
if ($Answers) { $nodeArgs += @('--answers', (Resolve-AbsPath $root $Answers)) }
if ($RecordAlignment -or (Test-Path -LiteralPath (Join-Path $Path 'agent.config.json'))) { $nodeArgs += '--align' }
& $nodeCmd.Source @nodeArgs
exit $LASTEXITCODE
