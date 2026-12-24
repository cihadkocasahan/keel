# team.ps1 — Ekip kapılarını sıraya bağlar: bir sonraki adım, önceki geçmeden "geçti" sayılmaz.
# "Birbirini bekleme" burada scriptle yapılır: kütük (ledger) + kapı komutu.
# Kullanım:
#   .\scripts\team.ps1 -Team keel-gelistirme            # durum + sıradaki adım
#   .\scripts\team.ps1 -Team keel-gelistirme -Pass 1    # 1. kapıyı geçti işaretle (önceki şart)
#   .\scripts\team.ps1 -Team keel-gelistirme -Pass 1 -Run   # kapı komutunu çalıştır, exit 0 ise geç
#   .\scripts\team.ps1 -Team keel-gelistirme -Fail 2 -Note "test kırmızı"
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$Team,

    [int]$Pass = 0,

    [int]$Fail = 0,

    [switch]$Run,

    [string]$Note = ''
)

# Uygulama: node scripts/keel.mjs team (scripts/lib/team.mjs). Bu betik yalnız argümanları aktarır.
$arguments = @('team', $Team)
if ($Pass -gt 0) { $arguments += "--pass=$Pass" }
if ($Fail -gt 0) { $arguments += "--fail=$Fail" }
if ($Run) { $arguments += '--run' }
if (-not [string]::IsNullOrWhiteSpace($Note)) { $arguments += "--note=$Note" }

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
