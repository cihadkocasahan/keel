# init-project.ps1 — Evrensel iskeleti o projeye özel doldurur (lite veya full profil).
# Kullanım:
#   .\scripts\init-project.ps1 -Name "Sipariş Servisi" -Path D:\projects\siparis-servisi -Profile lite -Stack rust -InitGit
#   .\scripts\init-project.ps1 -Name "Sipariş Servisi" -Profile full -NonInteractive
# Varsayılan profil lite. Uygulama Node'dadır: node scripts/keel.mjs init (ADR 0015/0016). -Path ve -Answers göreli
# verilirse Keel köküne göre çözülür. -Path yoksa lite Keel’in yanındaki <slug> klasörünü (etkileşimliyse sorar), full
# Keel içindeki projects/<slug> klasörünü kullanır. Hedef zaten projeyse (agent.config.json) kayıpsız hizalanır.
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$Name,

    [string]$Path,

    [string]$Answers,

    [ValidateSet('full', 'lite')]
    [string]$Profile = 'lite',

    [ValidateSet('auto', 'generic', 'rust', 'ts', 'py', 'delphi', 'go', 'dotnet')]
    [string]$Stack = 'auto',

    [switch]$InitGit,

    [switch]$NonInteractive,

    [switch]$Force,

    [switch]$WithDocs,
    [switch]$RecordAlignment
)

# Uygulama: node scripts/keel.mjs init (scripts/lib/init.mjs → runInitCommand). Bu betik yalnız argümanları aktarır.
$root = Split-Path -Parent $PSScriptRoot
function Get-KeelPath([string]$p) { if ([System.IO.Path]::IsPathRooted($p)) { $p } else { Join-Path $root $p } }
$arguments = @('init', $Name, ('--profile=' + $Profile), ('--stack=' + $Stack), '--align-if-project')
if ($Path) { $arguments += ('--path=' + (Get-KeelPath $Path)) }
elseif ($Profile -eq 'full') { $arguments += ('--destination=' + (Join-Path $root 'projects')) }
if ($Answers) { $arguments += ('--answers=' + (Get-KeelPath $Answers)) }
if ($InitGit) { $arguments += '--git' }
if ($Force) { $arguments += '--force' }
if ($WithDocs) { $arguments += '--docs' }
if ($NonInteractive) { $arguments += '--non-interactive' }
if ($RecordAlignment) { $arguments += '--align' }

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
