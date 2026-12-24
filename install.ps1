# install.ps1 — Windows kurulumu: Keel’i klonlar ya da gunceller, makine kurulumunu Node'a devreder
# (node scripts/keel.mjs install: KEEL_HOME + yapilandirma + araclara global skill). Sir istemez.
# Kullanim (yerel, Keel klonunun icinden):
#   .\install.ps1 -SkipGit
#   .\install.ps1 -Tools claude,codex -SkipGit
#   .\install.ps1 -ProjectPath D:\projects\yeni -Stack rust -SkipGit
# Kullanim (uzaktan irm ile):
#   $env:KEEL_KEEL_REPO="https://github.com/<user>/keel.git"; irm <raw-url>/install.ps1 | iex
# Kaldirmak: node <Keel>\scripts\keel.mjs uninstall
[CmdletBinding()]
param(
    [string]$RepoUrl = $(if (-not [string]::IsNullOrWhiteSpace($env:KEEL_KEEL_REPO)) { $env:KEEL_KEEL_REPO } else { $env:AGENT_KEEL_REPO }),

    [string]$InstallDir = $(if (-not [string]::IsNullOrWhiteSpace($env:KEEL_HOME)) { $env:KEEL_HOME } elseif (-not [string]::IsNullOrWhiteSpace($env:AGENT_KIT_DIR)) { $env:AGENT_KIT_DIR } elseif ($PSScriptRoot -and (Test-Path -LiteralPath (Join-Path $PSScriptRoot 'scripts\keel.mjs'))) { $PSScriptRoot } else { Join-Path $env:USERPROFILE '.keel' }),

    [string]$ProjectPath = $(if (-not [string]::IsNullOrWhiteSpace($env:KEEL_KEEL_TARGET)) { $env:KEEL_KEEL_TARGET } else { $env:AGENT_KEEL_TARGET }),

    [ValidateSet('auto', 'generic', 'rust', 'ts', 'py', 'go', 'delphi', 'dotnet')]
    [string]$Stack = $(if (-not [string]::IsNullOrWhiteSpace($env:KEEL_KEEL_STACK)) { $env:KEEL_KEEL_STACK } elseif (-not [string]::IsNullOrWhiteSpace($env:AGENT_KEEL_STACK)) { $env:AGENT_KEEL_STACK } else { 'auto' }),

    # Araclar: claude, codex, kiro, antigravity (bos: makinede bulunanlar)
    [string[]]$Tools = @(),

    [switch]$All,

    [switch]$SkipGit,

    [switch]$SkipGlobalSkill
)

$ErrorActionPreference = 'Stop'

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw 'Node 18 veya ustu gerekli: https://nodejs.org'
}
$nodeVersion = (& node -p 'process.versions.node') | Select-Object -First 1
if ([int]($nodeVersion -split '\.')[0] -lt 18) {
    throw ('Node 18 veya ustu gerekli (bulunan ' + $nodeVersion + '): https://nodejs.org')
}

if (-not $SkipGit) {
    if (Test-Path -LiteralPath (Join-Path $InstallDir '.git')) {
        Write-Host ('[Keel] Guncelleniyor: ' + $InstallDir) -ForegroundColor Cyan
        & git -C $InstallDir pull --ff-only
    }
    elseif (-not [string]::IsNullOrWhiteSpace($RepoUrl)) {
        Write-Host ('[Keel] Klonlaniyor: ' + $RepoUrl + ' -> ' + $InstallDir) -ForegroundColor Cyan
        $parent = Split-Path -Parent $InstallDir
        if ($parent -and (-not (Test-Path -LiteralPath $parent))) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
        & git clone $RepoUrl $InstallDir
    }
}
$Keel = Join-Path $InstallDir 'scripts\keel.mjs'
if (-not (Test-Path -LiteralPath $Keel)) {
    throw "Keel bulunamadi ($InstallDir) ve -RepoUrl (KEEL_KEEL_REPO) verilmedi."
}

if (-not $SkipGlobalSkill) {
    $installArgs = @('install')
    if ($All) { $installArgs += '--all' }
    foreach ($t in ($Tools | ForEach-Object { $_ -split ',' } | Where-Object { $_ })) { $installArgs += ('--' + $t.Trim()) }
    & node $Keel @installArgs
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

if (-not [string]::IsNullOrWhiteSpace($ProjectPath)) {
    $hasFiles = (Test-Path -LiteralPath $ProjectPath) -and (@(Get-ChildItem -LiteralPath $ProjectPath -Force -ErrorAction SilentlyContinue).Count -gt 0)
    if ($hasFiles) {
        Write-Host ('[hizala] Mevcut klasor hizalaniyor: ' + $ProjectPath) -ForegroundColor Cyan
        & node $Keel align $ProjectPath --apply
    }
    else {
        $pName = Split-Path -Leaf $ProjectPath
        Write-Host ('[kur] Yeni proje olusturuluyor: ' + $ProjectPath) -ForegroundColor Cyan
        & node $Keel init $pName --path $ProjectPath --profile lite --stack $Stack --git --non-interactive
    }
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

Write-Host '[tamam] Keel kurulumu hazir.' -ForegroundColor Green
