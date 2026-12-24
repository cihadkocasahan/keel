# session.ps1 — Paralel ve sıralı AI ajan oturum takibi, kapsam kilidi ve devir kaydı.
# Kullanım:
#   .\scripts\session.ps1 -Action Start -Agent "claude-ui" -Scope "webui/,src/api.rs"
#   .\scripts\session.ps1 -Action Heartbeat -Id 20261205-034000-a1b2
#   .\scripts\session.ps1 -Action End -Id 20261205-034000-a1b2 -Summary "UI endpoints added" -Next "Run e2e tests"
#   .\scripts\session.ps1 -Action End -Id 20261205-034000-a1b2 -Merge   (izole oturumun dalını iş dalına birleştirir, ADR 0025)
#   .\scripts\session.ps1 -Action Release -Id 20261205-034000-a1b2 -Reason "stale session"
#   .\scripts\session.ps1 -Action List
#   .\scripts\session.ps1 -Action Remote -Mode On -Remote origin   (ayrı klonlar için uzak dal modu, ADR 0026)
#   .\scripts\session.ps1 -Action Merge -All   (uzak modda teslim edilen oturum dallarını iş dalına birleştirir)
<#
.SYNOPSIS
Oturum kaydeder, kapsamı denetler ve kimlikle devir yapar.
.EXAMPLE
Get-Help ./scripts/session.ps1 -Examples
.EXAMPLE
./scripts/session.ps1 -Action Start -Agent devralan -FromHandoff <kimlik>
.EXAMPLE
./scripts/session.ps1 -Action Start -Agent Keel-bakim -ScopeFrom ./Keel-yollari.txt
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateSet('Start', 'Heartbeat', 'End', 'Release', 'List', 'Show', 'Redact', 'Merge', 'Remote')]
    [string]$Action,

    [ValidateSet('', 'On', 'Off', 'Status')]
    [string]$Mode = '',
    [string]$Remote,
    [string]$Path = '.',
    [string]$Id,
    [string]$Agent,
    [string]$FromHandoff,
    [string]$ToAgent,
    [string]$Verification = '',
    [ValidateSet('', 'plan', 'build', 'verify', 'review', 'release')]
    [string]$Stage = '',
    [string]$Scope,
    [string]$ScopeFrom,
    [string]$Summary = '',
    [string]$Next = '',
    [string]$Reason = 'manual release',
    [int]$StaleHours = 4,
    [switch]$Force,
    [switch]$Isolate,
    [switch]$NoIsolate,
    [switch]$Merge,
    [switch]$SkipGates,
    [switch]$All
)

# Uygulama: node scripts/keel.mjs session (scripts/lib/session.mjs). Bu betik yalnız argümanları aktarır.
$arguments = @('session', $Action.ToLowerInvariant())
if ($Mode) { $arguments += $Mode.ToLowerInvariant() }
$arguments += "--path=$Path"
$options = [ordered]@{
    Id = 'id'; Agent = 'agent'; FromHandoff = 'from-handoff'; ToAgent = 'to-agent'; Verification = 'verification'
    Stage = 'stage'; Scope = 'scope'; ScopeFrom = 'scope-from'; Summary = 'summary'; Next = 'next'
    Reason = 'reason'; StaleHours = 'stale-hours'; Remote = 'remote'
}
foreach ($key in $options.Keys) {
    if ($PSBoundParameters.ContainsKey($key)) { $arguments += "--$($options[$key])=$($PSBoundParameters[$key])" }
}
if ($Force) { $arguments += '--force' }
if ($Isolate) { $arguments += '--isolate' }
if ($NoIsolate) { $arguments += '--no-isolate' }
if ($Merge) { $arguments += '--merge' }
if ($SkipGates) { $arguments += '--skip-gates' }
if ($All) { $arguments += '--all' }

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
if ($Action -notin @('Start', 'Show')) {
    & $node.Source $cli "--powershell-args=$encoded"
    exit $LASTEXITCODE
}
# Start kimliği ve Show JSON'u boru hattına gider (çağıran yakalar); diğer satırlar yalnız ekrana.
$previous = $null
try { $previous = [Console]::OutputEncoding; [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch { $previous = $null }
try { $lines = @(& $node.Source $cli "--powershell-args=$encoded") }
finally { if ($previous) { try { [Console]::OutputEncoding = $previous } catch { } } }
$code = $LASTEXITCODE
if ($Action -eq 'Show') {
    if ($code -eq 0) { $lines -join [Environment]::NewLine } else { $lines | ForEach-Object { Write-Host $_ } }
} elseif ($code -eq 0 -and $lines.Count) {
    $lines | Select-Object -SkipLast 1 | ForEach-Object { Write-Host $_ }
    $lines[-1]
} else {
    $lines | ForEach-Object { Write-Host $_ }
}
exit $code
