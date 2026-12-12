# docs-site.ps1 — Standart MkDocs dokumantasyon iskeleti, build ve canli onizleme.
# Kullanim:
#   .\scripts\docs-site.ps1 -Action Init
#   .\scripts\docs-site.ps1 -Action Build [-Strict]
#   .\scripts\docs-site.ps1 -Action Serve [-Port 8899]
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateSet('Init', 'Build', 'Serve')]
    [string]$Action,

    [string]$Path = '',
    [int]$Port = 8899,
    [switch]$Strict
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_lib.ps1')

if ([string]::IsNullOrWhiteSpace($Path)) { $Path = Split-Path -Parent $PSScriptRoot }
$root = (Resolve-Path -LiteralPath $Path).Path
$mkdocsYml = Join-Path $root 'mkdocs.yml'
$docsDir = Join-Path $root 'docs'
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Find-MkDocsCommand {
    $cmd = Get-Command mkdocs -ErrorAction SilentlyContinue
    if ($cmd) { return @{ Bin = $cmd.Source; Prefix = @() } }
    $py = Get-Command python -ErrorAction SilentlyContinue
    if ($py) {
        $prevPref = $ErrorActionPreference
        $ErrorActionPreference = 'Continue'
        try {
            & $py.Source -m mkdocs --version 2>&1 | Out-Null
            if ($LASTEXITCODE -eq 0) { return @{ Bin = $py.Source; Prefix = @('-m', 'mkdocs') } }
        } catch {} finally {
            $ErrorActionPreference = $prevPref
        }
    }
    return $null
}

switch ($Action) {
    'Init' {
        if (-not (Test-Path -LiteralPath $docsDir)) {
            New-Item -ItemType Directory -Path $docsDir -Force | Out-Null
        }

        $projName = Split-Path -Leaf $root
        $cfgPath = Join-Path $root 'agent.config.json'
        if (Test-Path -LiteralPath $cfgPath) {
            try {
                $cfg = [IO.File]::ReadAllText($cfgPath, [Text.Encoding]::UTF8) | ConvertFrom-Json
                if ($cfg.name) { $projName = [string]$cfg.name }
            } catch {}
        }

        $indexPath = Join-Path $docsDir 'index.md'
        if (-not (Test-Path -LiteralPath $indexPath)) {
            $indexTxt = @"
# $projName — Dokümantasyon

Bu dokümantasyon ``mkdocs.yml`` üzerinden üretilir ve kod değişiklikleriyle eşzamanlı güncellenir.

## Bölümler
- [Nasıl Güncellenir?](nasil-guncellenir.md)
- [Handoff](handoff.md)
"@
            [IO.File]::WriteAllText($indexPath, $indexTxt + [Environment]::NewLine, $utf8NoBom)
            Write-Host '[eklendi] docs/index.md' -ForegroundColor Green
        } else {
            Write-Host '[korundu] docs/index.md' -ForegroundColor DarkGray
        }

        $guidePath = Join-Path $docsDir 'nasil-guncellenir.md'
        if (-not (Test-Path -LiteralPath $guidePath)) {
            $guideTxt = @'
# Dokümantasyon Güncelleme Rehberi

Kod veya kontrat değişikliği yapan her ajan ilgili `docs/*.md` sayfasını **aynı commit'te** günceller.

## Adımlar

1. Değişen modül/kontratın `docs/` altındaki ilgili sayfasını güncelle (yoksa `mkdocs.yml` `nav:` altına ekle).
2. Gerçeklik ve drift kontrolünü çalıştır:
   ```powershell
   .\scripts\doc-check.ps1 -Strict
   ```
3. MkDocs derlemesini doğrula:
   ```powershell
   .\scripts\docs-site.ps1 -Action Build
   ```
4. Canlı önizleme için:
   ```powershell
   .\scripts\docs-site.ps1 -Action Serve -Port 8899
   ```
'@
            [IO.File]::WriteAllText($guidePath, $guideTxt + [Environment]::NewLine, $utf8NoBom)
            Write-Host '[eklendi] docs/nasil-guncellenir.md' -ForegroundColor Green
        } else {
            Write-Host '[korundu] docs/nasil-guncellenir.md' -ForegroundColor DarkGray
        }

        if (-not (Test-Path -LiteralPath $mkdocsYml)) {
            $ymlTxt = @"
site_name: $projName
docs_dir: docs
site_dir: site
nav:
  - Ana Sayfa: index.md
  - Nasıl Güncellenir: nasil-guncellenir.md
"@
            [IO.File]::WriteAllText($mkdocsYml, $ymlTxt + [Environment]::NewLine, $utf8NoBom)
            Write-Host '[eklendi] mkdocs.yml' -ForegroundColor Green
        } else {
            Write-Host '[korundu] mkdocs.yml' -ForegroundColor DarkGray
        }
        exit 0
    }

    'Build' {
        if (-not (Test-Path -LiteralPath $mkdocsYml)) {
            throw "mkdocs.yml bulunamadi ($root). Once .\scripts\docs-site.ps1 -Action Init calistirin."
        }
        $docCheck = Join-Path $root 'scripts\doc-check.ps1'
        if (Test-Path -LiteralPath $docCheck) {
            if ($Strict) {
                & powershell -NoProfile -ExecutionPolicy Bypass -File $docCheck -Path $root -Strict
            } else {
                & powershell -NoProfile -ExecutionPolicy Bypass -File $docCheck -Path $root
            }
            if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        }
        $mk = Find-MkDocsCommand
        if (-not $mk) {
            Write-Host '[UYARI] mkdocs kurulu degil (pip install mkdocs mkdocs-material).' -ForegroundColor Yellow
            if ($Strict) { exit 1 }
            exit 0
        }
        $args = @($mk.Prefix) + @('build', '-f', $mkdocsYml)
        if ($Strict) { $args += '--strict' }
        & $mk.Bin @args
        exit $LASTEXITCODE
    }

    'Serve' {
        if (-not (Test-Path -LiteralPath $mkdocsYml)) {
            throw "mkdocs.yml bulunamadi ($root). Once .\scripts\docs-site.ps1 -Action Init calistirin."
        }
        $mk = Find-MkDocsCommand
        if (-not $mk) {
            throw 'mkdocs kurulu degil. Kurulum: pip install mkdocs mkdocs-material'
        }
        $args = @($mk.Prefix) + @('serve', '-f', $mkdocsYml, '-a', "127.0.0.1:$Port")
        & $mk.Bin @args
        exit $LASTEXITCODE
    }
}
