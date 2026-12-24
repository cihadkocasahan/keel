# index.ps1 — Deponun makine üretimli dizini: ne nerede + tekrar raporu.
# Kullanım:
#   .\scripts\index.ps1            # INDEX.md üretir/günceller
#   .\scripts\index.ps1 -Check     # INDEX.md güncel mi (CI kapısı: 0 güncel, 1 bayat)
#   .\scripts\index.ps1 -Json      # özet JSON (stdout)
[CmdletBinding()]
param(
    [switch]$Check,
    [switch]$Json,
    [string]$Out = 'INDEX.md',
    [string]$Root
)

# Uygulama: node scripts/keel.mjs index (scripts/lib/index.mjs). Bu betik yalnız argümanları aktarır.
# Kök verilmezse keel.mjs kendi yerinden bulur (scripts/ veya .agents/bin/).
$arguments = @('index', "--out=$Out")
if (-not [string]::IsNullOrWhiteSpace($Root)) { $arguments += "--root=$Root" }
if ($Check) { $arguments += '--check' }
if ($Json) { $arguments += '--json' }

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
