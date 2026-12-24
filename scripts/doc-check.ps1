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

# Uygulama: node scripts/keel.mjs doc-check (scripts/lib/doc-check.mjs). Bu betik yalnız argümanları aktarır.
# Kök verilmezse keel.mjs kendi yerinden bulur (scripts/ veya .agents/bin/).
$arguments = @('doc-check')
if (-not [string]::IsNullOrWhiteSpace($Path)) { $arguments += "--root=$Path" }
if ($Strict) { $arguments += '--strict' }

$node = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $node) {
    Write-Host '[ENGEL] Bu araç Node.js ister (ADR 0015). Node 18 veya üstünü kurun.' -ForegroundColor Red
    exit 2
}
$cli = Join-Path $PSScriptRoot 'keel.mjs'

# Göreli yollar PowerShell'in bulunduğu klasöre göre çözülsün.
[Environment]::CurrentDirectory = (Get-Location -PSProvider FileSystem).ProviderPath
# Tek ASCII argüman: yollar, tırnaklar ve Türkçe karakterler Windows PowerShell 5.1'de bozulmaz.
$payload = ConvertTo-Json -InputObject @($arguments) -Compress
$encoded = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($payload))
& $node.Source $cli "--powershell-args=$encoded"
exit $LASTEXITCODE
