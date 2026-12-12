# self-test.ps1 — Yalnız kit kökü için kalıcı temp self-test koşucusu (projelere taşınmaz).
# Kullanım:
#   .\tests\self-test.ps1
#   .\tests\self-test.ps1 -ResetTemp   # kalıcı temp alt klasörünü sıfırdan kurar
[CmdletBinding()]
param(
    [switch]$ResetTemp
)

$ErrorActionPreference = 'Stop'
$kitRoot = (Resolve-Path -LiteralPath (Split-Path -Parent $PSScriptRoot)).Path
$tempBase = Join-Path $env:TEMP 'agent-kit-self-test'

if ($ResetTemp -and (Test-Path -LiteralPath $tempBase)) {
    Remove-Item -LiteralPath $tempBase -Recurse -Force
}
if (-not (Test-Path -LiteralPath $tempBase)) {
    New-Item -ItemType Directory -Path $tempBase -Force | Out-Null
}

function Invoke-Step([string]$Title, [scriptblock]$Body) {
    Write-Host ''
    Write-Host ("=== $Title ===") -ForegroundColor Cyan
    & $Body
}

# 1) Kök kapılar
Invoke-Step '1/4 Kök kapılar (verify, doc-check, index, sync-kit -DryRun)' {
    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $kitRoot 'scripts/verify.ps1') -Strict
    if ($LASTEXITCODE -ne 0) { throw "verify.ps1 FAIL ($LASTEXITCODE)" }

    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $kitRoot 'scripts/doc-check.ps1') -Strict
    if ($LASTEXITCODE -ne 0) { throw "doc-check.ps1 FAIL ($LASTEXITCODE)" }

    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $kitRoot 'scripts/index.ps1') -Check
    if ($LASTEXITCODE -ne 0) { throw "index.ps1 -Check FAIL ($LASTEXITCODE)" }

    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $kitRoot 'scripts/sync-kit.ps1') -DryRun
    if ($LASTEXITCODE -ne 0) { throw "sync-kit.ps1 -DryRun FAIL ($LASTEXITCODE)" }
}

# 2) Oturum takibi (session.ps1) testi
Invoke-Step '2/4 Oturum takibi (session.ps1)' {
    $sessDir = Join-Path $tempBase 'session-sandbox'
    if (Test-Path -LiteralPath $sessDir) { Remove-Item -LiteralPath $sessDir -Recurse -Force }
    New-Item -ItemType Directory -Path $sessDir -Force | Out-Null

    $id1 = (& powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $kitRoot 'scripts/session.ps1') -Path $sessDir -Action Start -Agent 'self-a' -Stage build -Scope 'src/a.rs,webui/' | Select-Object -Last 1).Trim()
    if (-not $id1) { throw 'session Start basarisiz' }

    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $kitRoot 'scripts/session.ps1') -Path $sessDir -Action Start -Agent 'self-b' -Scope 'src/a.rs' | Out-Null
    if ($LASTEXITCODE -eq 0) { throw 'Kapsam cakismasi engellenmeliydi' }

    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $kitRoot 'scripts/session.ps1') -Path $sessDir -Action Heartbeat -Id $id1 -Stage verify
    if ($LASTEXITCODE -ne 0) { throw 'Heartbeat basarisiz' }

    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $kitRoot 'scripts/session.ps1') -Path $sessDir -Action End -Id $id1 -Stage review -ToAgent 'self-b' -Summary 'self-test ok' -Next 'run fixture' -Verification 'verify 0 FAIL'
    if ($LASTEXITCODE -ne 0) { throw 'session End basarisiz' }
    if (-not (Test-Path -LiteralPath (Join-Path $sessDir '.agents/logs/sessions.jsonl'))) { throw 'sessions.jsonl olusmadi' }
    $sessionPath = Join-Path $kitRoot 'scripts/session.ps1'
    $scopeList = Join-Path $sessDir 'paths.txt'
    Set-Content -LiteralPath $scopeList -Encoding UTF8 -Value @('kit/a.txt', 'kit/b,c.txt')
    $listId = & $sessionPath -Path $sessDir -Action Start -Agent 'kit-fixture' -ScopeFrom $scopeList
    $marker = 'fixture-credential-value'
    & $sessionPath -Path $sessDir -Action End -Id $listId -Summary "WiFi sifresi $marker, admin $marker" -Next 'Devam'
    $listed = & $sessionPath -Path $sessDir -Action Show -Id $listId | ConvertFrom-Json
    if ($listed.scope -notcontains 'kit/b,c.txt' -or $listed.summary.Contains($marker)) {
        throw 'Yol listesi veya hassas veri gizleme testi kaldı.'
    }
    $handoff = & $sessionPath -Path $sessDir -Action Show -Id $id1 | ConvertFrom-Json
    if ($handoff.toAgent -ne 'self-b' -or $handoff.next -ne 'run fixture' -or $handoff.stage -ne 'review' -or $null -eq $handoff.durationSec) { throw 'Kimlikle okunan devir/stage/telemetri kaydı eksik.' }
    $resumed = & $sessionPath -Path $sessDir -Action Start -Agent 'self-b' -FromHandoff $id1
    if (-not $resumed) { throw 'Hedef ajan devri alamadı.' }

    $workers = @(1..4 | ForEach-Object {
        Start-Job -ArgumentList $sessionPath,$sessDir,$_ -ScriptBlock {
            param($SessionPath, $ProjectPath, $Worker)
            & $SessionPath -Path $ProjectPath -Action Start -Agent "worker-$Worker" -Scope "fixtures/$Worker"
        }
    })
    try {
        $completed = @($workers | Wait-Job -Timeout 40 | Where-Object State -eq 'Completed')
        if ($completed.Count -ne $workers.Count) { throw 'Paralel oturum başlatma tamamlanmadı.' }
        $saved = Get-Content -LiteralPath (Join-Path $sessDir '.agents/sessions.json') -Raw -Encoding UTF8 | ConvertFrom-Json
        if (@($saved.sessions | Where-Object agent -like 'worker-*').Count -ne 4) { throw 'Eşzamanlı kayıtlardan biri kayboldu.' }
    } finally {
        $workers | Remove-Job -Force
    }

    $retroRaw = & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $kitRoot 'scripts/session-retro.ps1') -Path $sessDir -Json
    if ($LASTEXITCODE -ne 0) { throw 'session-retro FAIL' }
    $retro = $retroRaw | ConvertFrom-Json
    if ($retro.totalSessions -lt 4 -or $retro.redactedCount -lt 1 -or $retro.unverifiedClosedCount -lt 1 -or @($retro.recommendations).Count -lt 1 -or @($retro.ruleDrafts).Count -lt 1) {
        throw "session-retro metrikleri eksik: total=$($retro.totalSessions), redacted=$($retro.redactedCount), unverified=$($retro.unverifiedClosedCount)"
    }
}

# 3) Kalıcı lite proje üzerinde artımlı sync-kit + align + verify + doc-check
Invoke-Step '3/4 Kalıcı temp lite proje (init / sync-kit -External / align / verify)' {
    $liteDir = Join-Path $tempBase 'lite-proje'
    if (-not (Test-Path -LiteralPath (Join-Path $liteDir 'AGENTS.md'))) {
        & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $kitRoot 'scripts/init-project.ps1') -Name 'Self Test Lite' -Path $liteDir -Profile lite -Stack generic -NonInteractive
        if ($LASTEXITCODE -ne 0) { throw 'lite init basarisiz' }
    } else {
        & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $kitRoot 'scripts/sync-kit.ps1') -External $liteDir
        if ($LASTEXITCODE -ne 0) { throw 'sync-kit -External basarisiz' }
        & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $kitRoot 'scripts/align-project.ps1') -Path $liteDir -Apply
        if ($LASTEXITCODE -ne 0) { throw 'align-project -Apply basarisiz' }
    }

    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $liteDir '.agents/bin/docs-site.ps1') -Action Init -Path $liteDir
    if ($LASTEXITCODE -ne 0) { throw 'lite docs-site Init FAIL' }

    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $liteDir '.agents/bin/verify.ps1') -Strict
    if ($LASTEXITCODE -ne 0) { throw 'lite verify FAIL' }

    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $liteDir '.agents/bin/doc-check.ps1') -Strict
    if ($LASTEXITCODE -ne 0) { throw 'lite doc-check FAIL' }
}

# 4) Kalıcı temp kit kopyası üzerinde align koruması + verify + doc-check
Invoke-Step '4/4 Kalıcı temp kit kopyası (kind=kit koruması + verify + doc-check)' {
    $kitCopy = Join-Path $tempBase 'kit-kopya'
    $null = robocopy $kitRoot $kitCopy /MIR /XD .git projects kits tests node_modules target /NFL /NDL /NJH /NJS /NC /NS /NP
    if ($LASTEXITCODE -gt 7) { throw "robocopy hatasi: $LASTEXITCODE" }

    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $kitRoot 'scripts/align-project.ps1') -Path $kitCopy -DryRun
    if ($LASTEXITCODE -ne 0) { throw 'kit-kopya DryRun basarisiz' }

    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $kitRoot 'scripts/align-project.ps1') -Path $kitCopy -Apply
    if ($LASTEXITCODE -ne 2) { throw "kind=kit korumasi exit 2 donmeliydi, donen: $LASTEXITCODE" }

    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $kitCopy 'scripts/verify.ps1') -Strict
    if ($LASTEXITCODE -ne 0) { throw 'kit-kopya verify FAIL' }

    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $kitCopy 'scripts/doc-check.ps1') -Strict
    if ($LASTEXITCODE -ne 0) { throw 'kit-kopya doc-check FAIL' }
}

# 5) Proje yapısı ve profil taraması (Get-ProjectProfile)
Invoke-Step '5/5 Proje yapısı ve profil taraması (Get-ProjectProfile)' {
    . (Join-Path $kitRoot 'scripts/_lib.ps1')
    $pfBase = Join-Path $tempBase 'profile-fixtures'
    if (Test-Path -LiteralPath $pfBase) { Remove-Item -LiteralPath $pfBase -Recurse -Force }
    New-Item -ItemType Directory -Path $pfBase -Force | Out-Null

    # Fixture A: Delphi + installer
    $dDir = Join-Path $pfBase 'delphi-app'
    New-Item -ItemType Directory -Path (Join-Path $dDir 'installer') -Force | Out-Null
    [IO.File]::WriteAllText((Join-Path $dDir 'App.groupproj'), '<Project/>', [Text.UTF8Encoding]::new($false))
    $dp = Get-ProjectProfile -TargetRoot $dDir
    if ($dp.primaryStack -ne 'delphi' -or $dp.projectKind -ne 'desktop-delphi') {
        throw "Delphi profili yanlis: stack=$($dp.primaryStack), kind=$($dp.projectKind)"
    }
    $dpWf = (& powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $kitRoot 'scripts/project-workflow.ps1') -Mode Inspect -Path $dDir 6>&1 | Out-String)
    if ($dpWf -notmatch 'release-acceptance') { throw 'Delphi installer sinyali release-acceptance uretmedi' }

    # Fixture B: Monorepo / Tauri + sub-Rust + sub-TS
    $tDir = Join-Path $pfBase 'tauri-mono'
    New-Item -ItemType Directory -Path (Join-Path $tDir 'backend') -Force | Out-Null
    New-Item -ItemType Directory -Path (Join-Path $tDir 'platform/desktop/src-tauri') -Force | Out-Null
    New-Item -ItemType Directory -Path (Join-Path $tDir 'webui') -Force | Out-Null
    [IO.File]::WriteAllText((Join-Path $tDir 'backend/Cargo.toml'), '[package]', [Text.UTF8Encoding]::new($false))
    [IO.File]::WriteAllText((Join-Path $tDir 'webui/package.json'), '{"name":"ui","scripts":{"check":"tsc","test":"vitest"}}', [Text.UTF8Encoding]::new($false))
    $tp = Get-ProjectProfile -TargetRoot $tDir
    if (-not $tp.isMonorepo -or $tp.projectKind -ne 'desktop-tauri' -or ('rust' -notin $tp.stacks) -or ('ts' -notin $tp.stacks)) {
        throw "Tauri monorepo profili yanlis: kind=$($tp.projectKind), stacks=$($tp.stacks -join ',')"
    }
    if (-not ($tp.verifyCommands -contains 'npm --prefix webui run check') -or -not ($tp.verifyCommands -contains 'npm --prefix webui test')) {
        throw "Alt dizin npm komutlari cikarilamadi: $($tp.verifyCommands -join ' | ')"
    }

    # Fixture C: Ops/infra
    $oDir = Join-Path $pfBase 'ops-infra'
    New-Item -ItemType Directory -Path (Join-Path $oDir 'backups') -Force | Out-Null
    [IO.File]::WriteAllText((Join-Path $oDir 'OPNsense-Rehber.md'), '# Rehber', [Text.UTF8Encoding]::new($false))
    $op = Get-ProjectProfile -TargetRoot $oDir
    if ($op.primaryStack -ne 'generic' -or $op.projectKind -ne 'ops-infra') {
        throw "Ops-infra profili yanlis: stack=$($op.primaryStack), kind=$($op.projectKind)"
    }
    $opWf = (& powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $kitRoot 'scripts/project-workflow.ps1') -Mode Inspect -Path $oDir 6>&1 | Out-String)
    if ($opWf -notmatch 'recovery-acceptance') { throw 'Ops-infra backups sinyali recovery-acceptance uretmedi' }

    Remove-Item -LiteralPath $pfBase -Recurse -Force -ErrorAction SilentlyContinue
}

Write-Host ''
Write-Host ("SELF-TEST: PASS (kalici temp: $tempBase)") -ForegroundColor Green
exit 0
