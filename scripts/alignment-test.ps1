# alignment-test.ps1 — "taze ajan hizalanma" testi: hafızasız bir ajan yalnız proje dosyalarından
# ne, nerede, sıradaki komut ve kapıları çıkarabiliyor mu?
# Kullanım:
#   .\scripts\alignment-test.ps1                      # proje doğur, denetle, temizle
#   .\scripts\alignment-test.ps1 -Keep                # üretileni silme (inceleme)
#   .\scripts\alignment-test.ps1 -Project projects/<proje> -AuditOnly
# Çıkış: 0 hizalı · 1 FAIL var
[CmdletBinding()]
param(
    [string]$Project = 'projects/_alignment-test',
    [switch]$AuditOnly,
    [switch]$Keep
)

# Uygulama: node scripts/keel.mjs alignment-test (scripts/lib/alignment-test.mjs). Bu betik yalnız argümanları aktarır.
$arguments = @('alignment-test', ('--project=' + $Project))
if ($AuditOnly) { $arguments += '--audit-only' }
if ($Keep) { $arguments += '--keep' }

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
