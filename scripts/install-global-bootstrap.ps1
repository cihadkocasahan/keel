# install-global-bootstrap.ps1 — ince Windows sarmalayicisi: node scripts/kit.mjs install --no-env --no-shim
# (yalniz global skill'ler: project-bootstrap, kit-kurulum). Tam makine kurulumu: node scripts/kit.mjs install
# Kullanim:
#   .\scripts\install-global-bootstrap.ps1
#   .\scripts\install-global-bootstrap.ps1 -Force                       (tum araclar)
#   .\scripts\install-global-bootstrap.ps1 -Targets "antigravity","codex"
[CmdletBinding()]
param(
    [switch]$Force,
    [string[]]$Targets = @()
)

$ErrorActionPreference = 'Stop'
$kit = Join-Path $PSScriptRoot 'kit.mjs'
$map = @{ '.agents' = 'agents'; 'antigravity' = 'antigravity'; 'gemini' = 'antigravity'; 'codex' = 'codex'; 'claude' = 'claude'; 'kiro' = 'kiro' }
$nodeArgs = @('install', '--no-env', '--no-shim')
if ($Force -and $Targets.Count -eq 0) { $nodeArgs += '--all' }
foreach ($t in $Targets) {
    if ($map.ContainsKey($t)) { $nodeArgs += ('--' + $map[$t]) }
    else { Write-Host ('[atlandi] ' + $t + ' (kit bu araci tanimiyor)') -ForegroundColor DarkGray }
}
& node $kit @nodeArgs
exit $LASTEXITCODE
