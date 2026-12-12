# workflow.ps1 - PowerShell entry point for the persistent workflow runner.
[CmdletBinding()]
param(
    [ValidateSet('Help', 'Start', 'List', 'Inspect', 'Follow', 'Claim', 'Heartbeat', 'Complete', 'Pause', 'Resume', 'Stop', 'Retry')]
    [string]$Action = 'Help',
    [string]$Path,
    [string]$Recipe,
    [string]$File,
    [string]$RunId,
    [string]$Step,
    [string]$Role,
    [string]$Actor,
    [string]$Claim,
    [int]$Lease,
    [string]$Result,
    [string]$Evidence,
    [int]$Extra,
    [int]$Seconds,
    [switch]$Confirm
)

$node = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $node) { throw 'Workflow için Node.js 20 veya üstü gerekli.' }

$runner = Join-Path $PSScriptRoot 'workflow.mjs'
if (-not (Test-Path -LiteralPath $runner -PathType Leaf)) { throw "Workflow yürütücüsü bulunamadı: $runner" }

$options = [ordered]@{
    Path = 'root'; Recipe = 'recipe'; File = 'file'; RunId = 'run'; Step = 'step'
    Role = 'role'; Actor = 'actor'; Claim = 'claim'; Lease = 'lease'; Result = 'result'
    Evidence = 'evidence'; Extra = 'extra'; Seconds = 'seconds'
}
$arguments = @($Action.ToLowerInvariant())
foreach ($key in $options.Keys) {
    if ($PSBoundParameters.ContainsKey($key)) { $arguments += "--$($options[$key])=$($PSBoundParameters[$key])" }
}
if ($Confirm) { $arguments += '--confirm' }

# A single ASCII transport argument preserves paths, quotes and Unicode on Windows PowerShell 5.1.
$payload = ConvertTo-Json -InputObject $arguments -Compress
$encoded = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($payload))
& $node.Source $runner "--powershell-args=$encoded"
exit $LASTEXITCODE
