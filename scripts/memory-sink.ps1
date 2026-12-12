# memory-sink.ps1 — Tur notunu belleğe yazar: her zaman yerel JSONL, mem0 yapılandırıldıysa oraya da.
# Kullanım:
#   .\scripts\memory-sink.ps1 -Message "Add the window inventory" -Sha 23554a8 -Project <proje> -Next "..."
# mem0 için ortam: MEM0_BASE_URL + MEM0_API_KEY (yoksa yalnız yerel yazım; hata üretmez)
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$Message,

    [string]$Project = '',
    [string]$Sha = '',
    [string]$Next = '',
    [string]$State = 'TAMAM'
)

$ErrorActionPreference = 'Stop'

$root = (Resolve-Path -LiteralPath (Split-Path -Parent $PSScriptRoot)).Path
$stamp = (Get-Date).ToString('s')

$note = [ordered]@{
    at      = $stamp
    project = $Project
    state   = $State
    sha     = $Sha
    message = $Message
    next    = $Next
}

# ── 1) Yerel kayıt (her zaman) ────────────────────────────────────────────
$dir = Join-Path $root '.zwork/memory'
if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
$file = Join-Path $dir 'notes.jsonl'
$line = ($note | ConvertTo-Json -Compress -Depth 4)
[System.IO.File]::AppendAllText($file, $line + "`r`n", (New-Object System.Text.UTF8Encoding($false)))
Write-Host ('  bellek: ' + $file) -ForegroundColor DarkGray

# ── 2) mem0 (MCP varsa ondan, yoksa REST env'inden) ────────────────────────
$content = '[' + $Project + '] ' + $Message
if ($Sha) { $content += ' (sha ' + $Sha + ')' }
if ($Next) { $content += ' · sıradaki: ' + $Next }

# 2a) Zed ayarlarında mem0-mcp tanımlıysa: proxy'yi stdio ile çağır (anahtar bizim kodumuza girmez).
function Add-Mem0ViaMcp([string]$text, $meta) {
    $zed = Join-Path ([Environment]::GetFolderPath('ApplicationData')) 'Zed\settings.json'
    if (-not (Test-Path -LiteralPath $zed)) { return $false }
    try { $cfg = [System.IO.File]::ReadAllText($zed, [System.Text.Encoding]::UTF8) | ConvertFrom-Json } catch { return $false }
    $srv = $cfg.context_servers.'mem0-mcp'
    if (-not $srv -or -not $srv.command) { return $false }

    $msgFile = Join-Path $env:TEMP ('mem0-' + [guid]::NewGuid().ToString('N') + '.jsonl')
    $lines = @(
        (@{ jsonrpc = '2.0'; id = 1; method = 'initialize'; params = @{ protocolVersion = '2024-11-05'; capabilities = @{}; clientInfo = @{ name = 'memory-sink'; version = '1' } } } | ConvertTo-Json -Depth 6 -Compress),
        (@{ jsonrpc = '2.0'; method = 'notifications/initialized' } | ConvertTo-Json -Depth 6 -Compress),
        (@{ jsonrpc = '2.0'; id = 2; method = 'tools/call'; params = @{ name = 'add_memory'; arguments = @{ content = $text; metadata = $meta } } } | ConvertTo-Json -Depth 8 -Compress)
    )
    [System.IO.File]::WriteAllText($msgFile, (($lines -join "`n") + "`n"), (New-Object System.Text.UTF8Encoding($false)))

    $argList = @()
    foreach ($a in @($srv.args)) { if ($a) { $argList += ('"' + $a + '"') } }
    $cmd = '"' + $srv.command + '" ' + ($argList -join ' ') + ' < "' + $msgFile + '"'
    $raw = cmd /c $cmd 2>$null
    Remove-Item $msgFile -Force -ErrorAction SilentlyContinue
    return ($raw -match '"id":\s*2' -and $raw -notmatch '"error"')
}

$meta = $note
if (Add-Mem0ViaMcp -text $content -meta $meta) {
    Write-Host '  mem0  : yazıldı (MCP: mem0-mcp)' -ForegroundColor DarkGray
    exit 0
}

# 2b) MCP yoksa REST env'i
$base = $env:MEM0_BASE_URL
$key = $env:MEM0_API_KEY
if ([string]::IsNullOrWhiteSpace($base) -or [string]::IsNullOrWhiteSpace($key)) {
    Write-Host '  mem0  : atlandı (Zed\settings.json içinde mem0-mcp yok; MEM0_BASE_URL / MEM0_API_KEY de yok)' -ForegroundColor DarkGray
    exit 0
}

$body = @{
    messages = @(@{ role = 'user'; content = $content })
    user_id  = 'agent-env-setup'
    metadata = $meta
} | ConvertTo-Json -Depth 6 -Compress

try {
    $uri = $base.TrimEnd('/') + '/v1/memories/'
    $resp = Invoke-RestMethod -Uri $uri -Method Post -TimeoutSec 10 -ContentType 'application/json' `
        -Headers @{ Authorization = ('Token ' + $key) } -Body $body
    Write-Host '  mem0  : yazıldı' -ForegroundColor DarkGray
}
catch {
    Write-Host ('  mem0  : atlandı (' + $_.Exception.Message + ')') -ForegroundColor Yellow
}
exit 0
