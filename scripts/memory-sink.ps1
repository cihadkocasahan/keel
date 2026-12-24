# memory-sink.ps1 — Tur notunu belleğe yazar: her zaman yerel JSONL, mem0 yapılandırıldıysa oraya da.
# Kullanım:
#   .\scripts\memory-sink.ps1 -Message "Add the window inventory" -Sha 23554a8 -Project <proje> -Next "..."
# mem0 için: Zed ayarlarında mem0-mcp veya ortamda MEM0_BASE_URL + MEM0_API_KEY (yoksa yalnız yerel yazım; hata üretmez)
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$Message,

    [string]$Project = '',
    [string]$Sha = '',
    [string]$Next = '',
    [string]$State = 'TAMAM'
)

# Uygulama: node scripts/keel.mjs memory-sink (scripts/lib/memory-sink.mjs). Bu betik yalnız argümanları aktarır.
$arguments = @('memory-sink', "--message=$Message", "--project=$Project", "--sha=$Sha", "--next=$Next", "--state=$State")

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
