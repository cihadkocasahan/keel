# project-workflow.ps1 - Inspect project roles and verify delivery evidence.
# Ekip ve kapı profilini yazmak Node'un işidir: node scripts/keel.mjs init (lite) veya workflow-init (full).
[CmdletBinding()]
param(
    [ValidateSet('Inspect', 'Verify')][string]$Mode = 'Inspect',
    [string]$Path = '.',
    [ValidateSet('generic', 'rust', 'ts', 'py', 'delphi', 'go', 'dotnet')][string]$Stack = 'generic',
    [ValidateSet('Review', 'Release')][string]$Stage,
    [string]$Revision,
    [string]$Evidence,
    [string]$Candidate,
    [string[]]$Area
)

# Uygulama: node scripts/keel.mjs project-workflow (scripts/lib/project-workflow.mjs). Bu betik yalnız argümanları aktarır.
$arguments = @('project-workflow', $Mode.ToLowerInvariant(), "--path=$Path", "--stack=$Stack")
$options = [ordered]@{ Stage = 'stage'; Revision = 'revision'; Evidence = 'evidence'; Candidate = 'candidate' }
foreach ($key in $options.Keys) {
    if ($PSBoundParameters.ContainsKey($key)) { $arguments += "--$($options[$key])=$($PSBoundParameters[$key])" }
}
if ($Area) { $arguments += '--area-json=' + (ConvertTo-Json -InputObject @($Area) -Compress) }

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
# Çıktı satırları ekrana, Inspect JSON'u boru hattına; Node'un hata satırı istisna olarak fırlatılır.
$previous = $null
try { $previous = [Console]::OutputEncoding; [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch { $previous = $null }
$errors = New-Object System.Collections.Generic.List[string]
$json = New-Object System.Collections.Generic.List[string]
$ErrorActionPreference = 'Continue'
try {
    & $node.Source $cli "--powershell-args=$encoded" 2>&1 | ForEach-Object {
        if ($_ -is [System.Management.Automation.ErrorRecord]) { $errors.Add(([string]$_.Exception.Message).Trim()) }
        elseif ($Mode -eq 'Inspect' -and -not ([string]$_).StartsWith('[onizleme]')) { $json.Add([string]$_) }
        else { Write-Host $_ }
    }
    $code = $LASTEXITCODE
} finally {
    if ($previous) { try { [Console]::OutputEncoding = $previous } catch { } }
}
$ErrorActionPreference = 'Stop'
if ($code -ne 0) {
    $message = (@($errors | Where-Object { $_ }) -join [Environment]::NewLine) -replace '^project-workflow: ', ''
    if (-not $message) { $message = "project-workflow basarisiz: $code" }
    throw $message
}
if ($json.Count) { $json -join [Environment]::NewLine }
exit 0
