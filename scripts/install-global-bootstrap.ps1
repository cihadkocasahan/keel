# install-global-bootstrap.ps1 — project-bootstrap skill'ini bu PC'deki tum ajan dizinlerine kurar.
# Kullanim:
#   .\scripts\install-global-bootstrap.ps1
#   .\scripts\install-global-bootstrap.ps1 -Force
#   .\scripts\install-global-bootstrap.ps1 -Targets "antigravity",".agents","codex"
[CmdletBinding()]
param(
    [switch]$Force,
    [string[]]$Targets = @()
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$src = Join-Path $root 'skills\project-bootstrap\SKILL.md'
if (-not (Test-Path -LiteralPath $src)) {
    throw "Kaynak skill bulunamadi: $src"
}

$homeDir = $env:USERPROFILE
$all = [ordered]@{
    '.agents'     = "$homeDir\.agents\skills"
    'antigravity' = "$homeDir\.gemini\config\skills"
    'gemini'      = "$homeDir\.gemini\skills"
    'codex'       = "$homeDir\.codex\skills"
    'claude'      = "$homeDir\.claude\skills"
    'kiro'        = "$homeDir\.kiro\skills"
    'qoder'       = "$homeDir\.qoder\skills"
    'trae'        = "$homeDir\.trae\skills"
    'codebuddy'   = "$homeDir\.codebuddy\skills"
}

$ok = @()
$skipped = @()
foreach ($k in $all.Keys) {
    if ($Targets.Count -gt 0 -and $Targets -notcontains $k) { continue }
    $parent = $all[$k]
    if (-not $Force -and (-not (Test-Path -LiteralPath $parent))) {
        $skipped += "$k (dizin yok)"
        continue
    }
    $dest = Join-Path $parent 'project-bootstrap'
    if (-not (Test-Path -LiteralPath $dest)) { New-Item -ItemType Directory -Path $dest -Force | Out-Null }
    Copy-Item -LiteralPath $src -Destination (Join-Path $dest 'SKILL.md') -Force
    $ok += $k
}

Write-Host ('[global-skill] project-bootstrap kuruldu -> ' + $(if ($ok.Count -gt 0) { $ok -join ', ' } else { 'yok' })) -ForegroundColor Green
if ($skipped.Count -gt 0) {
    Write-Host ('[atlandi] ' + ($skipped -join '; ')) -ForegroundColor DarkGray
}
exit 0
