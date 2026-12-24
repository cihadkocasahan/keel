# rebuild-project.ps1 — Bir projeyi kendi recipe/ tarifinden sıfırdan yeniden üretir.
# Kullanım:
#   .\scripts\rebuild-project.ps1 -Project projects/<proje> -DryRun
#   .\scripts\rebuild-project.ps1 -Project projects/<proje> -Force
#   .\scripts\rebuild-project.ps1 -Project projects/<proje> -Target projects/_uretim-testi -Force
# Çıkış: 0 yeniden üretildi ve kapılar yeşil · 1 FAIL · 2 kullanım hatası
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$Project,

    # Tarifin kaynağı başka, üretim yeri başka olsun: gerçek projeyi yıkmadan doğrulama.
    [string]$Target,

    [switch]$Force,

    [switch]$DryRun
)

# Uygulama: node scripts/keel.mjs rebuild (scripts/lib/rebuild.mjs). Bu betik yalnız argümanları aktarır.
$arguments = @('rebuild', ('--project=' + $Project))
if ($Target) { $arguments += ('--target=' + $Target) }
if ($Force) { $arguments += '--force' }
if ($DryRun) { $arguments += '--dry-run' }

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
