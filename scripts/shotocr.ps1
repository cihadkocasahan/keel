# shotocr.ps1 - thin wrapper for scripts/shotocr.mjs (Windows convenience entry point)
# Kullanim: .\scripts\shotocr.ps1 <url|image> [--out png] [--width N] [--height N] [--browser yol]
$ErrorActionPreference = 'Stop'
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) { Write-Error 'node bulunamadi (PATH).'; exit 1 }
& node (Join-Path $PSScriptRoot 'shotocr.mjs') @args
exit $LASTEXITCODE
