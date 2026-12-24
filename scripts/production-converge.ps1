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

# Uygulama: node scripts/keel.mjs production-converge (scripts/lib/rebuild.mjs). Bu betik yalnız argümanları aktarır.
$arguments = @('production-converge', ('--runs=' + $Runs), ('--scratch=' + $Scratch))
if ($Project) { $arguments += ('--project=' + $Project) }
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
