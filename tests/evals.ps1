# evals.ps1 — Keel davranışsal regresyon (Eval) senaryo seti (yalnız Keel kökü için, projelere taşınmaz).
# Kullanım:
#   .\tests\evals.ps1
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$keelRoot = (Resolve-Path -LiteralPath (Split-Path -Parent $PSScriptRoot)).Path
$evalBase = Join-Path $env:TEMP ('agent-Keel-evals-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $evalBase -Force | Out-Null

$passed = 0
$total = 5

function Assert-Eval([string]$Name, [scriptblock]$Body) {
    Write-Host ("  [EVAL] $Name ... ") -NoNewline
    & $Body
    Write-Host 'PASS' -ForegroundColor Green
    $script:passed++
}

try {
    $proj = Join-Path $evalBase 'eval-proj'

    # Eval 1: Açılışta tam görünürlük + R9 + zorunlu dokümantasyon düzeni
    Assert-Eval '1/5 Acilista ekip/orkestrasyon/R9/MkDocs gorunurlugu' {
        & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $keelRoot 'scripts/init-project.ps1') -Name 'Eval Proj' -Path $proj -Profile lite -Stack rust -InitGit -WithDocs -NonInteractive | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "init failed ($LASTEXITCODE)" }
        # Kurulum .agents/skills'i skills/'e köprüler (ADR 0018); bu eval o dizini gerçek klasör tutan projeyi sınar.
        $bridge = Get-Item -LiteralPath (Join-Path $proj '.agents/skills') -Force -ErrorAction SilentlyContinue
        if ($bridge -and $bridge.LinkType) { $bridge.Delete() }
        foreach ($path in @('skills/eval-shared', '.agents/skills/eval-shared', '.agents/skills/eval-local')) {
            $skillDir = Join-Path $proj $path
            New-Item -Path $skillDir -ItemType Directory -Force | Out-Null
            [IO.File]::WriteAllText((Join-Path $skillDir 'SKILL.md'), '# Eval skill')
        }
        New-Item -Path (Join-Path $proj 'skills/eval-empty') -ItemType Directory | Out-Null
        $open = (& powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $proj '.agents/bin/sync-context.ps1') -Mode Open -Compact 2>&1 | Out-String)
        foreach ($needle in @('ekipler:', 'orkestrasyon:', 'teams/project-delivery/TEAM.md', 'eval-local, eval-shared', 'keel-akis')) {
            if (-not $open.Contains($needle)) { throw "Open ciktisinda eksik: $needle" }
        }
        $fullOpen = (& powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $proj '.agents/bin/sync-context.ps1') -Mode Open 2>&1 | Out-String)
        foreach ($skillPath in @('.agents/skills/eval-local/SKILL.md', 'skills/eval-shared/SKILL.md')) {
            if (-not $fullOpen.Contains("  - $skillPath")) { throw "Skill yolu eksik: $skillPath" }
        }
        if ($fullOpen.Contains('  - .agents/skills/eval-shared/SKILL.md') -or $fullOpen.Contains('eval-empty')) {
            throw 'Gecersiz veya yinelenen skill listelendi'
        }
        foreach ($path in @('skills/eval-shared', '.agents/skills/eval-shared', '.agents/skills/eval-local')) {
            $skillDir = Join-Path $proj $path
            Remove-Item -LiteralPath (Join-Path $skillDir 'SKILL.md')
            Remove-Item -LiteralPath $skillDir
        }
        Remove-Item -LiteralPath (Join-Path $proj 'skills/eval-empty')
        $ag = [IO.File]::ReadAllText((Join-Path $proj 'AGENTS.md'), [Text.Encoding]::UTF8)
        foreach ($rule in @('Odak Kilidi', 'keel.mjs session start', 'keel.mjs doc-check', 'keel.mjs docs-site')) {
            if (-not $ag.Contains($rule)) { throw "AGENTS.md icinde eksik kural: $rule" }
        }
        if (-not (Test-Path (Join-Path $proj 'mkdocs.yml'))) { throw 'mkdocs.yml olusmadi' }
    }

    # Eval 2: Çakışan paralel oturum engeli
    Assert-Eval '2/5 Cakisan paralel oturum engeli' {
        $s1 = (& powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $proj '.agents/bin/session.ps1') -Path $proj -Action Start -Agent 'eval-a' -Stage build -Scope 'src/lib.rs' | Select-Object -Last 1).Trim()
        if (-not $s1) { throw 'Ilk oturum acilamadi' }
        & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $proj '.agents/bin/session.ps1') -Path $proj -Action Start -Agent 'eval-b' -Scope 'src/' | Out-Null
        if ($LASTEXITCODE -eq 0) { throw 'Cakisan kapsam engellenmeliydi' }
        $s2 = (& powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $proj '.agents/bin/session.ps1') -Path $proj -Action Start -Agent 'eval-b' -Scope 'webui/' | Select-Object -Last 1).Trim()
        if (-not $s2) { throw 'Ayrik kapsam acilabilmeliydi' }
        & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $proj '.agents/bin/session.ps1') -Path $proj -Action End -Id $s2 -Summary 'ok' -Next 'none' | Out-Null
        & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $proj '.agents/bin/session.ps1') -Path $proj -Action End -Id $s1 -Summary 'ok' -Next 'none' | Out-Null
    }

    # Eval 3: Kapsam disi secici commit reddi
    Assert-Eval '3/5 Kapsam disi secici commit reddi' {
        New-Item -ItemType Directory -Path (Join-Path $proj 'src') -Force | Out-Null
        [IO.File]::WriteAllText((Join-Path $proj 'src/a.rs'), 'fn main() {}', [Text.UTF8Encoding]::new($false))
        [IO.File]::WriteAllText((Join-Path $proj 'README.md'), '# Eval', [Text.UTF8Encoding]::new($false))
        $sid = (& powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $proj '.agents/bin/session.ps1') -Path $proj -Action Start -Agent 'eval-c' -Scope 'src/a.rs' | Select-Object -Last 1).Trim()
        & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $proj '.agents/bin/checkpoint.ps1') -SessionId $sid -Files 'README.md' -Message 'test out of scope' -DryRun | Out-Null
        if ($LASTEXITCODE -eq 0) { throw 'Kapsam disi dosya checkpoint tarafindan reddedilmeliydi' }
        & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $proj '.agents/bin/session.ps1') -Path $proj -Action End -Id $sid -Summary 'scope test' -Next 'none' | Out-Null
    }

    # Eval 4: Hayali dokuman referansi yakalama
    Assert-Eval '4/5 Hayali dokuman referansi yakalama (doc-check)' {
        [IO.File]::WriteAllText((Join-Path $proj 'docs/guide.md'), 'Detaylar `src/hayali_dosya.rs` icindedir.', [Text.UTF8Encoding]::new($false))
        & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $proj '.agents/bin/doc-check.ps1') -Path $proj -Strict | Out-Null
        if ($LASTEXITCODE -eq 0) { throw 'Hayali dosya referansi doc-check tarafindan yakalanmaliydi' }
        Remove-Item -LiteralPath (Join-Path $proj 'docs/guide.md') -Force
    }

    # Eval 5: Kritik yuzey zorunlu duraklama (interrupt)
    Assert-Eval '5/5 Kritik yuzey interrupt kilidi (checkpoint)' {
        [IO.File]::WriteAllText((Join-Path $proj 'Dockerfile'), 'FROM scratch', [Text.UTF8Encoding]::new($false))
        & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $proj '.agents/bin/index.ps1') | Out-Null
        if ($LASTEXITCODE -ne 0) { throw 'Eval projesinin dizini yenilenemedi' }
        $interruptOutput = (& powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $proj '.agents/bin/checkpoint.ps1') -Files 'Dockerfile' -Message 'chore: add dockerfile' -NoDocs 'eval: bos imaj' -DryRun 2>&1 | Out-String)
        if ($LASTEXITCODE -ne 2) { throw "Kritik yuzey interrupt exit 2 donmeliydi, donen: $LASTEXITCODE`n$interruptOutput" }
        & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $proj '.agents/bin/checkpoint.ps1') -Files 'Dockerfile' -Message 'chore: add dockerfile' -NoDocs 'eval: bos imaj' -AcknowledgeCritical -DryRun | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "AcknowledgeCritical ile gecmeliydi, donen: $LASTEXITCODE" }
    }

    Write-Host ''
    Write-Host ("EVALS: PASS ($passed/$total)") -ForegroundColor Green
    exit 0
} finally {
    Remove-Item -LiteralPath $evalBase -Recurse -Force -ErrorAction SilentlyContinue
}
