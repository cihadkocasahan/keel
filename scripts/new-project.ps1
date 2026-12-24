# new-project.ps1 — Keel’den yeni bir full proje türetir (Keel dosyalarını kopyalar, dokümanları varsayılanlarla doldurur).
# Uygulama: node scripts/keel.mjs init "<Ad>" --profile full --destination <üst> --non-interactive (ADR 0015).
# Kullanım:
#   .\scripts\new-project.ps1 -Name "siparis-servisi"           # Keel içindeki projects/<slug>
#   .\scripts\new-project.ps1 -Name "demo" -Force -InitGit      # hedef varsa silip yeniden kurar
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$Name,

    [string]$Destination,

    [switch]$Force,

    [switch]$InitGit
)

$root = Split-Path -Parent $PSScriptRoot
if (-not $Destination) { $Destination = Join-Path $root 'projects' }
elseif (-not [System.IO.Path]::IsPathRooted($Destination)) { $Destination = Join-Path $root $Destination }
$arguments = @('init', $Name, '--profile=full', ('--destination=' + $Destination), '--non-interactive', '--new')
if ($Force) { $arguments += '--replace' }
if ($InitGit) { $arguments += '--git' }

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
