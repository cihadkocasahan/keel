# alignment-test.ps1 — "taze ajan hizalanma" testi.
# Hiç hafızası olmayan bir ajanın, yalnızca proje dosyalarından ne yapacağını
# çıkarabildiğini kanıtlar: ne, nerede, sıradaki komut, kapılar, platform vaadi.
# Kullanım:
#   .\scripts\alignment-test.ps1                      # proje doğur, denetle, temizle
#   .\scripts\alignment-test.ps1 -Keep                # üretileni silme (inceleme)
#   .\scripts\alignment-test.ps1 -Project projects/<proje> -AuditOnly
# Çıkış: 0 hizalı · 1 FAIL var
[CmdletBinding()]
param(
    [string]$Project = 'projects/_alignment-test',
    [switch]$AuditOnly,
    [switch]$Keep
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_lib.ps1')

$root = (Resolve-Path -LiteralPath (Split-Path -Parent $PSScriptRoot)).Path
$projAbs = Resolve-AbsPath $root $Project
$projRel = $projAbs.Substring($root.Length).TrimStart('\', '/') -replace '\\', '/'
$answers = Join-Path $root '.answers/project-alignment.json'

$fails = @()
function Check([string]$name, [bool]$ok, [string]$detail = '') {
    if ($ok) { Write-Host ('[PASS] ' + $name) -ForegroundColor Green }
    else {
        Write-Host ('[FAIL] ' + $name + '  ' + $detail) -ForegroundColor Red
        $script:fails += $name
    }
}

# Anchor bloğunun gövdesi: <!-- @id:X --> ... <!-- @end -->
function Get-Block([string]$text, [string]$id) {
    $m = [regex]::Match($text, '<!--\s*@id:' + [regex]::Escape($id) + '([^>]*)-->')
    if (-not $m.Success) { return '' }
    $end = $text.IndexOf('<!-- @end -->', $m.Index + $m.Length, [StringComparison]::Ordinal)
    if ($end -lt 0) { return '' }
    return $text.Substring($m.Index + $m.Length, $end - ($m.Index + $m.Length)).Trim()
}

# Karşılaştırma için boşluk ve büyük/küçük harf duyarsız tek satır
function Normalize-Text([string]$text) {
    $flat = ($text -replace '\s+', ' ').Trim()
    $flat = $flat -replace '^\d+\.\s*', ''
    return $flat.ToLowerInvariant()
}

function Read-Text([string]$path) {
    if (-not (Test-Path -LiteralPath $path)) { return '' }
    return [System.IO.File]::ReadAllText($path, [System.Text.Encoding]::UTF8)
}

function Invoke-Mcp([object[]]$messages, [string]$server) {
    $file = Join-Path $env:TEMP ('align-' + [guid]::NewGuid().ToString('N') + '.jsonl')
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

# ── 0) Proje: MCP ile doğuş (AuditOnly değilse) ────────────────────────────
Write-Host ''
Write-Host ('── 0) Hedef: ' + $projRel + ' ──') -ForegroundColor Cyan

if (-not $AuditOnly) {
    # Güvenlik: bu script hedef klasörü siler. Yalnız alt çizgiyle başlayan geçici
    # klasörler (ör. projects/_alignment-test) silinebilir; gerçek proje için -AuditOnly.
    $leaf = Split-Path -Leaf $projAbs
    if ($leaf -notlike '_*') {
        Write-Host ('GÜVENLİK: -Project yalnız "_" ile başlayan geçici klasörü silebilir (hedef: ' + $leaf + ').') -ForegroundColor Red
        Write-Host '  Mevcut bir projeyi denetlemek için: -Project <yol> -AuditOnly' -ForegroundColor Red
        exit 1
    }
    if (-not $projAbs.StartsWith($root, [StringComparison]::OrdinalIgnoreCase)) {
        Write-Host ('GÜVENLİK: hedef kit kökünün dışında: ' + $projAbs) -ForegroundColor Red
        exit 1
    }
    if (Test-Path -LiteralPath $projAbs) { Remove-Item -LiteralPath $projAbs -Recurse -Force }

    # Gerçekçi cevap seti: ürünü kodlayacak ajana devredilecek proje gibi
    $a = [ordered]@{
        PROJECT_NAME  = 'Hizalama Testi'
        OWNER         = 'Sistem'
        DATE          = (Get-Date).ToString('yyyy-MM-dd')
        VERSION       = '0.1.0'
        START         = '.\scripts\verify.ps1'
        DOMAIN        = 'Taze ajan hizalanması — fabrikanın ürettiği proje kendi kendini anlatır'
        GOAL          = 'Hiç hafızası olmayan bir ajanın yalnızca dosyalardan ilk komutu ve sıradaki adımı bulması.'
        STACK         = 'PowerShell 5.1 + MCP (node) — ürün kodu yok'
        CONSTRAINTS   = "- Test projesi geçicidir`n- Üretim kodu içermez"
        ROLES         = '- reviewer: `.agents/personas/reviewer.md` — hizalama raporu'
        DEV_COMMANDS  = '- `.\scripts\verify.ps1 -Strict`' + "`n" + '- `.\scripts\index.ps1 -Check`'
        DONE_CRITERIA = 'Taze ajan dört soruyu dosyalardan cevaplayabiliyor.'
        NOW           = "- **Aşama:** hizalama testi`n- **Aktif iş:** ilk komut + sıradaki adım`n- **Hazır olan:** sözleşme`n- **Hazır olmayan:** ürün"
        DECISIONS     = '| — | Test projesi kalıcı değil | ' + (Get-Date).ToString('yyyy-MM-dd') + ' |'
        OPEN_QUESTIONS = '- [?] (yok)'
        NEXT          = '1. `.\scripts\alignment-test.ps1`'
        LAST_WORK     = 'İskelet kuruldu.'
        DONE          = '- Dört dosya üretildi.'
        WIP           = '- Ürün yok.'
        TRAPS         = '- Test projesi silinmeden INDEX güncellenmezse `-Check` kırmızı yanar.'
        ANCHORS       = '- `CONTEXT.md`' + "`n" + '- `AGENTS.md`'
    }
    $dir = Split-Path -Parent $answers
    if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    [System.IO.File]::WriteAllText($answers, ($a | ConvertTo-Json -Depth 4), (New-Object System.Text.UTF8Encoding($false)))

    $server = Join-Path $root 'mcp/kit-server.mjs'
    $initMsgs = @(
        @{ jsonrpc = '2.0'; id = 1; method = 'initialize'; params = @{ protocolVersion = '2024-11-05'; capabilities = @{}; clientInfo = @{ name = 'alignment-test'; version = '1' } } },
        @{ jsonrpc = '2.0'; id = 2; method = 'tools/call'; params = @{ name = 'kit_init_project'; arguments = @{ name = 'Hizalama Testi'; path = $projRel; answers = '.answers/project-alignment.json'; confirm = $true } } }
    )
    $r = Invoke-Mcp -messages $initMsgs -server $server
    $t = Get-Text ($r | Where-Object { $_.id -eq 2 } | Select-Object -First 1)
    Check 'MCP init exit=0' ($t -match 'exit=0') ($t -split "`n" | Select-Object -First 1)
    Check 'proje klasörü oluştu' (Test-Path -LiteralPath $projAbs) $projRel
}

if (-not (Test-Path -LiteralPath $projAbs)) {
    Write-Host ('[FAIL] hedef proje yok: ' + $projRel) -ForegroundColor Red
    exit 1
}

# Kapsam: hizalama sözleşmesi proje kopyaları içindir (kind=project).
# Kit kopyasının giriş dosyası `kit-agents` şablonundan gelir, ayrı bir sözleşmedir.
$targetCard = Join-Path $projAbs 'agent.config.json'
if (Test-Path -LiteralPath $targetCard) {
    $kind = [string]((Read-Text $targetCard) | ConvertFrom-Json).kind
    if ($kind -and $kind -ne 'project') {
        Write-Host ('[SKIP] ' + $projRel + ' kind=' + $kind + ' — hizalama testi proje sözleşmesini ölçer.') -ForegroundColor Yellow
        Write-Host 'HİZALAMA: ATLANDI (kit kopyası) — proje kopyalarında -AuditOnly ile koş.' -ForegroundColor Yellow
        exit 0
    }
}

# ── 1) Sözleşme: ajan neyi, hangi sırayla okuyacak ─────────────────────────
Write-Host ''
Write-Host '── 1) Sözleşme (AGENTS.md) ──' -ForegroundColor Cyan

$agents = Read-Text (Join-Path $projAbs 'AGENTS.md')
Check 'AGENTS.md var' (-not [string]::IsNullOrWhiteSpace($agents))
$firstCmdLine = ''
$mFirst = [regex]::Match($agents, 'İlk komut[^\r\n]*')
if ($mFirst.Success) { $firstCmdLine = $mFirst.Value }
$cmdFiles = @([regex]::Matches($firstCmdLine, '[A-Za-z0-9_.\\/-]+\.ps1') | ForEach-Object { $_.Value -replace '^\.?\\', '' })
$cmdOk = ($cmdFiles.Count -gt 0)
foreach ($c in $cmdFiles) {
    if (-not (Test-Path -LiteralPath (Join-Path $projAbs ($c -replace '/', '\')))) { $cmdOk = $false }
}
Check 'ilk komut satırı var' ($firstCmdLine -ne '') 'AGENTS.md → "İlk komut" satırı yok'
Check 'ilk komut dosyası projede var' $cmdOk ('AGENTS.md ilk komut: ' + $firstCmdLine)
Check 'session-bootstrap okuma sırasında' ($agents.Contains('session-bootstrap')) 'R21: platform hizası atlanıyor'
Check 'session-openup okuma sırasında' ($agents.Contains('session-openup'))
Check 'session-close okuma sırasında' ($agents.Contains('session-close'))
Check 'platform vaadi yazılı' ($agents.Contains('AGENTS.md` okuyan her platformda') -or $agents.Contains('AGENTS.md okuyan her platformda')) 'platform bağımsızlık cümlesi yok'
$constraintBlock = Get-Block $agents 'CONSTRAINTS'
$agentBan = ($constraintBlock -match 'YASAK|yasak')
$scopeNote = ($agents.Contains('doğrulama komutlarını çalıştırmasını engellemez') -or $agents.Contains('kısıtın dışındadır'))
Check 'kısıt kapsamı yazılı (ürün ≠ ajan)' ((-not $agentBan) -or $scopeNote) 'AGENTS.md yasak koyuyor ama ürünü mi ajanı mı bağladığını söylemiyor; taze ajan doğrulamayı reddetti'
Check 'ekip katmanı keşfedilebilir' ($agents.Contains('team.ps1')) 'AGENTS.md ekip katmanını anmıyor; ajan ekipleri kendiliğinden keşfedemez'
Check 'araştırma kuralı yazılı' ($agents.Contains('Araştırma önce yerelden')) 'AGENTS.md araştırmanın yerelden başladığını söylemiyor'

# ── 2) Durum ve devir: nerede kaldık ───────────────────────────────────────
Write-Host ''
Write-Host '── 2) Durum ve devir ──' -ForegroundColor Cyan

$contextText = Read-Text (Join-Path $projAbs 'CONTEXT.md')
$handoffText = Read-Text (Join-Path $projAbs 'docs/handoff.md')
$now = Get-Block $contextText 'NOW'
$next = Get-Block $contextText 'NEXT'
$handoffNext = Get-Block $handoffText 'NEXT'

Check 'CONTEXT.md NOW dolu' (-not [string]::IsNullOrWhiteSpace($now)) 'R19: aşama yazılmamış'
Check 'CONTEXT.md NEXT dolu' (-not [string]::IsNullOrWhiteSpace($next)) 'R19: sıradaki adım yazılmamış'
Check 'handoff NEXT dolu' (-not [string]::IsNullOrWhiteSpace($handoffNext)) 'devir notunda sıradaki komut yok'
Check 'CONTEXT NEXT = handoff NEXT' ((Normalize-Text $next) -eq (Normalize-Text $handoffNext)) ('drift: [' + (Normalize-Text $next) + '] ≠ [' + (Normalize-Text $handoffNext) + ']')

# ── 3) Kimlik ve sürüm ─────────────────────────────────────────────────────
Write-Host ''
Write-Host '── 3) Kimlik ve sürüm ──' -ForegroundColor Cyan

$card = $null
$cardPath = Join-Path $projAbs 'agent.config.json'
if (Test-Path -LiteralPath $cardPath) { $card = (Read-Text $cardPath) | ConvertFrom-Json }
$version = (Read-Text (Join-Path $projAbs '.agents/VERSION')).Trim()
Check 'agent.config.json var' ($null -ne $card)
Check 'künye kind=project' ($card -and [string]$card.kind -eq 'project') ('kind: ' + [string]$card.kind)
Check 'künye sürümü = .agents/VERSION' ($card -and [string]$card.kitVersion -eq $version) ([string]$card.kitVersion + ' ≠ ' + $version)

# ── 4) Yetenekler: hizalanma araçları yerinde ──────────────────────────────
Write-Host ''
Write-Host '── 4) Yetenekler ──' -ForegroundColor Cyan

foreach ($skill in @('session-bootstrap', 'session-openup', 'session-close', 'kit-yonetimi')) {
    Check ('skill: ' + $skill) (Test-Path -LiteralPath (Join-Path $projAbs ('skills/' + $skill + '/SKILL.md')))
}

# ── 5) Kapılar: ajan ölçebilir ─────────────────────────────────────────────
Write-Host ''
Write-Host '── 5) Kapılar ──' -ForegroundColor Cyan

Check 'INDEX.md var' (Test-Path -LiteralPath (Join-Path $projAbs 'INDEX.md'))
$idx = & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $projAbs 'scripts/index.ps1') -Check 6>&1 | Out-String
Check 'index -Check = 0' ($LASTEXITCODE -eq 0) (($idx -split "`r?`n" | Select-Object -First 1))
$ver = & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $projAbs 'scripts/verify.ps1') -Strict 6>&1 | Out-String
Check 'verify -Strict = 0' ($LASTEXITCODE -eq 0) (($ver -split "`r?`n" | Select-String 'FAIL:').Line -join ' ')

# ── 6) Evrensellik: taşınabilir, platform tarafsız ─────────────────────────
Write-Host ''
Write-Host '── 6) Evrensellik ──' -ForegroundColor Cyan

$docs = @('AGENTS.md', 'CONTEXT.md', 'CHANGELOG.md', 'docs/handoff.md')
$leak = @()
foreach ($d in $docs) {
    $text = Read-Text (Join-Path $projAbs $d)
    if ($text -match ('[A-Za-z]:' + [regex]::Escape('\'))) { $leak += $d }
}
Check 'yazar makinesi yolu sızmıyor' ($leak.Count -eq 0) ($leak -join ', ')

$shims = @('CLAUDE.md', 'GEMINI.md', '.cursor/rules', '.windsurf/rules', '.trae/rules', '.qoder/rules')
$found = @()
foreach ($s in $shims) { if (Test-Path -LiteralPath (Join-Path $projAbs $s)) { $found += $s } }
Check 'platform kopyası üretilmemiş (ADR 0001)' ($found.Count -eq 0) ($found -join ', ')

$mcpMsgs = @(
    @{ jsonrpc = '2.0'; id = 1; method = 'initialize'; params = @{ protocolVersion = '2024-11-05'; capabilities = @{}; clientInfo = @{ name = 'alignment-test'; version = '1' } } },
    @{ jsonrpc = '2.0'; id = 2; method = 'tools/call'; params = @{ name = 'kit_status'; arguments = @{} } }
)
$mcp = Invoke-Mcp -messages $mcpMsgs -server (Join-Path $projAbs 'mcp/kit-server.mjs')
$status = Get-Text ($mcp | Where-Object { $_.id -eq 2 } | Select-Object -First 1)
Check 'MCP kit_status yanıt veriyor' ((-not [string]::IsNullOrWhiteSpace($status)) -and ($status -notmatch 'ERROR')) ($status -split "`n" | Select-Object -First 1)

# ── 7) Temizlik ────────────────────────────────────────────────────────────
Write-Host ''
Write-Host '── 7) Temizlik ──' -ForegroundColor Cyan
if (-not $AuditOnly -and -not $Keep) {
    if (Test-Path -LiteralPath $projAbs) { Remove-Item -LiteralPath $projAbs -Recurse -Force }
    Remove-Item -LiteralPath $answers -Force -ErrorAction SilentlyContinue
    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'scripts/index.ps1') | Out-Null
    $after = & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'scripts/index.ps1') -Check 6>&1 | Out-String
    Check 'temizlik sonrası kök INDEX güncel' ($LASTEXITCODE -eq 0)
    $rv = & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'scripts/verify.ps1') -Strict 6>&1 | Out-String
    Check 'temizlik sonrası kök verify = 0' ($LASTEXITCODE -eq 0) (($rv -split "`r?`n" | Select-String 'FAIL:').Line -join ' ')
}
else {
    if ($Keep) {
        Write-Host ('  korundu: ' + $projRel + ' (inceleme modu)') -ForegroundColor DarkGray
        Write-Host '  NOT: kök INDEX bilinçli bayat; -Keep inceleme içindir, commit etme.' -ForegroundColor DarkGray
    }
    else {
        Write-Host ('  denetim modu: hiçbir dosya yazılmadı (' + $projRel + ')') -ForegroundColor DarkGray
    }
    if (-not $AuditOnly) { Remove-Item -LiteralPath $answers -Force -ErrorAction SilentlyContinue }
}

Write-Host ''
if ($fails.Count -gt 0) {
    Write-Host ('HİZALAMA: ' + $fails.Count + ' FAIL — taze ajan bu projede kendini hizalayamaz.') -ForegroundColor Red
    exit 1
}
Write-Host 'HİZALAMA: TAMAM — taze ajan ne, nerede, sıradaki komut ve kapıları dosyalardan okuyabiliyor.' -ForegroundColor Green
exit 0
