# project-workflow-test.ps1 — projelere giden PowerShell giriş noktalarının duman testi.
# Mantık Node testlerinde (tests/*.test.mjs); burada yalnız PowerShell katmanı sınanır: argümanlar (tırnak,
# ters bölü, Türkçe karakter) bozulmadan geçer, hatalar PowerShell'e yansır. Yalnız yeni bir geçici klasörde çalışır.
$ErrorActionPreference = 'Stop'
$fixture = Join-Path ([IO.Path]::GetTempPath()) ('agent-Keel-workflow-' + [guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($fixture)
$fixture = (Resolve-Path -LiteralPath $fixture).Path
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
    $p = Join-Path $fixture 'fresh'
    & (Join-Path $PSScriptRoot 'init-project.ps1') -Name 'Fresh' -Path $p -Profile lite -Stack generic -NonInteractive | Out-Null
    Assert-True ($LASTEXITCODE -eq 0) 'Lite init failed'
    $bin = Join-Path $p '.agents/bin'
    # Bu test giriş noktalarını sınar; seçim kapıları tests/adim.test.mjs ve tests/kapat.test.mjs içinde sınanır.
    $cardFile = Join-Path $p 'agent.config.json'
    $card = Get-Content -LiteralPath $cardFile -Raw -Encoding UTF8 | ConvertFrom-Json
    $card.sdlc.enforce = $false
    [IO.File]::WriteAllText($cardFile, ($card | ConvertTo-Json -Depth 20), $utf8)
    foreach ($f in @('workflow.ps1', 'sync-context.ps1', 'project-workflow.ps1')) {
        Assert-True (Test-Path -LiteralPath (Join-Path $bin $f)) ('Lite init omitted ' + $f)
    }
    $profile = Get-Content -LiteralPath (Join-Path $p '.agents/project-workflow.json') -Raw | ConvertFrom-Json
    $open = & (Join-Path $bin 'sync-context.ps1') -Mode Open -Compact 6>&1 | Out-String
    Assert-True ($open.Contains($profile.team)) 'First open did not show team'
    $close = & (Join-Path $bin 'sync-context.ps1') -Mode Close -Compact 6>&1 | Out-String
    Assert-True ($LASTEXITCODE -eq 0 -and $close.Contains('0 FAIL')) 'Compact close verification failed'

    $workflow = Join-Path $bin 'workflow.ps1'
    $recipes = Join-Path $p '.devin/workflows'
    [void][IO.Directory]::CreateDirectory($recipes)
    $recipe = Join-Path $recipes 'custom.json'
    [IO.File]::WriteAllText($recipe, '{"schema":1,"stages":[[{"id":"check","role":"reviewer"}]]}', $utf8)
    $run = & $workflow -Path $p -Action Start -File $recipe | ConvertFrom-Json
    Assert-True ($LASTEXITCODE -eq 0 -and $run.steps[0].id -eq 'check') 'Runner could not start custom recipe'
    $claimed = & $workflow -Path $p -Action Claim -RunId $run.id -Step check -Role reviewer -Actor fixture | ConvertFrom-Json
    $evidence = 'Doğrulama "kanıtı" klasör\dosya.json'
    $done = & $workflow -Path $p -Action Complete -RunId $run.id -Claim $claimed.claim -Result ok -Evidence $evidence | ConvertFrom-Json
    Assert-True ($LASTEXITCODE -eq 0 -and $done.attempts[0].evidence -ceq $evidence) 'PowerShell changed the evidence argument'

    $runner = Join-Path $bin 'project-workflow.ps1'
    $rev = 'a' * 40
    $candidate = Join-Path $p 'setup.iss'
    [IO.File]::WriteAllText($candidate, 'fixture', $utf8)
    [IO.File]::WriteAllText((Join-Path $p 'evidence.txt'), 'synthetic fixture evidence', $utf8)
    $record = @{ revision = $rev; implementer = 'builder'; results = @(
        @{ id = 'scope'; status = 'passed'; artifact = 'evidence.txt' },
        @{ id = 'verification'; status = 'passed'; artifact = 'evidence.txt' },
        @{ id = 'independent-review'; status = 'passed'; artifact = 'evidence.txt'; reviewer = 'reviewer' }
    ) }
    $inputFile = Join-Path $p 'evidence.json'
    function Write-Evidence { [IO.File]::WriteAllText($inputFile, ($record | ConvertTo-Json -Depth 6), $utf8) }
    Write-Evidence
    & $runner -Mode Verify -Path $p -Stage Review -Revision $rev -Evidence evidence.json
    Assert-Rejected { & $runner -Mode Verify -Path $p -Stage Review -Revision ('b' * 40) -Evidence evidence.json } 'revizyona'
    $record.results += @{ id = 'product-acceptance'; status = 'passed'; artifact = 'evidence.txt' }
    $record.results += @{ id = 'release-acceptance'; status = 'passed'; artifact = 'evidence.txt' }
    Write-Evidence
    Assert-Rejected { & $runner -Mode Verify -Path $p -Stage Release -Revision $rev -Evidence evidence.json -Candidate setup.iss } 'SHA-256'
    $record.candidateSha256 = (Get-FileHash -LiteralPath $candidate).Hash
    Write-Evidence
    & $runner -Mode Verify -Path $p -Stage Release -Revision $rev -Evidence evidence.json -Candidate setup.iss
    Write-Host 'PROJECT WORKFLOW (PowerShell giriş noktaları): PASS'
} finally {
    $temp = (Resolve-Path -LiteralPath ([IO.Path]::GetTempPath())).Path.TrimEnd([char]92, [char]47)
    if ([IO.Path]::GetDirectoryName($fixture) -eq $temp -and (Split-Path -Leaf $fixture) -cmatch '^agent-Keel-workflow-[a-f0-9]{32}$') {
        Remove-Item -LiteralPath $fixture -Recurse -Force
    }
}
