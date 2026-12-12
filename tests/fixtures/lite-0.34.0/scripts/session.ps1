# session.ps1 — Paralel ve sıralı AI ajan oturum takibi, kapsam kilidi ve devir kaydı.
# Kullanım:
#   .\scripts\session.ps1 -Action Start -Agent "claude-ui" -Scope "webui/,src/api.rs"
#   .\scripts\session.ps1 -Action Heartbeat -Id 20261205-034000-a1b2
#   .\scripts\session.ps1 -Action End -Id 20261205-034000-a1b2 -Summary "UI endpoints added" -Next "Run e2e tests"
#   .\scripts\session.ps1 -Action Release -Id 20261205-034000-a1b2 -Reason "stale session"
#   .\scripts\session.ps1 -Action List
<#
.SYNOPSIS
Oturum kaydeder, kapsamı denetler ve kimlikle devir yapar.
.EXAMPLE
Get-Help ./scripts/session.ps1 -Examples
.EXAMPLE
./scripts/session.ps1 -Action Start -Agent devralan -FromHandoff <kimlik>
.EXAMPLE
./scripts/session.ps1 -Action Start -Agent kit-bakim -ScopeFrom ./kit-yollari.txt
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateSet('Start', 'Heartbeat', 'End', 'Release', 'List', 'Show', 'Redact')]
    [string]$Action,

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
    [switch]$Force
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_lib.ps1')

$root = (Resolve-Path -LiteralPath $Path).Path
$agentsDir = Join-Path $root '.agents'
$logsDir = Join-Path $agentsDir 'logs'
$sessionsFile = Join-Path $agentsDir 'sessions.json'
$logFile = Join-Path $logsDir 'sessions.jsonl'

if (-not (Test-Path -LiteralPath $agentsDir)) { New-Item -ItemType Directory -Path $agentsDir -Force | Out-Null }
if (-not (Test-Path -LiteralPath $logsDir)) { New-Item -ItemType Directory -Path $logsDir -Force | Out-Null }

function Normalize-ScopeItem([string]$s) {
    $n = ($s.Trim() -replace '\\', '/') -replace '^\./', ''
    if ($n -eq '*') { return $n }
    if ($n -match '(^/|:|\*|\?|(^|/)\.{1,2}(/|$))') {
        throw "Kapsam göreli bir dosya veya dizin olmalıdır: $s"
    }
    return $n.TrimEnd('/')
}

function Test-ScopeOverlap([string[]]$a, [string[]]$b) {
    foreach ($x in $a) {
        if ([string]::IsNullOrWhiteSpace($x)) { continue }
        foreach ($y in $b) {
            if ([string]::IsNullOrWhiteSpace($y)) { continue }
            if ((Test-SessionPathWithin $x $y) -or (Test-SessionPathWithin $y $x)) { return $true }
        }
    }
    return $false
}

function Find-ClosedSession([string]$SessionId) {
    $entry = $state.sessions | Where-Object { $_.id -eq $SessionId -and $_.status -eq 'closed' } | Select-Object -First 1
    if ($entry -or -not (Test-Path -LiteralPath $logFile)) { return $entry }
    foreach ($line in Get-Content -LiteralPath $logFile -Encoding UTF8) {
        try { $record = $line | ConvertFrom-Json } catch { continue }
        if ($record.id -eq $SessionId -and $record.status -eq 'closed') { return $record }
    }
}

function Write-Sessions($state) {
    foreach ($record in $state.sessions) { [void](Protect-SessionRecord $record) }
    $json = $state | ConvertTo-Json -Depth 6
    Write-AtomicProjectText $sessionsFile ($json + [Environment]::NewLine)

}

function Append-SessionLog($entry) {
    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    $line = ($entry | ConvertTo-Json -Compress -Depth 6) + [Environment]::NewLine
    try { [System.IO.File]::AppendAllText($logFile, $line, $utf8NoBom) }
    catch { Write-Warning "Oturum geçmişi güncellenemedi: $_" }
}

$coordinationLock = Open-ProjectCoordinationLock $root
try {
    $state = [PSCustomObject]@{ schema = 1; sessions = @(Read-ProjectSessions $root) }
    $now = (Get-Date).ToString('s')

    switch ($Action) {
        'Start' {
            if ([string]::IsNullOrWhiteSpace($Agent)) { throw 'Start icin -Agent zorunludur.' }
            if ($Scope -and $ScopeFrom) { throw '-Scope ile -ScopeFrom birlikte kullanılamaz.' }
            $scopeItems = @(if ($ScopeFrom) { Read-ProjectPathList $ScopeFrom } elseif ($Scope) { $Scope -split ',' })
            $effectiveStage = if ($Stage) { $Stage } else { 'plan' }
            if ($FromHandoff) {
                $source = Find-ClosedSession $FromHandoff
                if (-not $source) { throw "Devir bulunamadı: $FromHandoff" }
                if ($source.toAgent -and $source.toAgent -ne $Agent.Trim()) { throw "Devir $($source.toAgent) için ayrılmış." }
                if ($state.sessions | Where-Object { $_.fromHandoff -eq $FromHandoff }) { throw "Devir daha önce alındı: $FromHandoff" }
                if (-not $scopeItems.Count) { $scopeItems = @($source.scope) }
                if ((-not $Stage) -and $source.stage) { $effectiveStage = [string]$source.stage }
            }
            if (-not $scopeItems.Count) { throw 'Start için -Scope, -ScopeFrom veya -FromHandoff zorunludur.' }

            $scopeList = @($scopeItems | ForEach-Object { Normalize-ScopeItem $_ } | Where-Object { $_ })
            if ($scopeList.Count -eq 0) { throw 'Gecerli en az bir kapsam belirtilmelidir.' }

            $active = @($state.sessions | Where-Object { $_.status -eq 'active' })
            foreach ($s in $active) {
                $otherScope = @($s.scope | ForEach-Object { Normalize-ScopeItem $_ })
                if (Test-ScopeOverlap $scopeList $otherScope) {
                    $msg = ("Kapsam cakismasi! Aktif oturum: {0} ({1}) -> kapsam: {2}" -f $s.id, $s.agent, ($otherScope -join ', '))
                    if (-not $Force) {
                        Write-Host "[ENGEL] $msg" -ForegroundColor Red
                        exit 1
                    }
                    Write-Host "[UYARI] -Force ile gecildi: $msg" -ForegroundColor Yellow
                }
            }

            $branch = '-'
            if (Test-Path -LiteralPath (Join-Path $root '.git')) {
                $b = (& git -C $root symbolic-ref --quiet --short HEAD)
                if ($LASTEXITCODE -eq 0 -and -not [string]::IsNullOrWhiteSpace($b)) { $branch = $b.Trim() }
            }

            $sessionId = (Get-Date).ToString('yyyyMMdd-HHmmss') + '-' + [guid]::NewGuid().ToString('N')

            $newSess = [PSCustomObject][ordered]@{
                id          = $sessionId
                agent       = $Agent.Trim()
                scope       = $scopeList
                branch      = $branch
                stage       = $effectiveStage
                fromHandoff = $FromHandoff
                startedAt   = $now
                heartbeatAt = $now
                status      = 'active'
                summary     = ''
                next        = ''
                endedAt     = ''
            }

            $state.sessions = @($state.sessions) + $newSess
            Write-Sessions $state
            Write-Host ("[session] baslatildi: {0} (agent={1}, kapsam={2})" -f $sessionId, $Agent, ($scopeList -join ', ')) -ForegroundColor Green
            Write-Output $sessionId
        }

        'Heartbeat' {
            if ([string]::IsNullOrWhiteSpace($Id)) { throw 'Heartbeat icin -Id zorunludur.' }
            $found = $false
            foreach ($s in @($state.sessions)) {
                if ($s.id -eq $Id -and $s.status -eq 'active') {
                    $s.heartbeatAt = $now
                    if ($Stage) { $s | Add-Member -NotePropertyName stage -NotePropertyValue $Stage -Force }
                    $found = $true
                }
            }
            if (-not $found) { throw "Aktif oturum bulunamadi: $Id" }
            Write-Sessions $state
            Write-Host "[session] heartbeat guncellendi: $Id" -ForegroundColor DarkCyan
        }

        'End' {
            if ([string]::IsNullOrWhiteSpace($Id)) { throw 'End icin -Id zorunludur.' }
            if ($ToAgent -and ([string]::IsNullOrWhiteSpace($Summary) -or [string]::IsNullOrWhiteSpace($Next))) {
                throw 'Hedef ajana devir için -Summary ve -Next zorunludur.'
            }
            $targetSess = $null
            foreach ($s in @($state.sessions)) {
                if ($s.id -eq $Id -and $s.status -eq 'active') {
                    $s.status = 'closed'
                    $s.endedAt = $now
                    $s.heartbeatAt = $now
                    $s.summary = $Summary
                    $s.next = $Next
                    $s | Add-Member -NotePropertyName toAgent -NotePropertyValue $ToAgent -Force
                    $s | Add-Member -NotePropertyName verification -NotePropertyValue $Verification -Force
                    $endStage = if ($Stage) { $Stage } elseif ($s.stage) { [string]$s.stage } elseif ($Verification) { 'verify' } else { 'build' }
                    $s | Add-Member -NotePropertyName stage -NotePropertyValue $endStage -Force
                    $durSec = 0
                    try { $durSec = [int][Math]::Max(0, ((Get-Date) - [datetime]::Parse([string]$s.startedAt)).TotalSeconds) } catch {}
                    $s | Add-Member -NotePropertyName durationSec -NotePropertyValue $durSec -Force
                    $changedCount = 0
                    $revision = ''
                    if (Test-Path -LiteralPath (Join-Path $root '.git')) {
                        $revision = & git -C $root rev-parse --verify --quiet HEAD
                        $changedCount = @(& git -C $root status --porcelain 2>$null).Count
                    }
                    $s | Add-Member -NotePropertyName changedFilesCount -NotePropertyValue $changedCount -Force
                    $s | Add-Member -NotePropertyName revision -NotePropertyValue $revision -Force
                    $targetSess = $s
                }
            }
            if (-not $targetSess) { throw "Aktif oturum bulunamadi: $Id" }

            Write-Sessions $state
            Append-SessionLog $targetSess
            Write-Host "[session] kapatildi: $Id" -ForegroundColor Green
        }

        'Release' {
            if ([string]::IsNullOrWhiteSpace($Id)) { throw 'Release icin -Id zorunludur.' }
            $targetSess = $null
            foreach ($s in @($state.sessions)) {
                if ($s.id -eq $Id -and $s.status -eq 'active') {
                    $s.status = 'released'
                    $s.endedAt = $now
                    $s.summary = $Reason
                    $targetSess = $s
                }
            }
            if (-not $targetSess) { throw "Aktif oturum bulunamadi: $Id" }

            Write-Sessions $state
            Append-SessionLog $targetSess
            Write-Host "[session] serbest birakildi: $Id" -ForegroundColor Yellow
        }

        'Redact' {
            $stateChanged = $false
            foreach ($record in $state.sessions) {
                if (Protect-SessionRecord $record) { $stateChanged = $true }
            }
            $logChanged = $false
            if (Test-Path -LiteralPath $logFile) {
                $lines = @(foreach ($line in [IO.File]::ReadAllLines($logFile, [Text.Encoding]::UTF8)) {
                    if ([string]::IsNullOrWhiteSpace($line)) { $line; continue }
                    try { $record = ConvertFrom-Json -InputObject $line }
                    catch { throw 'Oturum geçmişinde geçersiz JSON satırı var. Geçmiş değiştirilmedi.' }
                    if (Protect-SessionRecord $record) {
                        $logChanged = $true
                        $record | ConvertTo-Json -Compress -Depth 6
                    } else { $line }
                })
            }
            if ($stateChanged) { Write-Sessions $state }
            if ($logChanged) {
                Write-AtomicProjectText $logFile (($lines -join [Environment]::NewLine) + [Environment]::NewLine)
            }
            Write-Host "Devir kayıtları denetlendi. Oturum dosyası güncellendi: $stateChanged. Geçmiş güncellendi: $logChanged."
        }
        'List' {
            $active = @($state.sessions | Where-Object { $_.status -eq 'active' })
            Write-Host '--- Aktif Oturumlar ---' -ForegroundColor Yellow
            if ($active.Count -eq 0) {
                Write-Host '  (yok)' -ForegroundColor DarkGray
            } else {
                foreach ($s in $active) {
                    $staleTag = ''
                    try {
                        $hb = [datetime]::Parse($s.heartbeatAt)
                        if (((Get-Date) - $hb).TotalHours -ge $StaleHours) { $staleTag = ' [BAYAT]' }
                    } catch {}
                    $stTag = if ($s.stage) { " [$($s.stage)]" } else { '' }
                    Write-Host ("  - {0} | {1}{2} | kapsam: {3} | son: {4}{5}" -f $s.id, $s.agent, $stTag, (@($s.scope) -join ', '), $s.heartbeatAt, $staleTag)
                }
            }

            $recent = @($state.sessions | Where-Object status -eq 'closed' | Sort-Object endedAt -Descending | Select-Object -First 5)
            foreach ($entry in $recent) {
                [void](Protect-SessionRecord $entry)
                Write-Host ('  devir: {0} | {1} → {2} | {3}' -f $entry.id, $entry.agent, $entry.toAgent, $entry.summary)
            }
        }
        'Show' {
            if ([string]::IsNullOrWhiteSpace($Id)) { throw 'Show için -Id zorunludur.' }
            $entry = Find-ClosedSession $Id
            if (-not $entry) { throw "Devir bulunamadı: $Id" }
            [void](Protect-SessionRecord $entry)
            $entry | ConvertTo-Json -Depth 6
        }
    }
} finally {
    $coordinationLock.ReleaseMutex()
    $coordinationLock.Dispose()
}
