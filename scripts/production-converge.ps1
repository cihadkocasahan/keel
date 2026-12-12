# production-converge.ps1 — "Sil → üret → doğrula" hattını tekrarlar ve çıktının aynı olduğunu kanıtlar.
# Gerçek projeye dokunmaz: tarifi kaynaktan okur, geçici bir kopya doğurur, onu her turda siler.
# Kullanım:
#   .\scripts\production-converge.ps1                                  # 2 tur, projects/ altındaki ilk tarifli proje
#   .\scripts\production-converge.ps1 -Runs 3 -Project projects/veri-api
# Çıkış: 0 olgun (tüm turlar yeşil + birebir aynı) · 1 FAIL · 2 kararsız (çıktı değişti)
[CmdletBinding()]
param(
    [string]$Project = '',
    [int]$Runs = 2,
    [string]$Scratch = 'projects/_uretim-kontrol',
    [switch]$Keep
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_lib.ps1')

$root = (Resolve-Path -LiteralPath (Split-Path -Parent $PSScriptRoot)).Path
# -Project verilmezse projects/ altındaki ilk tarifli proje alınır; hiç yoksa ölçülecek şey yoktur.
if ([string]::IsNullOrWhiteSpace($Project)) {
    $found = @(Get-ChildItem -LiteralPath (Join-Path $root 'projects') -Directory -ErrorAction SilentlyContinue |
        Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName 'recipe/manifest.json') } | Sort-Object Name)
    if ($found.Count -eq 0) {
        Write-Host 'ÜRETİM: atlandı — projects/ altında tarifli (recipe/manifest.json) proje yok.' -ForegroundColor Yellow
        exit 0
    }
    $Project = 'projects/' + $found[0].Name
}
$srcAbs = Resolve-AbsPath $root $Project
if (-not (Test-Path -LiteralPath (Join-Path $srcAbs 'recipe/manifest.json'))) {
    Write-Host ('Tarif yok: ' + $Project + '\recipe\manifest.json — önce tarif yaz.') -ForegroundColor Red
    exit 2
}
$scratchAbs = Resolve-AbsPath $root $Scratch

# Karşılaştırma kümesi: üretilen içerik. Zaman damgası taşıyanlar (agent.config.json,
# INDEX.md, PROJE.md) dışarıda — determinizm iddiası içerik hakkındadır.
$patterns = @(
    'AGENTS.md', 'CONTEXT.md', 'CHANGELOG.md', 'README.md',
    'docs/handoff.md', 'docs/prd.md', 'docs/sprint-001.md',
    'specs/**/*.md', 'skills/*/SKILL.md', '.agents/rules/skills.local.rules'
)

function Get-ArtifactHash([string]$base) {
    $lines = @()
    foreach ($p in $patterns) {
        $full = Join-Path $base $p
        $items = @(Get-ChildItem -Path $full -File -Recurse -ErrorAction SilentlyContinue)
        foreach ($f in ($items | Sort-Object FullName)) {
            $rel = $f.FullName.Substring($base.Length).TrimStart('\', '/') -replace '\\', '/'
            $lines += ($rel + ':' + (Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash)
        }
    }
    $agg = ($lines | Sort-Object) -join "`n"
    $sha = [System.Security.Cryptography.SHA256]::Create()
    $bytes = $sha.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($agg))
    return ([System.BitConverter]::ToString($bytes) -replace '-', '')
}

$rows = @()
$hashes = @()
$verdict = 0
$lastFail = ''

Write-Host ''
Write-Host ('üretim kontrolü: ' + $Project) -ForegroundColor Cyan
Write-Host ('  geçici: ' + $scratchAbs + '  · tur: ' + $Runs) -ForegroundColor DarkGray

for ($i = 1; $i -le $Runs; $i++) {
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $log = & (Join-Path $PSScriptRoot 'rebuild-project.ps1') -Project $Project -Target $Scratch -Force 2>&1
    $code = $LASTEXITCODE
    $sw.Stop()

    $state = 'TAMAM'
    $hash = ''
    if ($code -ne 0) {
        $state = 'FAIL'
        $fails = @($log | Where-Object { $_ -match '^\[FAIL\]|FAIL' } | Select-Object -First 3)
        $lastFail = ($fails -join ' | ')
        $verdict = 1
    }
    else {
        $hash = Get-ArtifactHash $scratchAbs
        $hashes += $hash
    }

    $rows += [PSCustomObject]@{ Run = $i; State = $state; Hash = $(if ($hash) { $hash.Substring(0, 12) } else { '-' }); Seconds = [math]::Round($sw.Elapsed.TotalSeconds, 1) }
    Write-Host ('  tur ' + $i + ': ' + $state + '  ' + [math]::Round($sw.Elapsed.TotalSeconds, 1) + ' sn  ' + $(if ($hash) { 'sha ' + $hash.Substring(0, 12) } else { '' })) -ForegroundColor $(if ($code -eq 0) { 'Green' } else { 'Red' })

    if ($code -ne 0) { break }
}

if ($verdict -eq 0 -and $hashes.Count -eq $Runs) {
    $unique = @($hashes | Select-Object -Unique)
    if ($unique.Count -ne 1) {
        $verdict = 2
        Write-Host '  KARARSIZ: aynı tariften farklı çıktı.' -ForegroundColor Yellow
    }
}

Write-Host ''
Write-Host '──── özet ────' -ForegroundColor DarkGray
foreach ($r in $rows) { '  tur {0}: {1,-6} {2,5} sn  sha {3}' -f $r.Run, $r.State, $r.Seconds, $r.Hash }

if (-not $Keep) {
    if (Test-Path -LiteralPath $scratchAbs) {
        Get-ChildItem -LiteralPath $scratchAbs -Force -ErrorAction SilentlyContinue | ForEach-Object {
            Remove-Item -LiteralPath $_.FullName -Recurse -Force -ErrorAction SilentlyContinue
        }
    }
    & (Join-Path $root 'scripts/index.ps1') | Out-Null
    Write-Host '  geçici klasör temizlendi' -ForegroundColor DarkGray
}
else {
    Write-Host ('  korundu: ' + $scratchAbs) -ForegroundColor DarkGray
}

if ($verdict -eq 0) {
    Write-Host ('ÜRETİM: OLGUN — ' + $Runs + ' tur yeşil, çıktı birebir aynı.') -ForegroundColor Green
    exit 0
}
if ($verdict -eq 2) {
    Write-Host 'ÜRETİM: KARARSIZ — aynı tarif farklı çıktı verdi; zaman damgası veya sıra bağımlılığı ara.' -ForegroundColor Red
    exit 2
}
Write-Host ('ÜRETİM: FAIL — son hata: ' + $lastFail) -ForegroundColor Red
exit 1
