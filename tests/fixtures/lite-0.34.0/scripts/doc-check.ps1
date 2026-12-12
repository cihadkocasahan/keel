# doc-check.ps1 — Dokuman gerceklik ve kod-dokuman senkron (drift) denetimi.
# Amac: ajanlarin kod degistirip dokumani unutmasi (geriden gelme) veya diskte olmayan
# dosya/script adlarini yazmasi (hayali dokuman) sorunlarini yakalamak.
# Kullanim:
#   .\scripts\doc-check.ps1
#   .\scripts\doc-check.ps1 -Path D:\projects\my-app -Strict
[CmdletBinding()]
param(
    [string]$Path = '',
    [switch]$Strict
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_lib.ps1')

if ([string]::IsNullOrWhiteSpace($Path)) { $Path = Split-Path -Parent $PSScriptRoot }
$root = (Resolve-Path -LiteralPath $Path).Path
$warns = 0
$fails = 0

Write-Host ('doc-check: ' + $root) -ForegroundColor Cyan

# 1) Kod degisti ama dokuman guncellenmedi mi? (Git working tree + son commit)
if (Test-Path -LiteralPath (Join-Path $root '.git')) {
    $dirty = @(& git -C $root status --porcelain 2>$null | ForEach-Object {
        if ($_.Length -gt 3) { $_.Substring(3).Trim() }
    })
    if ($dirty.Count -gt 0) {
        $codeChanged = @($dirty | Where-Object { $_ -cmatch '^(src|scripts|templates|\.agents|webui|frontend|src-tauri)/|^(Cargo\.toml|package\.json|pyproject\.toml)$' })
        $docChanged = @($dirty | Where-Object { $_ -cmatch '^(README\.md|CONTEXT\.md|CHANGELOG\.md|AGENTS\.md|docs/|specs/)' })
        if ($codeChanged.Count -gt 0 -and $docChanged.Count -eq 0) {
            Write-Host ('  [DRIFT] Kod/script degisti (' + $codeChanged.Count + ' dosya) ama hicbir dokuman (CONTEXT/CHANGELOG/README/docs) guncellenmedi.') -ForegroundColor Yellow
            $warns++
        }
    }
}

# 2) Dokumanlardaki somut dosya yolu referanslari gercekte diskte var mi?
$docFiles = @()
foreach ($top in @('README.md', 'CONTEXT.md', 'AGENTS.md')) {
    $p = Join-Path $root $top
    if (Test-Path -LiteralPath $p -PathType Leaf) { $docFiles += (Get-Item -LiteralPath $p) }
}
$docsDir = Join-Path $root 'docs'
if (Test-Path -LiteralPath $docsDir) {
    $docFiles += @(Get-ChildItem -LiteralPath $docsDir -Filter '*.md' -File -ErrorAction SilentlyContinue)
}

$checkedRefs = @{}
$brokenRefs = @()
$isKitRoot = $false
$cfgPath = Join-Path $root 'agent.config.json'
if (Test-Path -LiteralPath $cfgPath) {
    try {
        $cfg = Get-Content -LiteralPath $cfgPath -Raw -Encoding UTF8 | ConvertFrom-Json
        if ($cfg.kind -eq 'kit') { $isKitRoot = $true }
    } catch {}
}

foreach ($df in $docFiles) {
    $lines = [System.IO.File]::ReadAllLines($df.FullName, [System.Text.Encoding]::UTF8)
    $inFence = $false
    foreach ($line in $lines) {
        if ($line -match '^\s*(```|~~~)') { $inFence = -not $inFence; continue }
        if ($inFence) { continue }
        # Backtick icindeki somut proje yollari: scripts/x.ps1, src/x.rs, .agents/x.md, teams/x/TEAM.md, docs/x.md
        $matches = [regex]::Matches($line, '`((?:\.?agents|scripts|src|docs|teams|templates|skills)/[A-Za-z0-9_.\-/]+\.[A-Za-z0-9]+)`')
        foreach ($m in $matches) {
            $rel = $m.Groups[1].Value
            # Ornek / sablon yer tutucularini ve runtime-olusan dosyalari atla
            if ($rel -match '<|>|\*|NNN|example|foo|bar|baz|/x\.|/X\.|sessions\.json|sessions\.jsonl') { continue }
            if ($isKitRoot -and ($rel -match '^src/|project-workflow\.json|teams/project-delivery/|docs/index\.md|docs/nasil-guncellenir\.md')) { continue }
            $key = ($df.Name + ' -> ' + $rel)
            if ($checkedRefs.ContainsKey($key)) { continue }
            $checkedRefs[$key] = $true
            $fullRef = Join-Path $root ($rel -replace '/', [IO.Path]::DirectorySeparatorChar)
            if (-not (Test-Path -LiteralPath $fullRef)) {
                $brokenRefs += $key
            }
        }
    }
}

if ($brokenRefs.Count -gt 0) {
    foreach ($br in ($brokenRefs | Select-Object -First 15)) {
        Write-Host ('  [HAYALI/KIRIK REF] ' + $br + ' (diskte yok)') -ForegroundColor Yellow
    }
    if ($brokenRefs.Count -gt 15) {
        Write-Host ('  ... +' + ($brokenRefs.Count - 15) + ' kirik referans') -ForegroundColor Yellow
    }
    $warns += $brokenRefs.Count
} else {
    Write-Host ('  [OK] Somut dokuman dosya referanslari dogrulandi (' + $checkedRefs.Count + ' kontrol).') -ForegroundColor Green
}

# 3) mkdocs.yml varsa nav: hedeflerinin docs/ altinda varligini kontrol et
$mkdocsPath = Join-Path $root 'mkdocs.yml'
if (Test-Path -LiteralPath $mkdocsPath -PathType Leaf) {
    $mkLines = [System.IO.File]::ReadAllLines($mkdocsPath, [System.Text.Encoding]::UTF8)
    $mkDocsDir = 'docs'
    foreach ($ml in $mkLines) {
        if ($ml -match '^\s*docs_dir:\s*(.+)$') { $mkDocsDir = $Matches[1].Trim().Trim('"', "'") }
    }
    $mkBroken = @()
    $mkChecked = 0
    foreach ($ml in $mkLines) {
        if ($ml -match ':\s*([A-Za-z0-9_.\-/]+\.md)\s*$') {
            $relMd = $Matches[1].Trim()
            $mkChecked++
            $fullMd = Join-Path (Join-Path $root $mkDocsDir) ($relMd -replace '/', [IO.Path]::DirectorySeparatorChar)
            if (-not (Test-Path -LiteralPath $fullMd -PathType Leaf)) {
                $mkBroken += $relMd
            }
        }
    }
    if ($mkBroken.Count -gt 0) {
        foreach ($mb in $mkBroken) {
            Write-Host ("  [MKDOCS KIRIK NAV] mkdocs.yml -> $mkDocsDir/$mb (diskte yok)") -ForegroundColor Yellow
        }
        $warns += $mkBroken.Count
    } else {
        Write-Host ("  [OK] mkdocs.yml nav hedefleri dogrulandi ($mkChecked sayfa).") -ForegroundColor Green
    }
}

if ($Strict -and ($warns -gt 0 -or $fails -gt 0)) {
    Write-Host ("doc-check: BASARISIZ (uyari=$warns, hata=$fails)") -ForegroundColor Red
    exit 1
}

Write-Host ("doc-check: TAMAM (uyari=$warns)") -ForegroundColor Green
exit 0
