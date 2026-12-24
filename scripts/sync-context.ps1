# sync-context.ps1 - oturum acilis (Open) ve kapanis (Close) kontrolu.
# Kullanim:
#   powershell -ExecutionPolicy Bypass -File scripts\sync-context.ps1 -Mode Open [-Compact]
#   powershell -ExecutionPolicy Bypass -File scripts\sync-context.ps1 [-SkipVerify] [-Compact]

param(
    [ValidateSet('Open', 'Close')][string]$Mode = 'Close',
    [switch]$SkipVerify,
    [switch]$Compact,
    [string]$HandoffId
)

# Uygulama: node scripts/keel.mjs context (scripts/lib/context.mjs). Bu betik yalnız argümanları aktarır.
# Kök: keel.mjs kendi yerinden bulur (scripts/ veya .agents/bin/).
$arguments = @('context', $Mode.ToLowerInvariant())
if ($Compact) { $arguments += '--compact' }
if ($SkipVerify) { $arguments += '--skip-verify' }
if ($HandoffId) { $arguments += "--handoff-id=$HandoffId" }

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
