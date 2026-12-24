# flow-test.ps1 — uçtan uca akış testi: MCP ile proje doğuşu, şablon/skill/ekip üretimi ve kapılar (R14, R24, R23).
# Geçici bir Keel kopyasında koşar; Keel kökünü değiştirmez.
# Kullanım:
#   .\scripts\flow-test.ps1          # koş, sonunda geçici kopyayı sil
#   .\scripts\flow-test.ps1 -Keep    # geçici kopyayı inceleme için bırak
# Çıkış: 0 tamam · 1 FAIL var
[CmdletBinding()]
param(
    [switch]$Keep
)

# Uygulama: node scripts/keel.mjs flow-test (scripts/lib/flow-test.mjs). Bu betik yalnız argümanları aktarır.
$arguments = @('flow-test')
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
