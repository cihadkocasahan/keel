# session-retro.ps1 — Yerel oturum izleri ve doğrulama çıktılarından tekrarlayan tuzakları/iyileştirmeleri çıkarır.
# Kullanım:
#   .\scripts\session-retro.ps1
#   .\scripts\session-retro.ps1 -RunChecks -WriteReport
#   .\scripts\session-retro.ps1 -Path D:\projects\my-app -Json
[CmdletBinding()]
param(
    [string]$Path = '',
    [int]$Last = 50,
    [int]$StaleHours = 4,
    [switch]$RunChecks,
    [switch]$WriteReport,
    [switch]$Json
)

# Uygulama: node scripts/kit.mjs session-retro (scripts/lib/session-retro.mjs). Bu betik yalnız argümanları aktarır.
$rootArg = if ([string]::IsNullOrWhiteSpace($Path)) { Split-Path -Parent $PSScriptRoot } else { $Path }
$arguments = @('session-retro', "--root=$rootArg", "--last=$Last", "--stale-hours=$StaleHours")
if ($RunChecks) { $arguments += '--run-checks' }
if ($WriteReport) { $arguments += '--write-report' }
if ($Json) { $arguments += '--json' }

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
if (-not $Json) {
    & $node.Source $cli "--powershell-args=$encoded"
    exit $LASTEXITCODE
}
# -Json: rapor tek metin olarak boru hattına gider (ConvertFrom-Json ile okunur).
$previous = $null
try { $previous = [Console]::OutputEncoding; [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch { $previous = $null }
try { $lines = @(& $node.Source $cli "--powershell-args=$encoded") }
finally { if ($previous) { try { [Console]::OutputEncoding = $previous } catch { } } }
$code = $LASTEXITCODE
if ($code -eq 0) { $lines -join [Environment]::NewLine } else { $lines | ForEach-Object { Write-Host $_ } }
exit $code
