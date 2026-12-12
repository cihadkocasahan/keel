# docs-site.ps1 — Standart MkDocs dokumantasyon iskeleti, build ve canli onizleme.
# Kullanim:
#   .\scripts\docs-site.ps1 -Action Init
#   .\scripts\docs-site.ps1 -Action Build [-Strict]
#   .\scripts\docs-site.ps1 -Action Serve [-Port 8899]
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateSet('Init', 'Build', 'Serve')]
    [string]$Action,

    [string]$Path = '',
    [int]$Port = 8899,
    [switch]$Strict
)

# Uygulama: node scripts/kit.mjs docs-site (scripts/lib/docs-site.mjs). Bu betik yalnız argümanları aktarır.
$rootArg = if ([string]::IsNullOrWhiteSpace($Path)) { Split-Path -Parent $PSScriptRoot } else { $Path }
$arguments = @('docs-site', $Action.ToLowerInvariant(), "--root=$rootArg", "--port=$Port")
if ($Strict) { $arguments += '--strict' }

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
