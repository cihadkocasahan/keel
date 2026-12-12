# Project workflow smoke checks. Only fixture projects in a new temp directory.
$ErrorActionPreference = 'Stop'
$fixture = Join-Path ([IO.Path]::GetTempPath()) ('agent-kit-workflow-' + [guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($fixture)
$fixture = (Resolve-Path -LiteralPath $fixture).Path
$init = Join-Path $PSScriptRoot 'init-project.ps1'
$align = Join-Path $PSScriptRoot 'align-project.ps1'
$utf8 = [Text.UTF8Encoding]::new($false)

function Assert-True($Condition, [string]$Message) {
    if (!$Condition) { throw $Message }
}

function Assert-Rejected([scriptblock]$Attempt, [string]$Expected) {
    try { & $Attempt } catch {
        if ($_.Exception.Message.Contains($Expected)) { return }
        throw
    }
    throw "Expected rejection: $Expected"
}

try {
    $fresh = Join-Path $fixture 'fresh'
    & $init -Name 'Fresh' -Path $fresh -Profile lite -Stack generic -NonInteractive | Out-Null
    Assert-True ($LASTEXITCODE -eq 0) 'Lite init failed'
    Assert-True (Test-Path -LiteralPath (Join-Path $fresh '.agents/bin/workflow.mjs')) 'Lite init omitted the runner'
    Assert-True (Test-Path -LiteralPath (Join-Path $fresh '.agents/bin/workflow.ps1')) 'Lite init omitted the PowerShell entry point'
    $freshProfile = Join-Path $fresh '.agents/project-workflow.json'
    $profile = Get-Content -LiteralPath $freshProfile -Raw | ConvertFrom-Json
    Assert-True (Test-Path -LiteralPath (Join-Path $fresh $profile.team)) 'Missing generated team'
    $open = & (Join-Path $fresh '.agents/bin/sync-context.ps1') -Mode Open -Compact 6>&1 | Out-String
    Assert-True ($open.Contains($profile.team)) 'First open did not show team'
    $close = & (Join-Path $fresh '.agents/bin/sync-context.ps1') -Mode Close -Compact 6>&1 | Out-String
    Assert-True ($LASTEXITCODE -eq 0 -and $close.Contains('0 FAIL')) 'Compact close verification failed'

    $existing = Join-Path $fixture 'existing'
    [void][IO.Directory]::CreateDirectory($existing)
    $sentinel = Join-Path $existing 'setup.iss'
    [IO.File]::WriteAllText($sentinel, 'fixture', $utf8)
    $preview = & $align -Path $existing -DryRun 6>&1 | Out-String
    Assert-True ($preview.Contains('release-acceptance')) 'Alignment preview missed installer signal'
    Assert-True ($preview.Contains('.agents/bin/workflow.mjs')) 'Alignment preview omitted the runner'
    Assert-True ($preview.Contains('.agents/bin/workflow.ps1')) 'Alignment preview omitted the PowerShell entry point'
    Assert-True ((@(Get-ChildItem -LiteralPath $existing -Force)).Count -eq 1) 'Dry run wrote to the project'
    & git -C $existing init -q
    Assert-True ($LASTEXITCODE -eq 0) 'Fixture git init failed'
    $hooks = Join-Path $existing 'custom-hooks'
    [void][IO.Directory]::CreateDirectory($hooks)
    [IO.File]::WriteAllText((Join-Path $hooks 'pre-commit'), '# fixture', $utf8)
    & git -C $existing config core.hooksPath custom-hooks
    & $align -Path $existing -Apply | Out-Null
    Assert-True ($LASTEXITCODE -eq 0) 'Existing project alignment failed'
    Assert-True ((& git -C $existing config --get core.hooksPath) -eq 'custom-hooks') 'Existing hooks were changed'
    Assert-True (([IO.File]::ReadAllText($sentinel)) -eq 'fixture') 'Existing source was changed'
    $existingProfile = Join-Path $existing '.agents/project-workflow.json'
    $initialHash = (Get-FileHash -LiteralPath $existingProfile).Hash
    $initialTeam = (Get-FileHash -LiteralPath (Join-Path $existing $profile.team)).Hash
    $workflow = Join-Path $existing '.agents/bin/workflow.ps1'
    $recipes = Join-Path $existing '.devin/workflows'
    [void][IO.Directory]::CreateDirectory($recipes)
    $recipe = Join-Path $recipes 'custom.json'
    [IO.File]::WriteAllText($recipe, '{"schema":1,"stages":[[{"id":"check","role":"reviewer"}]]}', $utf8)
    $recipeHash = (Get-FileHash -LiteralPath $recipe).Hash
    $run = & $workflow -Path $existing -Action Start -File $recipe | ConvertFrom-Json
    Assert-True ($LASTEXITCODE -eq 0 -and $run.steps[0].id -eq 'check') 'Aligned runner could not start custom recipe'
    & git -C $existing check-ignore -q -- ('.zwork/workflow-runs/' + $run.id + '/0000000001.json')
    Assert-True ($LASTEXITCODE -eq 0) 'Local runs should be ignored'
    & $align -Path $existing -Apply | Out-Null
    Assert-True ($LASTEXITCODE -eq 0) 'Repeated alignment failed'
    Assert-True ((Get-FileHash -LiteralPath $existingProfile).Hash -eq $initialHash) 'Profile was overwritten'
    Assert-True ((Get-FileHash -LiteralPath (Join-Path $existing $profile.team)).Hash -eq $initialTeam) 'Team was overwritten'
    Assert-True ((Get-FileHash -LiteralPath $recipe).Hash -eq $recipeHash) 'Alignment overwrote a workflow recipe'
    $saved = & $workflow -Path $existing -Action Inspect -RunId $run.id | ConvertFrom-Json
    Assert-True ($LASTEXITCODE -eq 0 -and $saved.revision -eq $run.revision) 'Alignment did not preserve the run'
    $claimed = & $workflow -Path $existing -Action Claim -RunId $run.id -Step check -Role reviewer -Actor fixture | ConvertFrom-Json
    $evidence = 'Doğrulama "kanıtı" klasör\dosya.json'
    $done = & $workflow -Path $existing -Action Complete -RunId $run.id -Claim $claimed.claim -Result ok -Evidence $evidence | ConvertFrom-Json
    Assert-True ($LASTEXITCODE -eq 0 -and $done.attempts[0].evidence -ceq $evidence) 'PowerShell changed the evidence argument'
    $sync = Join-Path $PSScriptRoot 'sync-kit.ps1'
    & $sync -External $existing -Only $existing -DryRun | Out-Null
    Assert-True ($LASTEXITCODE -eq 0) 'External sync found workflow drift after alignment'

    $full = Join-Path $fixture 'full-example'
    & $init -Name 'Full Example' -Path $full -Profile full -NonInteractive | Out-Null
    Assert-True ($LASTEXITCODE -eq 0) 'Full init failed'
    Assert-True (Test-Path -LiteralPath (Join-Path $full 'scripts/workflow.mjs')) 'Full init omitted the runner'
    Assert-True (Test-Path -LiteralPath (Join-Path $full 'scripts/workflow.ps1')) 'Full init omitted the PowerShell entry point'
    Assert-True (Test-Path -LiteralPath (Join-Path $full '.agents/project-workflow.json')) 'Full init omitted profile'

    $runner = Join-Path $existing '.agents/bin/project-workflow.ps1'
    $rev = 'a' * 40
    [IO.File]::WriteAllText((Join-Path $existing 'evidence.txt'), 'synthetic fixture evidence', $utf8)
    $record = @{ revision = $rev; implementer = 'builder'; results = @(
        @{ id = 'scope'; status = 'passed'; artifact = 'evidence.txt' },
        @{ id = 'verification'; status = 'passed'; artifact = 'evidence.txt' },
        @{ id = 'independent-review'; status = 'passed'; artifact = 'evidence.txt'; reviewer = 'reviewer' }
    ) }
    $inputFile = Join-Path $existing 'evidence.json'
    function Write-Evidence { [IO.File]::WriteAllText($inputFile, ($record | ConvertTo-Json -Depth 6), $utf8) }
    Write-Evidence
    & $runner -Mode Verify -Path $existing -Stage Review -Revision $rev -Evidence evidence.json
    Assert-Rejected { & $runner -Mode Verify -Path $existing -Stage Release -Revision $rev -Evidence evidence.json } 'product-acceptance'
    Assert-Rejected { & $runner -Mode Verify -Path $existing -Stage Review -Revision ('b' * 40) -Evidence evidence.json } 'revizyona'
    $record.results[2].reviewer = 'builder'
    Write-Evidence
    Assert-Rejected { & $runner -Mode Verify -Path $existing -Stage Review -Revision $rev -Evidence evidence.json } 'inceleyen'
    $record.results[2].reviewer = 'reviewer'
    $record.results[1].artifact = '../evidence.txt'
    Write-Evidence
    Assert-Rejected { & $runner -Mode Verify -Path $existing -Stage Review -Revision $rev -Evidence evidence.json } 'Proje disi'
    $record.results[1].artifact = 'evidence.txt'
    $record.results += @{ id = 'product-acceptance'; status = 'passed'; artifact = 'evidence.txt' }
    Write-Evidence
    Assert-Rejected { & $runner -Mode Verify -Path $existing -Stage Release -Revision $rev -Evidence evidence.json } 'release-acceptance'
    $record.results += @{ id = 'release-acceptance'; status = 'passed'; artifact = 'evidence.txt' }
    Write-Evidence
    & $runner -Mode Verify -Path $existing -Stage Release -Revision $rev -Evidence evidence.json
    Assert-Rejected { & $runner -Mode Verify -Path $existing -Stage Release -Revision $rev -Evidence evidence.json -Candidate setup.iss } 'SHA-256'
    $record.candidateSha256 = (Get-FileHash -LiteralPath $sentinel).Hash
    Write-Evidence
    & $runner -Mode Verify -Path $existing -Stage Release -Revision $rev -Evidence evidence.json -Candidate setup.iss
    Write-Host 'PROJECT WORKFLOW: PASS'
} finally {
    $temp = (Resolve-Path -LiteralPath ([IO.Path]::GetTempPath())).Path.TrimEnd([char]92, [char]47)
    if ([IO.Path]::GetDirectoryName($fixture) -eq $temp -and (Split-Path -Leaf $fixture) -cmatch '^agent-kit-workflow-[a-f0-9]{32}$') {
        Remove-Item -LiteralPath $fixture -Recurse -Force
    }
}
