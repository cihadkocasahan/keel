# flow-test.ps1 — Uçtan uca akış testi (v2): proje doğuşu + fabrika üretimi (şablon, skill, ekip).
# Kullanım:
#   .\scripts\flow-test.ps1            # tüm bölümler
#   .\scripts\flow-test.ps1 -Keep      # üretilenleri silme (inceleme)
[CmdletBinding()]
param([switch]$Keep)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_lib.ps1')

$root = (Resolve-Path -LiteralPath (Split-Path -Parent $PSScriptRoot)).Path
$server = Join-Path $root 'mcp/kit-server.mjs'
$projRel = 'projects/_flow-test'
$projAbs = Join-Path $root $projRel
$answers = '.answers/project-flow-test.json'

$fails = @()
function Check([string]$name, [bool]$ok, [string]$detail = '') {
    if ($ok) { Write-Host ('[PASS] ' + $name) -ForegroundColor Green }
    else {
        Write-Host ('[FAIL] ' + $name + '  ' + $detail) -ForegroundColor Red
        $script:fails += $name
    }
}

function Invoke-Mcp([object[]]$messages) {
    $file = Join-Path $env:TEMP ('flow-' + [guid]::NewGuid().ToString('N') + '.jsonl')
    $lines = @()
    foreach ($m in $messages) { $lines += ($m | ConvertTo-Json -Depth 6 -Compress) }
    [System.IO.File]::WriteAllText($file, (($lines -join "`n") + "`n"), (New-Object System.Text.UTF8Encoding($false)))
    $raw = cmd /c ('node "' + $server + '" < "' + $file + '"')
    Remove-Item $file -Force -ErrorAction SilentlyContinue
    $out = @()
    foreach ($l in ($raw -split "`n")) {
        if ([string]::IsNullOrWhiteSpace($l)) { continue }
        try { $out += ($l | ConvertFrom-Json) } catch { }
    }
    return $out
}

function Get-Text($resp) {
    if ($resp -and $resp.result -and $resp.result.content) { return [string]$resp.result.content[0].text }
    if ($resp -and $resp.error) { return ('ERROR: ' + $resp.error.message) }
    return ''
}

function Run-Verify([string]$rootPath) {
    $o = & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $rootPath 'scripts/verify.ps1') -Strict 6>&1 | Out-String
    return [PSCustomObject]@{ Code = $LASTEXITCODE; Text = $o }
}

# ── 1) PROJE: MCP ile doğuş ────────────────────────────────────────────────
Write-Host ''
Write-Host '── 1) Proje doğuşu (MCP) ──' -ForegroundColor Cyan
if (Test-Path -LiteralPath $projAbs) { Remove-Item -LiteralPath $projAbs -Recurse -Force }
$answersAbs = Join-Path $root $answers
$answersDir = Split-Path -Parent $answersAbs
if (-not (Test-Path -LiteralPath $answersDir)) { New-Item -ItemType Directory -Path $answersDir -Force | Out-Null }
$projAnswersObj = [ordered]@{
    PROJECT_NAME   = 'Flow Test'
    OWNER          = 'Test Fixture'
    DATE           = (Get-Date).ToString('yyyy-MM-dd')
    VERSION        = '0.1.0'
    START          = '.\scripts\verify.ps1'
    DOMAIN         = 'Akış testi — MCP ile proje doğuşu ve kapılar'
    GOAL           = 'Fabrika hattının uçtan uca proje, şablon, skill ve ekip ürettiğini doğrulamak.'
    STACK          = 'PowerShell 5.1 + MCP (node)'
    CONSTRAINTS    = "- Geçici akış testi projesidir`n- Ürün kodu içermez"
    ROLES          = '- reviewer: `.agents/personas/reviewer.md` — doğrulama'
    DEV_COMMANDS   = '- `.\scripts\verify.ps1 -Strict`' + "`n" + '- `.\scripts\index.ps1 -Check`'
    DONE_CRITERIA  = 'Tüm doğuştan gelen dosyalar ve kapılar yeşil.'
    NOW            = "- **Aşama:** akış testi`n- **Aktif iş:** doğrulama`n- **Hazır olan:** iskelet`n- **Hazır olmayan:** yok"
    DECISIONS      = '| — | Geçici test projesi | ' + (Get-Date).ToString('yyyy-MM-dd') + ' |'
    OPEN_QUESTIONS = '- [?] (yok)'
    NEXT           = '1. `.\scripts\verify.ps1 -Strict`'
    LAST_WORK      = 'İskelet kuruldu.'
    DONE           = '- İlk kurulum yapıldı.'
    WIP            = '- Yok.'
    TRAPS          = '- Test bitince silinir.'
    ANCHORS        = '- `CONTEXT.md`' + "`n" + '- `AGENTS.md`'
}
[System.IO.File]::WriteAllText($answersAbs, ($projAnswersObj | ConvertTo-Json -Depth 4), (New-Object System.Text.UTF8Encoding($false)))

$r = Invoke-Mcp @(
    @{ jsonrpc = '2.0'; id = 1; method = 'initialize'; params = @{ protocolVersion = '2024-11-05'; capabilities = @{}; clientInfo = @{ name = 'flow-test'; version = '1' } } },
    @{ jsonrpc = '2.0'; id = 2; method = 'tools/call'; params = @{ name = 'kit_init_project'; arguments = @{ name = 'Flow Test'; path = $projRel; answers = $answers; confirm = $true } } }
)
$t = Get-Text ($r | Where-Object { $_.id -eq 2 } | Select-Object -First 1)
Check 'MCP init exit=0' ($t -match 'exit=0')
Check 'MCP init verify yeşil' ($t -match 'verify exit=0')
Check 'proje klasörü oluştu' (Test-Path -LiteralPath $projAbs)

$birth = @('AGENTS.md', 'CONTEXT.md', 'CHANGELOG.md', 'agent.config.json', '.agents', 'templates', 'scripts', 'skills', 'teams', 'designer', 'mcp')
foreach ($item in $birth) { Check ('doğuştan: ' + $item) (Test-Path -LiteralPath (Join-Path $projAbs $item)) }
Check 'doğuştan: mcp/kit-server.mjs' (Test-Path -LiteralPath (Join-Path $projAbs 'mcp/kit-server.mjs'))

# ── 2) ŞABLON üretimi ──────────────────────────────────────────────────────
Write-Host ''
Write-Host '── 2) Şablon üretimi (designer) ──' -ForegroundColor Cyan
$cardPath = Join-Path $root 'agent.config.json'
$cardBackup = [System.IO.File]::ReadAllText($cardPath, [System.Text.Encoding]::UTF8)
$rulesPath = Join-Path $root '.agents/rules/skills.rules'
$rulesBackup = [System.IO.File]::ReadAllText($rulesPath, [System.Text.Encoding]::UTF8)

$tplId = 'flow-tpl-test'
$brief = Join-Path $root ('designer/briefs/' + $tplId + '.json')
$briefJson = @{
    id       = $tplId
    title    = 'Flow Şablon Testi'
    output   = ('docs/' + $tplId + '.md')
    purpose  = 'Akış testi için geçici şablon.'
    docTitle = '# Flow Şablon — {{ANS:TOPIC}}'
    meta     = @(@{ id = 'TOPIC'; prompt = 'Konu'; type = 'text'; required = $true })
    sections = @(
        @{ id = 'CONTEXT'; heading = 'Bağlam'; required = $true; type = 'multiline'; prompt = 'Bağlam'; hint = 'tek paragraf' },
        @{ id = 'NOTES'; heading = 'Notlar'; required = $false; type = 'multiline'; prompt = 'Notlar'; hint = 'madde madde' }
    )
}
[System.IO.File]::WriteAllText($brief, ($briefJson | ConvertTo-Json -Depth 6), (New-Object System.Text.UTF8Encoding($false)))
& powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'scripts/new-template.ps1') -Brief $brief | Out-Null
Check 'şablon dosyası üretildi' (Test-Path -LiteralPath (Join-Path $root ('templates/' + $tplId + '.md')))
Check 'şema dosyası üretildi' (Test-Path -LiteralPath (Join-Path $root ('.agents/schemas/' + $tplId + '.json')))
$v = Run-Verify $root
Check 'şablon sonrası verify -Strict = 0 (R14 parite)' ($v.Code -eq 0) (($v.Text -split "`r?`n" | Select-String 'FAIL:').Line -join ' ')

# ── 3) SKILL üretimi + R24 kapısı ──────────────────────────────────────────
Write-Host ''
Write-Host '── 3) Skill üretimi + R24 ──' -ForegroundColor Cyan
$skillSlug = 'flow-skill-test'
$packPath = Join-Path $root 'designer/briefs/flow-skill-pack.json'
$pack = @{
    pack  = 'flow-skill'
    title = 'Flow Skill Testi'
    common = @{ VERSION = '0.1.0'; DATE = (Get-Date).ToString('yyyy-MM-dd') }
    skills = @(@{
            name        = $skillSlug
            TITLE       = 'Flow Skill Testi'
            DESCRIPTION = 'Akış testi için geçici skill; tür satırı olmadan R24 vermelidir, satır eklenince yeşile dönmelidir.'
            WHEN        = '- Akış testi koşarken'
            INPUTS      = '- Test bağlamı'
            STEPS       = '1. Testi çalıştır.'
            OUTPUTS     = '- Test sonucu'
            CHECKLIST   = '- [ ] Test geçti'
        })
}
[System.IO.File]::WriteAllText($packPath, ($pack | ConvertTo-Json -Depth 6), (New-Object System.Text.UTF8Encoding($false)))
& powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'scripts/new-skills.ps1') -Pack $packPath -NonInteractive | Out-Null
$skillFile = Join-Path $root ('skills/' + $skillSlug + '/SKILL.md')
Check 'skill dosyası üretildi' (Test-Path -LiteralPath $skillFile)

$v = Run-Verify $root
Check 'türsüz skill → R24 FAIL' (($v.Code -ne 0) -and ($v.Text -match 'R24'))

$add = $rulesBackup.TrimEnd() + "`n" + $skillSlug + "`tcomponent`tgecici test`n"
[System.IO.File]::WriteAllText($rulesPath, $add, (New-Object System.Text.UTF8Encoding($false)))
$v = Run-Verify $root
Check 'tür satırı eklenince verify = 0' ($v.Code -eq 0) (($v.Text -split "`r?`n" | Select-String 'FAIL:').Line -join ' ')

# ── 4) EKİP üretimi + R23 kapısı ───────────────────────────────────────────
Write-Host ''
Write-Host '── 4) Ekip üretimi + R23 ──' -ForegroundColor Cyan
$teamName = 'Flow Takim'
$teamSlug = ConvertTo-Slug $teamName
$teamAnswers = Join-Path $root '.answers/team-flow-test.json'
$teamJson = @{
    TEAM_NAME   = $teamSlug
    TITLE       = 'Flow Takım'
    DESCRIPTION = 'Akış testi için geçici ekip; kapıları komut + beklenen biçiminde taşımalıdır.'
    VERSION     = '0.1.0'
    DATE        = (Get-Date).ToString('yyyy-MM-dd')
    MISSION     = 'Akış testini uçtan uca koşturmak.'
    WHEN        = '- Akış testi gerektiğinde'
    MEMBERS     = '| test-uyesi | `skills/' + $skillSlug + '/SKILL.md` | test sonucu |'
    HANDOFF     = '1. test-uyesi → `skills/' + $skillSlug + '/SKILL.md` → sonuç'
    GATES       = '1. Denetim: `scripts/verify.ps1 -Strict` → 0 FAIL'
    ESCALATION  = '- Geri alınamaz işlem'
}
$teamDir = Split-Path -Parent $teamAnswers
if (-not (Test-Path -LiteralPath $teamDir)) { New-Item -ItemType Directory -Path $teamDir -Force | Out-Null }
[System.IO.File]::WriteAllText($teamAnswers, ($teamJson | ConvertTo-Json -Depth 6), (New-Object System.Text.UTF8Encoding($false)))
& powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'scripts/new-team.ps1') -Name $teamName -Answers $teamAnswers -NonInteractive | Out-Null
Check 'ekip dosyası üretildi' (Test-Path -LiteralPath (Join-Path $root ('teams/' + $teamSlug + '/TEAM.md')))
$v = Run-Verify $root
Check 'ekip sonrası verify = 0 (R23 kapı komutu)' ($v.Code -eq 0) (($v.Text -split "`r?`n" | Select-String 'FAIL:').Line -join ' ')

# ── 5) TEMİZLİK ────────────────────────────────────────────────────────────
Write-Host ''
Write-Host '── 5) Temizlik ──' -ForegroundColor Cyan
if (-not $Keep) {
    Remove-Item -LiteralPath (Join-Path $root ('templates/' + $tplId + '.md')) -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath (Join-Path $root ('.agents/schemas/' + $tplId + '.json')) -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $brief -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath (Join-Path $root ('skills/' + $skillSlug)) -Recurse -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $packPath -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath (Join-Path $root ('.answers/skill-' + $skillSlug + '.json')) -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath (Join-Path $root ('teams/' + $teamSlug)) -Recurse -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $teamAnswers -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $answersAbs -Force -ErrorAction SilentlyContinue
    if (Test-Path -LiteralPath $projAbs) { Remove-Item -LiteralPath $projAbs -Recurse -Force }
    [System.IO.File]::WriteAllText($cardPath, $cardBackup, (New-Object System.Text.UTF8Encoding($false)))
    [System.IO.File]::WriteAllText($rulesPath, $rulesBackup, (New-Object System.Text.UTF8Encoding($false)))

    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'scripts/index.ps1') | Out-Null
    $ic = & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'scripts/index.ps1') -Check 6>&1 | Out-String
    Check 'temizlik sonrası index güncel' ($LASTEXITCODE -eq 0)
    $v = Run-Verify $root
    Check 'temizlik sonrası verify = 0' ($v.Code -eq 0) (($v.Text -split "`r?`n" | Select-String 'FAIL:').Line -join ' ')
}

Write-Host ''
if ($fails.Count -gt 0) {
    Write-Host ('AKIŞ TESTİ: ' + $fails.Count + ' FAIL') -ForegroundColor Red
    exit 1
}
Write-Host 'AKIŞ TESTİ: TAMAM' -ForegroundColor Green
exit 0
