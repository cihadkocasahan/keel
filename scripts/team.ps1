# team.ps1 — Ekip kapılarını sıraya bağlar: bir sonraki adım, önceki geçmeden "geçti" sayılmaz.
# "Birbirini bekleme" burada scriptle yapılır: kütük (ledger) + kapı komutu.
# Kullanım:
#   .\scripts\team.ps1 -Team kit-gelistirme            # durum + sıradaki adım
#   .\scripts\team.ps1 -Team kit-gelistirme -Pass 1    # 1. kapıyı geçti işaretle (önceki şart)
#   .\scripts\team.ps1 -Team kit-gelistirme -Pass 1 -Run   # kapı komutunu çalıştır, exit 0 ise geç
#   .\scripts\team.ps1 -Team kit-gelistirme -Fail 2 -Note "test kırmızı"
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$Team,

    [int]$Pass = 0,

    [int]$Fail = 0,

    [switch]$Run,

    [string]$Note = ''
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_lib.ps1')

$root = (Resolve-Path -LiteralPath (Split-Path -Parent $PSScriptRoot)).Path
$slug = ConvertTo-Slug $Team
$teamFile = Join-Path $root ('teams/' + $slug + '/TEAM.md')
if (-not (Test-Path -LiteralPath $teamFile)) { throw "Ekip bulunamadı: teams/$slug/TEAM.md" }

$text = [System.IO.File]::ReadAllText($teamFile, [System.Text.Encoding]::UTF8)

function Get-Block([string]$text, [string]$key) {
    $start = $text.IndexOf('<!-- @id:' + $key, [StringComparison]::Ordinal)
    if ($start -lt 0) { return '' }
    $openEnd = $text.IndexOf('-->', $start, [StringComparison]::Ordinal)
    if ($openEnd -lt 0) { return '' }
    $endIdx = $text.IndexOf('<!-- @end -->', $openEnd, [StringComparison]::Ordinal)
    if ($endIdx -lt 0) { return '' }
    return $text.Substring($openEnd + 3, $endIdx - ($openEnd + 3))
}

# ── Kapıları ayrıştır ────────────────────────────────────────────────────────
$gates = @()
$gateBlock = Get-Block $text 'GATES'
foreach ($line in ($gateBlock -split "`r?`n")) {
    $t = $line.Trim()
    if ([string]::IsNullOrWhiteSpace($t)) { continue }
    $cmd = ''
    $m = [regex]::Match($t, '`([^`]+)`')
    if ($m.Success) { $cmd = $m.Groups[1].Value }
    $expect = ''
    $i = $t.IndexOf([char]0x2192)
    if ($i -ge 0) { $expect = $t.Substring($i + 1).Trim() }
    $label = ($t -replace '`[^`]+`', '').Trim()
    $gates += [PSCustomObject]@{ Step = $gates.Count + 1; Label = $label; Command = $cmd; Expect = $expect }
}

if ($gates.Count -eq 0) { throw "Kapı bulunamadı: teams/$slug/TEAM.md §5" }

# ── Kütük ─────────────────────────────────────────────────────────────────---
$ledgerDir = Join-Path $root 'docs/team'
if (-not (Test-Path -LiteralPath $ledgerDir)) { New-Item -ItemType Directory -Path $ledgerDir -Force | Out-Null }
$ledgerPath = Join-Path $ledgerDir ($slug + '.json')

$ledger = $null
if (Test-Path -LiteralPath $ledgerPath) {
    $ledger = [System.IO.File]::ReadAllText($ledgerPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
}

$states = @{}
if ($ledger -and $ledger.steps) {
    foreach ($s in @($ledger.steps)) { $states[[int]$s.step] = $s }
}

function Save-Ledger {
    $list = @()
    foreach ($g in $gates) {
        $st = 'pending'
        $at = ''
        $note = ''
        if ($states.ContainsKey($g.Step)) {
            $st = [string]$states[$g.Step].status
            $at = [string]$states[$g.Step].at
            $note = [string]$states[$g.Step].note
        }
        $list += [PSCustomObject][ordered]@{
            step = $g.Step; gate = $g.Label; command = $g.Command; expect = $g.Expect
            status = $st; at = $at; note = $note
        }
    }
    $obj = [PSCustomObject][ordered]@{ team = $slug; updatedAt = (Get-Date).ToString('s'); steps = $list }
    [System.IO.File]::WriteAllText($ledgerPath, ($obj | ConvertTo-Json -Depth 6), (New-Object System.Text.UTF8Encoding($false)))
}

function Test-PreviousPassed([int]$step) {
    for ($i = 1; $i -lt $step; $i++) {
        if (-not $states.ContainsKey($i) -or [string]$states[$i].status -ne 'passed') { return $i }
    }
    return 0
}

# ── İşlem ────────────────────────────────────────────────────────────────────
Write-Host ''
Write-Host ('Ekip: ' + $slug + '  (kütük: ' + $ledgerPath.Substring($root.Length).TrimStart('\', '/') + ')') -ForegroundColor Cyan
Write-Host ''

if ($Pass -gt 0) {
    if ($Pass -gt $gates.Count) { throw ("Adım yok: $Pass (1.." + $gates.Count + ')') }
    $blocker = Test-PreviousPassed $Pass
    if ($blocker -gt 0) {
        Write-Host ("Bekleniyor: önce adım $blocker 'passed' olmalı. Sıra atlanamaz.") -ForegroundColor Yellow
        exit 2
    }

    $g = $gates[$Pass - 1]
    if ($Run) {
        if ([string]::IsNullOrWhiteSpace($g.Command)) { throw "Adım $Pass için komut yok." }
        $cmd = $g.Command
        if ($cmd -match '^scripts/') { $cmd = '.\\' + ($cmd -replace '/', '\') }
        $cmd = $cmd -replace '/', '\'
        Write-Host ('Kapı çalışıyor: ' + $cmd) -ForegroundColor DarkGray
        $child = $cmd + ' 2>&1; exit $LASTEXITCODE'
        # Araçlar ilerlemeyi stderr'e yazar (cargo, git); Stop modu bunu ölümcül hata sayıyordu.
        $prevEap = $ErrorActionPreference
        $ErrorActionPreference = 'Continue'
        try {
            $out = & powershell -NoProfile -ExecutionPolicy Bypass -Command $child 6>&1 | Out-String
        }
        finally {
            $ErrorActionPreference = $prevEap
        }
        $code = $LASTEXITCODE
        if ($code -ne 0) {
            Write-Host $out
            $states[$Pass] = [PSCustomObject]@{ step = $Pass; status = 'failed'; at = (Get-Date).ToString('s'); note = ('exit=' + $code) }
            Save-Ledger
            Write-Host ("Adım $Pass KIRMIZI (exit=$code) — sonraki adım açılmaz.") -ForegroundColor Red
            exit 1
        }
        Write-Host 'Kapı yeşil (exit=0).' -ForegroundColor Green
    }

    $states[$Pass] = [PSCustomObject]@{ step = $Pass; status = 'passed'; at = (Get-Date).ToString('s'); note = $Note }
    Save-Ledger
    Write-Host ("Adım $Pass geçti olarak yazıldı.") -ForegroundColor Green
}
elseif ($Fail -gt 0) {
    if ($Fail -gt $gates.Count) { throw ("Adım yok: $Fail") }
    $states[$Fail] = [PSCustomObject]@{ step = $Fail; status = 'failed'; at = (Get-Date).ToString('s'); note = $Note }
    Save-Ledger
    Write-Host ("Adım $Fail kırmızı olarak yazıldı: " + $Note) -ForegroundColor Yellow
}

# ── Durum tablosu ────────────────────────────────────────────────────────────
'{0,-4} {1,-42} {2,-9} {3}' -f '#', 'Kapı', 'Durum', 'Beklenen'
foreach ($g in $gates) {
    $st = 'pending'
    if ($states.ContainsKey($g.Step)) { $st = [string]$states[$g.Step].status }
    $color = 'DarkGray'
    if ($st -eq 'passed') { $color = 'Green' }
    elseif ($st -eq 'failed') { $color = 'Red' }
    $label = $g.Label
    if ($label.Length -gt 40) { $label = $label.Substring(0, 40) }
    $expect = $g.Expect
    if ($expect.Length -gt 46) { $expect = $expect.Substring(0, 46) }
    Write-Host ('{0,-4} {1,-42} {2,-9} {3}' -f $g.Step, $label, $st, $expect) -ForegroundColor $color
}

$next = 0
for ($i = 1; $i -le $gates.Count; $i++) {
    if (-not $states.ContainsKey($i) -or [string]$states[$i].status -ne 'passed') { $next = $i; break }
}

Write-Host ''
if ($next -eq 0) {
    Write-Host 'Tüm kapılar geçti — ekip işi kapanabilir.' -ForegroundColor Green
    exit 0
}
Write-Host ('Sıradaki: adım ' + $next + ' — ' + $gates[$next - 1].Label) -ForegroundColor Cyan
Write-Host ('  .\scripts\team.ps1 -Team ' + $slug + ' -Pass ' + $next + ' -Run')
exit 0
