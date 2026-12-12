# session-retro.ps1 — Yerel oturum izleri ve doğrulama çıktılarından tekrarlayan tuzakları/iyileştirmeleri çıkarır.
# Kullanım:
#   .\scripts\session-retro.ps1
#   .\scripts\session-retro.ps1 -RunChecks -WriteReport
#   .\scripts\session-retro.ps1 -Path D:\projects\my-app -Json
[CmdletBinding()]
param(
    [string]$Path = '',
    [int]$Last = 50,
    [int]$StaleHours = 4,
    [switch]$RunChecks,
    [switch]$WriteReport,
    [switch]$Json
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_lib.ps1')

if ([string]::IsNullOrWhiteSpace($Path)) { $Path = Split-Path -Parent $PSScriptRoot }
$root = (Resolve-Path -LiteralPath $Path).Path

$agentsDir = Join-Path $root '.agents'
$logsDir = Join-Path $agentsDir 'logs'
$logFile = Join-Path $logsDir 'sessions.jsonl'
$notesFile = Join-Path $root '.zwork/memory/notes.jsonl'

# 1) Oturum kayıtlarını topla (sessions.json + sessions.jsonl, id bazlı en güncel kayıt)
$byId = [ordered]@{}
$stateSessions = @(Read-ProjectSessions $root)
foreach ($s in $stateSessions) {
    if ($s -and $s.id) { $byId[[string]$s.id] = $s }
}

if (Test-Path -LiteralPath $logFile -PathType Leaf) {
    $lines = @(Get-Content -LiteralPath $logFile -Encoding UTF8 | Select-Object -Last $Last)
    foreach ($ln in $lines) {
        if ([string]::IsNullOrWhiteSpace($ln)) { continue }
        try {
            $rec = $ln | ConvertFrom-Json
            if ($rec -and $rec.id) { $byId[[string]$rec.id] = $rec }
        } catch {}
    }
}

$allSessions = @($byId.Values)
$notesCount = 0
if (Test-Path -LiteralPath $notesFile -PathType Leaf) {
    $notesCount = @(Get-Content -LiteralPath $notesFile -Encoding UTF8 | Where-Object { -not [string]::IsNullOrWhiteSpace($_) }).Count
}

# 2) Metrikler
$activeCount = 0
$closedCount = 0
$releasedCount = 0
$unverifiedClosedCount = 0
$redactedCount = 0
$staleActive = New-Object System.Collections.Generic.List[object]
$claimedHandoffIds = New-Object System.Collections.Generic.HashSet[string]([StringComparer]::OrdinalIgnoreCase)
$agentCounts = [ordered]@{}
$stageCounts = [ordered]@{}
$scopeCounts = @{}
$durationSum = 0
$durationCount = 0
$failureMentions = New-Object System.Collections.Generic.List[object]

foreach ($s in $allSessions) {
    if ($s.fromHandoff) { [void]$claimedHandoffIds.Add([string]$s.fromHandoff) }

    $ag = if ($s.agent) { [string]$s.agent } else { 'unknown' }
    if ($agentCounts.Contains($ag)) { $agentCounts[$ag] = $agentCounts[$ag] + 1 }
    else { $agentCounts[$ag] = 1 }

    $stg = if ($s.stage) { [string]$s.stage } else { 'unknown' }
    if ($stageCounts.Contains($stg)) { $stageCounts[$stg] = $stageCounts[$stg] + 1 }
    else { $stageCounts[$stg] = 1 }

    if ($null -ne $s.durationSec -and [string]$s.durationSec -ne '') {
        try {
            $durationSum += [int]$s.durationSec
            $durationCount++
        } catch {}
    }

    foreach ($sc in @($s.scope)) {
        $scStr = [string]$sc
        if ([string]::IsNullOrWhiteSpace($scStr)) { continue }
        if ($scopeCounts.ContainsKey($scStr)) { $scopeCounts[$scStr] = $scopeCounts[$scStr] + 1 }
        else { $scopeCounts[$scStr] = 1 }
    }

    $st = [string]$s.status
    if ($st -eq 'active') {
        $activeCount++
        try {
            $hb = [datetime]::Parse([string]$s.heartbeatAt)
            if (((Get-Date) - $hb).TotalHours -ge $StaleHours) {
                [void]$staleActive.Add([PSCustomObject][ordered]@{
                    id          = [string]$s.id
                    agent       = $ag
                    heartbeatAt = [string]$s.heartbeatAt
                })
            }
        } catch {}
    } elseif ($st -eq 'closed') {
        $closedCount++
        if ([string]::IsNullOrWhiteSpace([string]$s.verification)) {
            $unverifiedClosedCount++
        }
    } elseif ($st -eq 'released') {
        $releasedCount++
    }

    $sumTxt = [string]$s.summary
    $nxtTxt = [string]$s.next
    $verTxt = [string]$s.verification
    if ($sumTxt.Contains('[gizlendi]') -or $nxtTxt.Contains('[gizlendi]') -or $verTxt.Contains('[gizlendi]')) {
        $redactedCount++
    }
    if ($sumTxt -cmatch '(?i)(hata|fail|error|bug|drift|timeout|cakisma|tekrar|block|engel|bozuk)') {
        [void]$failureMentions.Add([PSCustomObject][ordered]@{
            id      = [string]$s.id
            agent   = $ag
            summary = $sumTxt
        })
    }
}

$unclaimedHandoffs = New-Object System.Collections.Generic.List[object]
foreach ($s in $allSessions) {
    if ([string]$s.status -ne 'closed') { continue }
    $hasNext = (-not [string]::IsNullOrWhiteSpace([string]$s.toAgent)) -or (-not [string]::IsNullOrWhiteSpace([string]$s.next))
    if ($hasNext -and (-not $claimedHandoffIds.Contains([string]$s.id))) {
        [void]$unclaimedHandoffs.Add([PSCustomObject][ordered]@{
            id      = [string]$s.id
            from    = [string]$s.agent
            toAgent = [string]$s.toAgent
            next    = [string]$s.next
        })
    }
}

$hotspots = @(
    $scopeCounts.GetEnumerator() |
        Sort-Object -Property Value -Descending |
        Select-Object -First 5 |
        ForEach-Object { [PSCustomObject][ordered]@{ scope = $_.Key; count = $_.Value } }
)

# 3) İsteğe bağlı canlı doğrulama taraması (-RunChecks)
$liveFindings = New-Object System.Collections.Generic.List[string]
if ($RunChecks) {
    $verifyScript = Join-Path $root 'scripts/verify.ps1'
    if (Test-Path -LiteralPath $verifyScript -PathType Leaf) {
        $vLines = @(& powershell -NoProfile -ExecutionPolicy Bypass -File $verifyScript -Root $root -Compact 2>&1)
        foreach ($vl in $vLines) {
            $txt = [string]$vl
            if ($txt -cmatch '^\[(FAIL|WARN)\]') { [void]$liveFindings.Add($txt.Trim()) }
        }
    }
    $docCheckScript = Join-Path $root 'scripts/doc-check.ps1'
    if (Test-Path -LiteralPath $docCheckScript -PathType Leaf) {
        $dLines = @(& powershell -NoProfile -ExecutionPolicy Bypass -File $docCheckScript -Path $root 2>&1)
        foreach ($dl in $dLines) {
            $txt = ([string]$dl).Trim()
            if ($txt -cmatch '^\[(DRIFT|HAYALI/KIRIK REF|MKDOCS KIRIK NAV)\]') { [void]$liveFindings.Add($txt) }
        }
    }
}

# 4) Deterministik iyileştirme önerileri
$recommendations = New-Object System.Collections.Generic.List[string]
if ($staleActive.Count -gt 0 -or $releasedCount -gt 0) {
    [void]$recommendations.Add(("Bayat/serbest bırakılan oturum var (aktif bayat=$($staleActive.Count), released=$releasedCount): kapanışta session.ps1 -Action End alışkanlığını güçlendir."))
}
if ($unverifiedClosedCount -gt 0) {
    [void]$recommendations.Add("$unverifiedClosedCount oturum doğrulama kanıtı olmadan kapatılmış: End çağrısında -Verification parametresini zorunlu tut.")
}
if ($redactedCount -gt 0) {
    [void]$recommendations.Add("$redactedCount oturum kaydında hassas ifade maskelendi ([gizlendi]): özetlere sır/parola yazma.")
}
if ($unclaimedHandoffs.Count -gt 0) {
    [void]$recommendations.Add("$($unclaimedHandoffs.Count) açık devir (next/toAgent) henüz -FromHandoff ile devralınmadı.")
}
$hotDupes = @($hotspots | Where-Object { $_.count -ge 2 })
if ($hotDupes.Count -gt 0) {
    $topNames = ($hotDupes | ForEach-Object { "$($_.scope) ($($_.count)x)" }) -join ', '
    [void]$recommendations.Add("Sıcak kapsam noktaları ($topNames): paralel çakışmayı önlemek için alt modüllere böl.")
}
if ($failureMentions.Count -gt 0) {
    [void]$recommendations.Add("$($failureMentions.Count) oturum özetinde hata/drift/çakışma geçti: kök nedeni kalıcı kurala veya teste çevir.")
}
if ($liveFindings.Count -gt 0) {
    [void]$recommendations.Add("Canlı doğrulamada $($liveFindings.Count) bulgu var: düzeltmeden milestone kapatma.")
}
if ($recommendations.Count -eq 0) {
    [void]$recommendations.Add('Belirgin tekrarlayan anomali yok; oturum ve dogrulama disiplini saglikli.')
}

# 4b) Trace -> Kural taslağı önerileri
$ruleDrafts = New-Object System.Collections.Generic.List[string]
foreach ($hd in $hotDupes) {
    [void]$ruleDrafts.Add(("AGENTS.md / TEAM.md kural taslagi: ``$($hd.scope)`` ($($hd.count) oturum) ortak darbogaz; alt modullere ayir veya tek sorumlu ata."))
}
if ($unverifiedClosedCount -ge 2) {
    [void]$ruleDrafts.Add("AGENTS.md kural taslagi: Oturum kapanisinda ``-Verification`` kaniti bos birakilamaz ($unverifiedClosedCount dogrulamasiz kapanis).")
}
if ($redactedCount -ge 1) {
    [void]$ruleDrafts.Add("AGENTS.md R7 hatirlatma taslagi: Ozet/devir metinlerinde sir yerine yalniz env/ayar adi yaz ($redactedCount maskeleme).")
}
if ($failureMentions.Count -ge 2) {
    [void]$ruleDrafts.Add("AGENTS.md Bilinen Tuzaklar taslagi: Son oturumlarda $($failureMentions.Count) kez hata/drift/cakisma raporlandi; kok nedeni test kapisina ekle.")
}

$avgDurationSec = if ($durationCount -gt 0) { [int][Math]::Round($durationSum / $durationCount) } else { 0 }

$reportHash = [ordered]@{
    root                  = $root
    generatedAt           = (Get-Date).ToString('s')
    totalSessions         = $allSessions.Count
    activeCount           = $activeCount
    closedCount           = $closedCount
    releasedCount         = $releasedCount
    staleActive           = @($staleActive.ToArray())
    unverifiedClosedCount = $unverifiedClosedCount
    redactedCount         = $redactedCount
    unclaimedHandoffs     = @($unclaimedHandoffs.ToArray())
    agents                = ([PSCustomObject]$agentCounts)
    stageCounts           = ([PSCustomObject]$stageCounts)
    avgDurationSec        = $avgDurationSec
    hotspots              = @($hotspots)
    failureMentions       = @($failureMentions.ToArray())
    notesCount            = $notesCount
    liveFindings          = @($liveFindings.ToArray())
    recommendations       = @($recommendations.ToArray())
    ruleDrafts            = @($ruleDrafts.ToArray())
}
$report = [PSCustomObject]$reportHash

if ($WriteReport) {
    if (-not (Test-Path -LiteralPath $logsDir)) { New-Item -ItemType Directory -Path $logsDir -Force | Out-Null }
    $today = (Get-Date).ToString('yyyy-MM-dd')
    $mdPath = Join-Path $logsDir ("retro-$today.md")
    $mdLines = @(
        "# Oturum Retrospektif Raporu — $today",
        "",
        "- **Kök:** ``$root``",
        "- **Toplam oturum:** $($report.totalSessions) (aktif: $activeCount, kapalı: $closedCount, serbest: $releasedCount)",
        "- **Doğrulamasız kapanış:** $unverifiedClosedCount · **Maskelenen sır:** $redactedCount · **Bellek notu:** $notesCount",
        "",
        "## Sıcak Kapsamlar",
        $(if ($hotspots.Count -gt 0) { ($hotspots | ForEach-Object { "- ``$($_.scope)`` ($($_.count)x)" }) -join "`r`n" } else { "- (yok)" }),
        "",
        "## Öneriler",
        (($recommendations | ForEach-Object { "- $_" }) -join "`r`n")
    )
    if ($liveFindings.Count -gt 0) {
        $mdLines += @("", "## Canlı Bulgular", (($liveFindings | ForEach-Object { "- ``$_``" }) -join "`r`n"))
    }
    [System.IO.File]::WriteAllText($mdPath, ($mdLines -join "`r`n") + "`r`n", (New-Object System.Text.UTF8Encoding($false)))
    if (-not $Json) {
        Write-Host ("[rapor] $mdPath") -ForegroundColor Green
    }
}

if ($Json) {
    $report | ConvertTo-Json -Depth 6
    exit 0
}

Write-Host ('session-retro: ' + $root) -ForegroundColor Cyan
Write-Host ("  oturumlar : toplam=$($report.totalSessions) | aktif=$activeCount (bayat=$($staleActive.Count)) | kapali=$closedCount (dogrulamasiz=$unverifiedClosedCount) | serbest=$releasedCount") -ForegroundColor DarkGray
Write-Host ("  iz/bellek : maskelenen=$redactedCount | acik-devir=$($unclaimedHandoffs.Count) | bellek-notu=$notesCount | ort-sure=${avgDurationSec}sn") -ForegroundColor DarkGray
if ($hotspots.Count -gt 0) {
    $hsText = ($hotspots | ForEach-Object { "$($_.scope)($($_.count))" }) -join ', '
    Write-Host ("  sicak alan: $hsText") -ForegroundColor DarkCyan
}
if ($liveFindings.Count -gt 0) {
    Write-Host '  --- canli bulgular ---' -ForegroundColor Yellow
    foreach ($lf in $liveFindings) { Write-Host ("  $lf") -ForegroundColor Yellow }
}
Write-Host '  --- oneriler ---' -ForegroundColor Yellow
foreach ($rec in $recommendations) { Write-Host ("  - $rec") }
if ($ruleDrafts.Count -gt 0) {
    Write-Host '  --- kural taslaklari (trace->kural) ---' -ForegroundColor Magenta
    foreach ($rd in $ruleDrafts) { Write-Host ("  + $rd") -ForegroundColor Magenta }
}
exit 0
