# align-project.ps1 — Mevcut / eski bir projeyi kayipsiz olarak agentic harness standardina hizalar.
# Varsayilan davranis salt-okunur Gap Raporudur (-DryRun). Degisiklik icin -Apply verin.
# Kullanim:
#   .\scripts\align-project.ps1 -Path D:\eski-proje -DryRun
#   .\scripts\align-project.ps1 -Path D:\eski-proje -Apply
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$Path,

    [string]$Name,

    [ValidateSet('auto', 'generic', 'rust', 'ts', 'py', 'delphi', 'go', 'dotnet')]
    [string]$Stack = 'auto',

    [switch]$Apply,

    [switch]$DryRun,

    [switch]$InitGit,

    [switch]$NormalizeBranches
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_lib.ps1')

$root = Split-Path -Parent $PSScriptRoot
$target = Resolve-AbsPath $root $Path
if (-not (Test-Path -LiteralPath $target)) {
    throw "Hedef proje klasoru bulunamadi: $target"
}
$target = (Resolve-Path -LiteralPath $target).Path
if ([string]::IsNullOrWhiteSpace($Name)) {
    $Name = Split-Path -Leaf $target
}

# Otomatik proje yapisi ve stack tespiti
$projProfile = Get-ProjectProfile -TargetRoot $target
$detectedStack = $Stack
if ($detectedStack -eq 'auto') {
    $detectedStack = $projProfile.primaryStack
}

Write-Host ''
Write-Host ('=== Hizalama (Align) Raporu: ' + $Name + ' ===') -ForegroundColor Cyan
Write-Host ('yol   : ' + $target) -ForegroundColor DarkGray
$stackDetail = if ($projProfile.stacks.Count -gt 1) { " (tum: $($projProfile.stacks -join ', '))" } else { '' }
Write-Host ('stack : ' + $detectedStack + $stackDetail) -ForegroundColor DarkGray
Write-Host ('tur   : ' + $projProfile.projectKind) -ForegroundColor DarkGray
if ($projProfile.topDirs.Count -gt 0) {
    Write-Host ('yapi  : ' + ($projProfile.topDirs -join ', ')) -ForegroundColor DarkGray
}
if ($projProfile.verifyCommands.Count -gt 0) {
    Write-Host ('komut : ' + ($projProfile.verifyCommands -join ' ; ')) -ForegroundColor DarkGray
}

# Kit betiklerinin hedef yeri: lite projede .agents/bin (ADR 0016), full projede scripts.
$binRel = '.agents/bin'
$earlyCfg = Join-Path $target 'agent.config.json'
if (Test-Path -LiteralPath $earlyCfg) {
    try {
        $ec = [System.IO.File]::ReadAllText($earlyCfg, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
        if ($ec.profile -eq 'full' -or (-not $ec.profile -and 'project-agents' -in $ec.templates)) { $binRel = 'scripts' }
    } catch {}
}

# Mevcut cekirdek ve bilesen taramasi
$checks = @(
    @{ Rel = 'AGENTS.md'; Label = 'AGENTS.md' },
    @{ Rel = 'CONTEXT.md'; Label = 'CONTEXT.md' },
    @{ Rel = 'CHANGELOG.md'; Label = 'CHANGELOG.md' },
    @{ Rel = 'docs\handoff.md'; Label = 'docs/handoff.md' },
    @{ Rel = '.agents\claims.md'; Label = '.agents/claims.md' },
    @{ Rel = '.agents\adapters\README.md'; Label = '.agents/adapters/README.md' },
    @{ Rel = "$binRel/session.ps1"; Label = "$binRel/session.ps1" },
    @{ Rel = "$binRel/checkpoint.ps1"; Label = "$binRel/checkpoint.ps1" },
    @{ Rel = "$binRel/workflow.mjs"; Label = "$binRel/workflow.mjs" },
    @{ Rel = "$binRel/workflow.ps1"; Label = "$binRel/workflow.ps1" },
    @{ Rel = '.agents\workflows\orchestration.md'; Label = '.agents/workflows/orchestration.md' },
    @{ Rel = '.agents\user-profile.md'; Label = '.agents/user-profile.md' },
    @{ Rel = 'teams\project-delivery\TEAM.md'; Label = 'teams/project-delivery/TEAM.md' },
    @{ Rel = '.agents\rules\audit.rules'; Label = '.agents/rules/audit.rules' },
    @{ Rel = "$binRel/verify.ps1"; Label = "$binRel/verify.ps1" },
    @{ Rel = "$binRel/sync-context.ps1"; Label = "$binRel/sync-context.ps1" },
    @{ Rel = '.githooks\pre-commit'; Label = '.githooks/pre-commit' },
    @{ Rel = 'agent.config.json'; Label = 'agent.config.json' }
)

$missing = @()
Write-Host ''
Write-Host '--- Mevcut Harness Durumu ---' -ForegroundColor Yellow
foreach ($c in $checks) {
    $p = Join-Path $target $c.Rel
    if (Test-Path -LiteralPath $p) {
        $extra = ''
        if ($c.Rel -in @('AGENTS.md', 'CONTEXT.md')) {
            $lc = ([System.IO.File]::ReadAllLines($p, [System.Text.Encoding]::UTF8)).Count
            $limit = if ($c.Rel -eq 'CONTEXT.md') { 60 } else { 160 }
            $extra = " ($lc satir" + $(if ($lc -gt $limit) { " - >$limit uyari!" } else { '' }) + ')'
        }
        Write-Host ('  [VAR]   ' + $c.Label + $extra) -ForegroundColor Green
    }
    else {
        Write-Host ('  [EKSIK] ' + $c.Label) -ForegroundColor DarkYellow
        $missing += $c.Label
    }
}

# AGENTS.md baslik uyumu kontrolu
$agentsPath = Join-Path $target 'AGENTS.md'
$agentsMissingHeadings = @()
if (Test-Path -LiteralPath $agentsPath) {
    $agentsText = [System.IO.File]::ReadAllText($agentsPath, [System.Text.Encoding]::UTF8)
    foreach ($h in @('## 2. Değişmez kurallar', '## 3. Komutlar', '## 6. Bitirme kriteri')) {
        if (-not $agentsText.Contains($h)) { $agentsMissingHeadings += $h }
    }
    if ($agentsMissingHeadings.Count -gt 0) {
        Write-Host ('  [NOT]   AGENTS.md eksik basliklar: ' + ($agentsMissingHeadings -join ', ')) -ForegroundColor Yellow
    }
}

# Diger ajan / hook dosyalari
$legacyFiles = @('CLAUDE.md', 'GEMINI.md', '.cursorrules', '.cursor\rules', '.kiro\steering', '.devin\rules.md', '.husky')
$foundLegacy = @()
foreach ($lf in $legacyFiles) {
    if (Test-Path -LiteralPath (Join-Path $target $lf)) { $foundLegacy += $lf }
}
if ($foundLegacy.Count -gt 0) {
    Write-Host ('  [DIGER] Tespit edilen ajan/hook dosyalari: ' + ($foundLegacy -join ', ')) -ForegroundColor Cyan
}

# Mevcut git hook ve branch kontrolu
$existingHooksPath = ''
$hasGit = Test-Path -LiteralPath (Join-Path $target '.git')
if ($hasGit) {
    $hp = (& git -C $target config --get core.hooksPath 2>$null)
    if ($LASTEXITCODE -eq 0 -and -not [string]::IsNullOrWhiteSpace($hp)) {
        $existingHooksPath = ([string]$hp).Trim()
        Write-Host ('  [GIT]   Mevcut core.hooksPath = ' + $existingHooksPath) -ForegroundColor Cyan
    }
    & git -C $target show-ref --verify --quiet refs/heads/main 2>$null
    if ($LASTEXITCODE -eq 0) {
        Write-Host "  [GIT]   'main' dali tespit edildi - standart: master + develop (-Apply -NormalizeBranches ile duzeltilebilir)" -ForegroundColor Yellow
    }
    & git -C $target show-ref --verify --quiet refs/heads/develop 2>$null
    if ($LASTEXITCODE -ne 0) {
        Write-Host "  [GIT]   'develop' dali yok (-Apply -NormalizeBranches ile olusturulabilir)" -ForegroundColor DarkYellow
    }
}

& (Join-Path $PSScriptRoot 'project-workflow.ps1') -Mode Inspect -Path $target -Stack $detectedStack

if (-not $Apply -or $DryRun) {
    Write-Host ''
    Write-Host 'DRY-RUN / Salt-okunur tarama tamamlandi (dosya degistirilmedi).' -ForegroundColor Green
    if ($missing.Count -gt 0) {
        Write-Host ('Uygulamak icin: .\scripts\align-project.ps1 -Path "' + $target + '" -Apply') -ForegroundColor Cyan
    }
    exit 0
}

# -Apply modu: mevcut profil varsa korunur
$profile = 'lite'
$cfgPath = Join-Path $target 'agent.config.json'
if (Test-Path -LiteralPath $cfgPath) {
    try {
        $cfg = [System.IO.File]::ReadAllText($cfgPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
        if ($cfg.kind -eq 'kit') {
            Write-Host '[ENGEL] Hedef klasor zaten bir kit (kind=kit). align-project projeler icindir; kit kopyalari icin sync-kit.ps1 kullanin.' -ForegroundColor Red
            exit 2
        }
        if ($cfg.profile -eq 'full' -or (-not $cfg.profile -and 'project-agents' -in $cfg.templates)) { $profile = 'full' }
    } catch {}
}
if ($agentsMissingHeadings.Count -gt 0 -and $profile -eq 'lite') {
    $headingNotes = @{
        '## 2. Değişmez kurallar' = 'Araç keşfi, betik kullanımı ve oturum kapsamı için [.agents/workflows/orchestration.md](.agents/workflows/orchestration.md) dosyasını izle.'
        '## 3. Komutlar' = "Oturum açılışı için $binRel/sync-context.ps1 -Mode Open, denetim için $binRel/verify.ps1 -Compact çalıştır."
        '## 6. Bitirme kriteri' = 'Denetimde 0 FAIL al. Açık oturumu kendi kimliğiyle kapat ve işi devrediyorsan sıradaki komutu kaydet.'
    }
    $append = foreach ($heading in $agentsMissingHeadings) { "$heading`r`n`r`n$($headingNotes[$heading])" }
    [IO.File]::AppendAllText($agentsPath, "`r`n`r`n" + ($append -join "`r`n`r`n") + "`r`n", (New-Object Text.UTF8Encoding($false)))
    $agentsMissingHeadings = @()
}
Write-Host ''
Write-Host "--- Kayıpsız hizalama uygulanıyor (-Profile $profile) ---" -ForegroundColor Cyan
& (Join-Path $PSScriptRoot 'init-project.ps1') -Name $Name -Path $target -Profile $profile -Stack $detectedStack -InitGit:$InitGit -NonInteractive -RecordAlignment
$initCode = $LASTEXITCODE

if ($NormalizeBranches -and (Test-Path -LiteralPath (Join-Path $target '.git'))) {
    & git -C $target show-ref --verify --quiet refs/heads/main 2>$null
    $hasMain = ($LASTEXITCODE -eq 0)
    & git -C $target show-ref --verify --quiet refs/heads/master 2>$null
    $hasMaster = ($LASTEXITCODE -eq 0)
    if ($hasMain -and (-not $hasMaster)) {
        & git -C $target branch -m main master 2>$null
        Write-Host '[git]   main -> master yeniden adlandirildi' -ForegroundColor Green
    }
    elseif ($hasMain -and $hasMaster) {
        & git -C $target merge-base --is-ancestor main master 2>$null
        if ($LASTEXITCODE -eq 0) {
            & git -C $target branch -d main 2>$null
            Write-Host '[git]   main dali master icinde oldugu icin silindi' -ForegroundColor Green
        }
        else {
            Write-Host '[UYARI] Hem main hem master var ve farklilar; veri kaybi olmamasi icin main silinmedi (elle merge edin).' -ForegroundColor Yellow
        }
    }
    & git -C $target show-ref --verify --quiet refs/heads/develop 2>$null
    $hasDevelop = ($LASTEXITCODE -eq 0)
    if (-not $hasDevelop) {
        & git -C $target rev-parse --verify HEAD 2>$null | Out-Null
        if ($LASTEXITCODE -eq 0) {
            & git -C $target checkout -b develop -q 2>$null
            Write-Host '[git]   develop dali olusturuldu ve gecildi' -ForegroundColor Green
        }
    }
}

Write-Host ''
Write-Host '=== Kayipsiz Birlestirme Kontrol Listesi ===' -ForegroundColor Cyan
if ($agentsMissingHeadings.Count -gt 0) {
    Write-Host ('- AGENTS.md icine eksik standart basliklari (veya esdegerlerini) ekle: ' + ($agentsMissingHeadings -join ', '))
}
$ctxPath = Join-Path $target 'CONTEXT.md'
if (Test-Path -LiteralPath $ctxPath) {
    $clc = ([System.IO.File]::ReadAllLines($ctxPath, [System.Text.Encoding]::UTF8)).Count
    if ($clc -gt 60) {
        Write-Host "- CONTEXT.md $clc satir (>60): eski tarihceyi docs/handoffs/001-gecmis.md'ye tasiyip koku 1 ekrana indir."
    }
}
if ($foundLegacy.Count -gt 0) {
    Write-Host ('- Diger ajan dosyalarini (' + ($foundLegacy -join ', ') + ') kopyalamadan AGENTS.md + .agents/adapters/ altina isaretci olarak bagla (ADR 0001).')
}
Write-Host ('- Son kontrol: powershell -ExecutionPolicy Bypass -File ' + ($binRel -replace '/', '\') + '\verify.ps1 -Compact')
exit $initCode
