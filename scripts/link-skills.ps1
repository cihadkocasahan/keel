# link-skills.ps1 — Zed/Cursor/Antigravity gibi `.agents/skills` okuyan platformlar için köprü kurar.
# Neden: Keel yetenekleri `skills/` altında; bu platformlar `<worktree>/.agents/skills` arıyor.
# Kopya değil köprü (Windows'ta junction): tek kaynak korunur.
# Kullanım:
#   .\scripts\link-skills.ps1                      # Keel kökü + yerel projects/* ve keels/*
#   .\scripts\link-skills.ps1 -Project projects/<proje>
# Uygulama: node scripts/link-skills.mjs --project <klasör> --targets agents (her hedef için).
[CmdletBinding()]
param(
    [string]$Project
)

$node = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $node) {
    Write-Host '[ENGEL] Bu araç Node.js ister (ADR 0015). Node 18 veya üstünü kurun.' -ForegroundColor Red
    exit 2
}
$root = (Resolve-Path -LiteralPath (Split-Path -Parent $PSScriptRoot)).Path

$targets = @()
if ($Project) {
    $p = $Project
    if (-not [IO.Path]::IsPathRooted($p)) { $p = Join-Path (Get-Location).Path $Project }
    if (-not (Test-Path -LiteralPath $p)) { $p = Join-Path $root $Project }
    if (-not (Test-Path -LiteralPath $p)) { Write-Host ('Hedef yok: ' + $Project) -ForegroundColor Red; exit 2 }
    $targets += (Resolve-Path -LiteralPath $p).Path
}
else {
    $targets += $root
    foreach ($group in @('projects', 'keels')) {
        $g = Join-Path $root $group
        if (Test-Path -LiteralPath $g) { $targets += (Get-ChildItem -LiteralPath $g -Directory | ForEach-Object { $_.FullName }) }
    }
}

$code = 0
foreach ($t in $targets) {
    if (-not (Test-Path -LiteralPath (Join-Path $t '.agents'))) { continue }
    & $node.Source (Join-Path $PSScriptRoot 'link-skills.mjs') --project $t --targets agents
    if ($LASTEXITCODE -ne 0) { $code = $LASTEXITCODE }
}
exit $code
