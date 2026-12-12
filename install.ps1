# install.ps1 — Tek satirlik (irm ... | iex) veya yerel kurulum betigi.
# Kullanim (yerel):
#   .\install.ps1 -SkipGit
#   .\install.ps1 -ProjectPath .\yeni-proje -Stack rust -SkipGit
# Kullanim (uzaktan irm ile):
#   $env:AGENT_KIT_REPO="https://github.com/<user>/agent-env-setup.git"; irm <raw-url>/install.ps1 | iex
[CmdletBinding()]
param(
    [string]$RepoUrl = $env:AGENT_KIT_REPO,

    [string]$InstallDir = $(if (-not [string]::IsNullOrWhiteSpace($env:AGENT_KIT_DIR)) { $env:AGENT_KIT_DIR } elseif ($PSScriptRoot -and (Test-Path -LiteralPath (Join-Path $PSScriptRoot 'scripts\init-project.ps1'))) { $PSScriptRoot } else { Join-Path $env:USERPROFILE '.agent-env-setup' }),

    [string]$ProjectPath = $env:AGENT_KIT_TARGET,

    [ValidateSet('auto', 'generic', 'rust', 'ts', 'py')]
    [string]$Stack = $(if (-not [string]::IsNullOrWhiteSpace($env:AGENT_KIT_STACK)) { $env:AGENT_KIT_STACK } else { 'auto' }),

    [switch]$SkipGit,

    [switch]$SkipGlobalSkill
)

$ErrorActionPreference = 'Stop'

if (-not $SkipGit) {
    if (Test-Path -LiteralPath (Join-Path $InstallDir '.git')) {
        Write-Host ('[kit] Guncelleniyor: ' + $InstallDir) -ForegroundColor Cyan
        & git -C $InstallDir pull --ff-only
    }
    elseif (-not [string]::IsNullOrWhiteSpace($RepoUrl)) {
        Write-Host ('[kit] Klonlaniyor: ' + $RepoUrl + ' -> ' + $InstallDir) -ForegroundColor Cyan
        $parent = Split-Path -Parent $InstallDir
        if ($parent -and (-not (Test-Path -LiteralPath $parent))) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
        & git clone --depth 1 $RepoUrl $InstallDir
    }
    elseif (-not (Test-Path -LiteralPath (Join-Path $InstallDir 'scripts\init-project.ps1'))) {
        throw "Kit bulunamadi ($InstallDir) ve -RepoUrl (AGENT_KIT_REPO) verilmedi."
    }
}

if (-not $SkipGlobalSkill) {
    $installer = Join-Path $InstallDir 'scripts\install-global-bootstrap.ps1'
    if (Test-Path -LiteralPath $installer) {
        & $installer
    }
}

if (-not [string]::IsNullOrWhiteSpace($ProjectPath)) {
    $hasFiles = (Test-Path -LiteralPath $ProjectPath) -and (@(Get-ChildItem -LiteralPath $ProjectPath -Force -ErrorAction SilentlyContinue).Count -gt 0)
    if ($hasFiles) {
        Write-Host ('[hizala] Mevcut klasor hizalaniyor: ' + $ProjectPath) -ForegroundColor Cyan
        & (Join-Path $InstallDir 'scripts\align-project.ps1') -Path $ProjectPath -Stack $Stack -Apply
    }
    else {
        $pName = Split-Path -Leaf $ProjectPath
        $st = if ($Stack -eq 'auto') { 'generic' } else { $Stack }
        Write-Host ('[kur] Yeni proje olusturuluyor: ' + $ProjectPath) -ForegroundColor Cyan
        & (Join-Path $InstallDir 'scripts\init-project.ps1') -Name $pName -Path $ProjectPath -Profile lite -Stack $st -InitGit -NonInteractive
    }
}

Write-Host '[tamam] agent-env-setup kurulumu hazir.' -ForegroundColor Green
