# sync-kit.ps1 — Kiti kopyalara taşır: künyeli proje kit.mjs upgrade/adopt (ADR 0016), kit kopyası klasör kopyası.
# Kullanım:
#   .\scripts\sync-kit.ps1 -External D:\projects\x  # dış proje (kilit varsa upgrade, yoksa adopt)
#   .\scripts\sync-kit.ps1                      # kit içindeki yerel kits/*, projects/* kopyaları
#   .\scripts\sync-kit.ps1 -DryRun              # yalnız plan; fark varsa çıkış 2
#   .\scripts\sync-kit.ps1 -Only veri-api       # tek kopya (klasör adı veya proje/kit yolu)
#   .\scripts\sync-kit.ps1 -NoVerify            # verify'ı atla
[CmdletBinding()]
param(
    [string[]]$Only = @(),

    [string[]]$External = @(),

    [switch]$DryRun,

    [switch]$NoVerify,

    [switch]$SkipRootCheck
)

# Uygulama: node scripts/kit.mjs sync (scripts/lib/sync.mjs). Bu betik yalnız argümanları aktarır.
$arguments = @('sync')
$o = @($Only | Where-Object { -not [string]::IsNullOrWhiteSpace($_) })
if ($o.Count -gt 0) { $arguments += ('--only=' + ($o -join ',')) }
$e = @($External | Where-Object { -not [string]::IsNullOrWhiteSpace($_) })
if ($e.Count -gt 0) { $arguments += ('--external=' + ($e -join ',')) }
if ($DryRun) { $arguments += '--dry-run' }
if ($NoVerify) { $arguments += '--no-verify' }
if ($SkipRootCheck) { $arguments += '--skip-root-check' }

$node = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $node) {
    Write-Host '[ENGEL] Bu araç Node.js ister (ADR 0015). Node 18 veya üstünü kurun.' -ForegroundColor Red
    exit 2
}
$cli = Join-Path $PSScriptRoot 'kit.mjs'

# Göreli yollar PowerShell'in bulunduğu klasöre göre çözülsün.
[Environment]::CurrentDirectory = (Get-Location -PSProvider FileSystem).ProviderPath
# Tek ASCII argüman: yollar, tırnaklar ve Türkçe karakterler Windows PowerShell 5.1'de bozulmaz.
$payload = ConvertTo-Json -InputObject @($arguments) -Compress
$encoded = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($payload))
& $node.Source $cli "--powershell-args=$encoded"
exit $LASTEXITCODE
