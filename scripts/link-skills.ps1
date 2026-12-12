# link-skills.ps1 — Zed/Cursor/Antigravity gibi `.agents/skills` okuyan platformlar için köprü kurar.
# Neden: kit yetenekleri `skills/` altında; bu platformlar `<worktree>/.agents/skills` arıyor.
# Kopya değil junction: tek kaynak korunur, iki kopya bakım derdi doğmaz.
# Kullanım:
#   .\scripts\link-skills.ps1                      # kit kökü + tüm projeler + kit kopyaları
#   .\scripts\link-skills.ps1 -Project projects/<proje>
[CmdletBinding()]
param(
    [string]$Project
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_lib.ps1')

$root = (Resolve-Path -LiteralPath (Split-Path -Parent $PSScriptRoot)).Path

$targets = @()
if ($Project) {
    $p = Resolve-AbsPath (Get-Location).Path $Project
    if (-not (Test-Path -LiteralPath $p)) { $p = Resolve-AbsPath $root $Project }
    if (-not (Test-Path -LiteralPath $p)) { throw "Hedef yok: $p" }
    $targets += (Resolve-Path -LiteralPath $p).Path
}
else {
    $targets += $root
    foreach ($group in @('projects', 'kits')) {
        $g = Join-Path $root $group
        if (Test-Path -LiteralPath $g) {
            $targets += (Get-ChildItem -LiteralPath $g -Directory | ForEach-Object { $_.FullName })
        }
    }
}

$made = 0
$kept = 0
$skipped = @()

foreach ($t in $targets) {
    $skills = Join-Path $t 'skills'
    $agents = Join-Path $t '.agents'
    if (-not (Test-Path -LiteralPath $skills) -or -not (Test-Path -LiteralPath $agents)) { continue }

    $link = Join-Path $agents 'skills'
    if (Test-Path -LiteralPath $link) {
        $item = Get-Item -LiteralPath $link -Force
        if ($item.LinkType -eq 'Junction') { $kept++; continue }
        $skipped += (Split-Path -Leaf $t)
        continue
    }

    New-Item -ItemType Junction -Path $link -Target $skills | Out-Null
    $made++
    Write-Host ('  junction: ' + (Split-Path -Leaf $t) + '\.agents\skills → skills') -ForegroundColor DarkGray
}

Write-Host ''
Write-Host ('link-skills: ' + $made + ' yeni, ' + $kept + ' zaten bağlı') -ForegroundColor Green
if ($skipped.Count -gt 0) {
    Write-Host ('  atlandı (gerçek klasör var): ' + ($skipped -join ', ')) -ForegroundColor Yellow
}
exit 0
