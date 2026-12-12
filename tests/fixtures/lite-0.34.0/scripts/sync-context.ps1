# sync-context.ps1 - oturum acilis (Open) ve kapanis (Close) kontrolu.
# Kullanim:
#   powershell -ExecutionPolicy Bypass -File scripts\sync-context.ps1 -Mode Open [-Compact]
#   powershell -ExecutionPolicy Bypass -File scripts\sync-context.ps1 [-SkipVerify] [-Compact]

param(
    [ValidateSet('Open', 'Close')][string]$Mode = 'Close',
    [switch]$SkipVerify,
    [switch]$Compact,
    [string]$HandoffId
)

$ErrorActionPreference = 'Continue'
$Root = Split-Path -Parent $PSScriptRoot
$issues = 0

function Check($path, $label) {
    $full = Join-Path $Root $path
    if (Test-Path -LiteralPath $full) {
        if (-not $Compact) {
            $age = (Get-Date) - (Get-Item -LiteralPath $full).LastWriteTime
            Write-Host ("[OK]   {0} ({1} gun once)" -f $label, [int]$age.TotalDays) -ForegroundColor Green
        }
    } else {
        Write-Host "[EKSIK] $label - $path" -ForegroundColor Red
        $script:issues++
    }
}

if ($Mode -eq 'Open') {
    if ($HandoffId) {
        try {
            & (Join-Path $PSScriptRoot 'session.ps1') -Path $Root -Action Show -Id $HandoffId -ErrorAction Stop
            exit 0
        } catch {
            Write-Error $_
            exit 1
        }
    }

    Write-Host '=== Session Openup ===' -ForegroundColor Cyan
    Write-Host 'Çalışma kuralları: .agents/workflows/orchestration.md (araç seçimi, betik kullanımı, oturum ve devir)'
    if (Test-Path -LiteralPath (Join-Path $Root '.agents/kit-alignment.json')) {
        Write-Host 'Kit hizalama kaydı: .agents/kit-alignment.json. Listelenen yolları Git durumuyla karşılaştır.'
    }
    Write-Host 'Devir kimliği varsa önce -Mode Open -HandoffId <kimlik>, ardından session.ps1 -Action Start -Agent <ad> -FromHandoff <kimlik> kullan.'
    Write-Host 'Devir kimliği oluşmadan başlanmış iş için mevcut dosya kapsamıyla Start kullan. Komut örnekleri: Get-Help ./scripts/session.ps1 -Examples.'
    if (Test-Path -LiteralPath (Join-Path $Root '.devin/developer.local.json')) {
        Write-Host 'Yerel geliştirici profili: .devin/developer.local.json'
    }
    $toolGuide = Join-Path $Root 'tools/README.md'
    if (Test-Path -LiteralPath $toolGuide) { Write-Host 'Proje araç dizini: tools/README.md' }

    $ctxPath = Join-Path $Root 'CONTEXT.md'
    if (Test-Path -LiteralPath $ctxPath) {
        $limit = if ($Compact) { 15 } else { 25 }
        Write-Host ("--- CONTEXT.md (ilk $limit satir) ---") -ForegroundColor Yellow
        Get-Content -LiteralPath $ctxPath -Encoding UTF8 -TotalCount $limit | ForEach-Object { Write-Host $_ }
    } else {
        Write-Host '[EKSIK] CONTEXT.md' -ForegroundColor Red
        $issues++
    }

    $sessionsJsonPath = Join-Path $Root '.agents\sessions.json'
    $claimsPath = Join-Path $Root '.agents\claims.md'
    $sessionsShown = $false
    if (Test-Path -LiteralPath $sessionsJsonPath) {
        try {
            $so = Get-Content -LiteralPath $sessionsJsonPath -Raw -Encoding UTF8 | ConvertFrom-Json
            $activeSess = @($so.sessions | Where-Object { $_.status -eq 'active' })
            $sessSummary = @()
            foreach ($s in $activeSess) {
                $stale = ''
                try { if (((Get-Date) - [datetime]::Parse($s.heartbeatAt)).TotalHours -ge 4) { $stale = ' [BAYAT]' } } catch {}
                $sessSummary += ("{0}({1}:{2}){3}" -f $s.id, $s.agent, (@($s.scope) -join ','), $stale)
            }
            Write-Host ('oturumlar (aktif): ' + $(if ($sessSummary.Count -gt 0) { $sessSummary -join ' ; ' } else { 'yok' })) -ForegroundColor DarkCyan
            $sessionsShown = $true
        } catch {}
    }
    if ((-not $sessionsShown) -and (Test-Path -LiteralPath $claimsPath)) {
        $rows = @(Get-Content -LiteralPath $claimsPath -Encoding UTF8 | Where-Object { $_ -cmatch '^\|' -and $_ -notmatch '^\|(\s*Oturum|\s*---|\s*\*\(bo)' })
        if ($Compact) {
            Write-Host ('claims: ' + $(if ($rows.Count -gt 0) { ($rows -join ' ; ') } else { 'yok' })) -ForegroundColor DarkCyan
        } else {
            Write-Host ''
            Write-Host '--- .agents/claims.md ---' -ForegroundColor Yellow
            Get-Content -LiteralPath $claimsPath -Encoding UTF8 | Where-Object { $_ -cmatch '^\|' } | ForEach-Object { Write-Host $_ }
        }
    }
    if ($sessionsShown) {
        $closed = @($so.sessions | Where-Object status -eq 'closed' | Sort-Object endedAt -Descending | Select-Object -First 3)
        foreach ($entry in $closed) {
            Write-Host ('devir: {0} | {1} → {2}' -f $entry.id, $entry.agent, $entry.toAgent) -ForegroundColor DarkGray
        }
        if ($closed.Count) { Write-Host 'İşe özel devir: scripts/sync-context.ps1 -Mode Open -HandoffId <kimlik>' }
    }

    $adaptersPath = Join-Path $Root '.agents\adapters\README.md'
    if (Test-Path -LiteralPath $adaptersPath) {
        if ($Compact) {
            $adNames = @(Get-ChildItem -LiteralPath (Join-Path $Root '.agents\adapters') -Filter '*.md' -File -ErrorAction SilentlyContinue | Where-Object { $_.Name -notin @('README.md', '_template.md') } | ForEach-Object { $_.BaseName })
            Write-Host ('adapters: ' + $(if ($adNames.Count -gt 0) { $adNames -join ', ' } else { 'yalniz _template' }) + ' (ozel ihtiyacin varsa ekle)') -ForegroundColor DarkCyan
        } else {
            Write-Host ''
            Write-Host '--- .agents/adapters (Kayitli Adaptorler) ---' -ForegroundColor Yellow
            Get-Content -LiteralPath $adaptersPath -Encoding UTF8 | Where-Object { $_ -cmatch '^\|' } | ForEach-Object { Write-Host $_ }
            Write-Host '[NOT] Kendi runtime ihtiyacin varsa .agents/adapters/<runtime>.md ekleyip tabloya isle.' -ForegroundColor DarkCyan
        }
    }

    $skillPaths = @{}
    $skillRoots = @('skills', '.agents/skills')
    foreach ($skillRoot in $skillRoots) {
        $skillsDir = Join-Path $Root $skillRoot
        if (-not (Test-Path -LiteralPath $skillsDir -PathType Container)) { continue }
        foreach ($skillDir in (Get-ChildItem -LiteralPath $skillsDir -Directory)) {
            if ($skillPaths.ContainsKey($skillDir.Name)) { continue }
            if (Test-Path -LiteralPath (Join-Path $skillDir.FullName 'SKILL.md') -PathType Leaf) {
                $skillPaths[$skillDir.Name] = "$skillRoot/$($skillDir.Name)/SKILL.md"
            }
        }
    }
    $skillNames = @($skillPaths.Keys | Sort-Object)
    if ($Compact) {
        Write-Host ('skills: ' + $(if ($skillNames.Count) { $skillNames -join ', ' } else { 'proje içi yok' })) -ForegroundColor DarkCyan
    } else {
        Write-Host ''
        Write-Host '--- Skills ---' -ForegroundColor Yellow
        foreach ($skillName in $skillNames) {
            Write-Host ('  - ' + $skillPaths[$skillName])
        }
        if (-not $skillNames.Count) { Write-Host '  (proje içi skill yok)' -ForegroundColor DarkGray }
    }

    $teamsDir = Join-Path $Root 'teams'
    $teamNames = @()
    if (Test-Path -LiteralPath $teamsDir) {
        $teamNames = @(Get-ChildItem -LiteralPath $teamsDir -Directory -ErrorAction SilentlyContinue | Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName 'TEAM.md') } | ForEach-Object { $_.Name })
    }
    $orchExists = Test-Path -LiteralPath (Join-Path $Root '.agents\workflows\orchestration.md')
    $workflowPath = Join-Path $Root '.agents/project-workflow.json'
    if (Test-Path -LiteralPath $workflowPath) {
        try {
            $workflow = Get-Content -LiteralPath $workflowPath -Raw -Encoding UTF8 | ConvertFrom-Json
            $rolesList = if ($workflow.roles) { ($workflow.roles -join ', ') } else { '-' }
            $teamsList = if ($teamNames.Count -gt 0) { ($teamNames -join ', ') } else { '-' }
            Write-Host ('ekip: ' + $workflow.team + ' | tum ekipler: ' + $teamsList + ' | roller: ' + $rolesList + ' | kabul: .agents/project-workflow.json')
        } catch {
            Write-Host '[HATA] .agents/project-workflow.json okunamadi.' -ForegroundColor Red
            $issues++
        }
    } elseif ($teamNames.Count -gt 0) {
        Write-Host ('ekipler: ' + ($teamNames -join ', ')) -ForegroundColor DarkCyan
    }
    if ($orchExists) {
        Write-Host 'orkestrasyon: .agents/workflows/orchestration.md (subagent/swarm max derinlik 2 | loop 2 tekrar kilidi)' -ForegroundColor DarkCyan
    }

    $userProfilePath = Join-Path $Root '.agents\user-profile.md'
    if (Test-Path -LiteralPath $userProfilePath) {
        $upLines = @(Get-Content -LiteralPath $userProfilePath -Encoding UTF8 | Where-Object { $_ -cmatch '^- ' -and $_ -notmatch '\(aktif |\(ikincil |\(aktif iş bitince|\*\(boş\)\*' })
        if ($upLines.Count -gt 0) {
            if ($Compact) {
                $pLines = @($upLines | Where-Object { $_ -cmatch '\*\*\[(P[0-2]|KUYRUK)\]\*\*|^\- \*\*Dil' } | Select-Object -First 6)
                if ($pLines.Count -eq 0) { $pLines = @($upLines | Select-Object -First 3) }
                Write-Host ('kullanici/oncelikler: ' + ($pLines -join ' | ')) -ForegroundColor DarkCyan
            } else {
                Write-Host ''
                Write-Host '--- .agents/user-profile.md (Tarz & Oncelikler) ---' -ForegroundColor Yellow
                $upLines | ForEach-Object { Write-Host ('  ' + $_) }
            }
        }
    }

    Push-Location $Root
    try {
        $st = @(git status --short 2>$null)
        if ($Compact) {
            Write-Host ('git: ' + $(if ($st.Count -gt 0) { "$($st.Count) degisiklik" } else { 'temiz' })) -ForegroundColor DarkCyan
        } else {
            Write-Host ''
            Write-Host '--- git status --short ---' -ForegroundColor Yellow
            if ($st.Count -gt 0) { $st | ForEach-Object { Write-Host ('  ' + $_) } }
            else { Write-Host '  (temiz)' -ForegroundColor Green }
        }
    } finally { Pop-Location }

    exit $issues
}

if (-not $Compact) { Write-Host '=== sync-context (Close) ===' -ForegroundColor Cyan }
Check 'AGENTS.md' 'AGENTS.md'
Check 'CONTEXT.md' 'CONTEXT.md'
Check 'CHANGELOG.md' 'CHANGELOG.md'
Check '.agents\claims.md' 'claims.md'
Check '.agents\adapters\README.md' 'adapters/README.md'
Check 'docs\handoff.md' 'docs/handoff.md'

Push-Location $Root
try {
    $dirty = @(git status --porcelain 2>$null)
    if (-not $Compact) {
        Write-Host ''
        Write-Host '--- git durumu ---' -ForegroundColor Cyan
        if ($dirty.Count -gt 0) {
            Write-Host "$($dirty.Count) dosyada commit'lenmemis degisiklik var." -ForegroundColor Yellow
            $dirty | Select-Object -First 15 | ForEach-Object { Write-Host ('  ' + $_) }
        } else {
            Write-Host 'Working tree temiz.' -ForegroundColor Green
        }
    }
} catch {
    if (-not $Compact) { Write-Host 'git deposu degil veya git yok.' -ForegroundColor Yellow }
}
Pop-Location

if (-not $SkipVerify) {
    $docCheck = Join-Path $Root 'scripts\doc-check.ps1'
    if (Test-Path -LiteralPath $docCheck) {
        & powershell -NoProfile -ExecutionPolicy Bypass -File $docCheck -Path $Root | Out-Host
    }
    $verifyPath = Join-Path $Root 'scripts\verify.ps1'
    if (Test-Path -LiteralPath $verifyPath) {
        if (-not $Compact) {
            Write-Host ''
            Write-Host '--- verify ---' -ForegroundColor Cyan
        }
        $verifyArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $verifyPath, '-Root', $Root)
        if ($Compact) { $verifyArgs += '-Compact' }
        & powershell @verifyArgs
        if ($LASTEXITCODE -ne 0) { $issues++ }
    }
}

if (-not $Compact) { Write-Host '' }
if ($issues -eq 0) {
    Write-Host 'Tum kontroller gecti.' -ForegroundColor Green
} else {
    Write-Host "$issues sorun var - CONTEXT/handoff guncelle veya drift duzelt." -ForegroundColor Yellow
}
exit $issues
