# index.ps1 — Deponun makine üretimli dizini: ne nerede + tekrar raporu.
# Kullanım:
#   .\scripts\index.ps1            # INDEX.md üretir/günceller
#   .\scripts\index.ps1 -Check     # INDEX.md güncel mi (CI kapısı: 0 güncel, 1 bayat)
#   .\scripts\index.ps1 -Json      # özet JSON (stdout)
[CmdletBinding()]
param(
    [switch]$Check,
    [switch]$Json,
    [string]$Out = 'INDEX.md',
    [string]$Root,
    # Eski PowerShell uygulaması: yalnız eşdeğerlik ölçümü (tests/index-parity.ps1) için.
    [switch]$Legacy
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_lib.ps1')

if ([string]::IsNullOrWhiteSpace($Root)) { $Root = Split-Path -Parent $PSScriptRoot }
$root = (Resolve-Path -LiteralPath $Root).Path

# Tek bağımlılık Node (ADR 0015): node ve lib/index.mjs varsa iş oraya devredilir.
$kitMjs = Join-Path $PSScriptRoot 'kit.mjs'
if (-not $Legacy -and (Test-Path -LiteralPath (Join-Path $PSScriptRoot 'lib/index.mjs')) -and (Get-Command node -ErrorAction SilentlyContinue)) {
    $nodeArgs = @($kitMjs, 'index', '--root', $root, '--out', $Out)
    if ($Check) { $nodeArgs += '--check' }
    if ($Json) { $nodeArgs += '--json' }
    & node @nodeArgs
    exit $LASTEXITCODE
}
$version = Get-KitVersion $root
$utf8 = New-Object System.Text.UTF8Encoding($false)

function Get-FrontmatterValue {
    param([string]$Text, [string]$Key)
    if ($Text -match ('(?m)^' + [regex]::Escape($Key) + ':\s*(.+)$')) {
        return $Matches[1].Trim(' ', '"')
    }
    return ''
}

function Get-H1 {
    param([string]$Text)
    foreach ($line in ($Text -split "`r?`n")) {
        if ($line -match '^#\s+(.+)$') { return $Matches[1].Trim() }
    }
    return ''
}

function Get-BlockCount {
    param([string]$Text)
    return ([regex]::Matches($Text, '<!--\s*@id:')).Count
}

function Get-Rel {
    param([string]$Full)
    return $Full.Substring($root.Length).TrimStart('\', '/') -replace '\\', '/'
}

function Get-Purpose {
    param([string]$Path)
    # Script'in ilk yorum satırı: "# ad.ps1 — ne yapar"
    $first = Get-Content -LiteralPath $Path -TotalCount 3 -Encoding UTF8 |
        Where-Object { $_ -match '^#\s' } | Select-Object -First 1
    if ($first) { return ($first -replace '^#\s*', '').Trim() }
    return ''
}

# ── Toplama ──────────────────────────────────────────────────────────────────
$templates = @()
$schemaDir = Join-Path $root '.agents/schemas'
$schemas = @{}
if (Test-Path -LiteralPath $schemaDir) {
    foreach ($s in (Get-ChildItem -LiteralPath $schemaDir -Filter '*.json' -File | Sort-Object Name)) {
        $obj = [System.IO.File]::ReadAllText($s.FullName, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
        $schemas[$s.BaseName] = $obj
    }
}
$tplDir = Join-Path $root 'templates'
if (Test-Path -LiteralPath $tplDir) {
    foreach ($t in (Get-ChildItem -LiteralPath $tplDir -Filter '*.md' -File | Sort-Object Name)) {
        $text = [System.IO.File]::ReadAllText($t.FullName, [System.Text.Encoding]::UTF8)
        $schemaId = ''
        $output = ''
        if ($schemas.ContainsKey($t.BaseName)) {
            $schemaId = $t.BaseName
            $output = [string]$schemas[$t.BaseName].output
        }
        else {
            foreach ($k in $schemas.Keys) {
                $refs = @([string]$schemas[$k].template) + @($schemas[$k].outputs | ForEach-Object { if ($_) { [string]$_.template } })
                if ($refs -contains ('templates/' + $t.Name)) { $schemaId = $k; $output = '(çoklu)'; break }
            }
        }
        $templates += [PSCustomObject]@{
            Id      = $t.BaseName
            Title   = Get-H1 $text
            Schema  = $schemaId
            Output  = $output
            Blocks  = (Get-BlockCount $text)
            Lines   = ($text -split "`n").Count
        }
    }
}

$skills = @()
$skillDir = Join-Path $root 'skills'
if (Test-Path -LiteralPath $skillDir) {
    foreach ($d in (Get-ChildItem -LiteralPath $skillDir -Directory | Sort-Object Name)) {
        $f = Join-Path $d.FullName 'SKILL.md'
        if (-not (Test-Path -LiteralPath $f)) { continue }
        $text = [System.IO.File]::ReadAllText($f, [System.Text.Encoding]::UTF8)
        $skills += [PSCustomObject]@{
            Name  = $d.Name
            Desc  = (Get-FrontmatterValue $text 'description')
            Title = (Get-H1 $text)
            Blocks = (Get-BlockCount $text)
            Lines = ($text -split "`n").Count
        }
    }
}

# Tür: .agents/rules/skills.rules (tek kaynak)
$skillKinds = @{}
$skillRulesPaths = @((Join-Path $root '.agents/rules/skills.rules'), (Join-Path $root '.agents/rules/skills.local.rules'))
foreach ($skillRulesPath in $skillRulesPaths) {
    if (-not (Test-Path -LiteralPath $skillRulesPath)) { continue }
    foreach ($line in [System.IO.File]::ReadAllLines($skillRulesPath, [System.Text.Encoding]::UTF8)) {
        if ([string]::IsNullOrWhiteSpace($line) -or $line.TrimStart().StartsWith('#')) { continue }
        $parts = $line -split "`t"
        if ($parts.Count -ge 2) { $skillKinds[$parts[0].Trim()] = $parts[1].Trim() }
    }
}
foreach ($s in $skills) {
    $k = ''
    if ($skillKinds.ContainsKey($s.Name)) { $k = $skillKinds[$s.Name] }
    $s | Add-Member -NotePropertyName Kind -NotePropertyValue $k -Force
}

$teams = @()
$teamDir = Join-Path $root 'teams'
if (Test-Path -LiteralPath $teamDir) {
    foreach ($d in (Get-ChildItem -LiteralPath $teamDir -Directory | Sort-Object Name)) {
        $f = Join-Path $d.FullName 'TEAM.md'
        if (-not (Test-Path -LiteralPath $f)) { continue }
        $memberDir = Join-Path $d.FullName 'members'
        $members = @()
        $ownMembers = @()
        if (Test-Path -LiteralPath $memberDir) {
            $ownMembers = @(Get-ChildItem -LiteralPath $memberDir -Directory | Sort-Object Name | ForEach-Object { $_.Name })
            $members += $ownMembers
        }
        $text = [System.IO.File]::ReadAllText($f, [System.Text.Encoding]::UTF8)
        # Uye iki turlu: ekibe ozel klasor ya da mevcut skill referansi (MEMBERS tablosu).
        $mm = [regex]::Match($text, '(?s)<!--\s*@id:MEMBERS[^>]*-->(.*?)<!-- @end -->')
        if ($mm.Success) {
            foreach ($sm in [regex]::Matches($mm.Groups[1].Value, '`skills/([a-z0-9\-]+)/SKILL\.md`')) {
                $slug = $sm.Groups[1].Value
                if (($members -notcontains $slug) -and (Test-Path -LiteralPath (Join-Path $root ('skills/' + $slug + '/SKILL.md')))) { $members += $slug }
            }
        }
        $members = @($members | Select-Object -Unique)
        $teams += [PSCustomObject]@{
            Name    = $d.Name
            Title   = (Get-H1 $text)
            Members = ($members -join ', ')
            Own     = ($ownMembers -join ', ')
        }
    }
}

$scripts = @()
$scriptDir = Join-Path $root 'scripts'
if (Test-Path -LiteralPath $scriptDir) {
    foreach ($s in (Get-ChildItem -LiteralPath $scriptDir -Filter '*.ps1' -File | Sort-Object Name)) {
        $scripts += [PSCustomObject]@{
            Name    = $s.BaseName
            Purpose = (Get-Purpose $s.FullName)
        }
    }
}

$docs = @()
foreach ($dirName in @('docs', 'research')) {
    $dir = Join-Path $root $dirName
    if (-not (Test-Path -LiteralPath $dir)) { continue }
    foreach ($f in (Get-ChildItem -LiteralPath $dir -Filter '*.md' -Recurse -File | Sort-Object FullName)) {
        $text = [System.IO.File]::ReadAllText($f.FullName, [System.Text.Encoding]::UTF8)
        $docs += [PSCustomObject]@{
            Group = $dirName
            Path  = (Get-Rel $f.FullName)
            Title = (Get-H1 $text)
        }
    }
}

$copies = @()
foreach ($group in @('kits', 'projects')) {
    $g = Join-Path $root $group
    if (-not (Test-Path -LiteralPath $g)) { continue }
    foreach ($d in (Get-ChildItem -LiteralPath $g -Directory | Sort-Object Name)) {
        $cardPath = Join-Path $d.FullName 'agent.config.json'
        $kind = ''
        $ver = ''
        if (Test-Path -LiteralPath $cardPath) {
            $c = [System.IO.File]::ReadAllText($cardPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
            $kind = [string]$c.kind
            $ver = [string]$c.kitVersion
        }
        $copySkills = 0
        $sd = Join-Path $d.FullName 'skills'
        if (Test-Path -LiteralPath $sd) { $copySkills = @(Get-ChildItem -LiteralPath $sd -Directory).Count }
        $copies += [PSCustomObject]@{
            Path   = ($group + '/' + $d.Name)
            Kind   = $kind
            Version = $ver
            Skills = $copySkills
        }
    }
}

# ── Tekrar raporu (yalnız kit-malı alanlar; kopyalar hariç) ───────────────────
$dupNames = @()
$seen = @{}
foreach ($s in $skills) {
    if ($seen.ContainsKey($s.Name)) { $dupNames += $s.Name } else { $seen[$s.Name] = $true }
}
foreach ($t in $teams) {
    foreach ($m in ($t.Own -split ',\s*')) {
        if (-not $m) { continue }
        if ($seen.ContainsKey($m)) { $dupNames += ($m + ' (skills/ + ' + $t.Name + ')') }
    }
}

$dupDesc = @()
$descSeen = @{}
foreach ($s in $skills) {
    $key = $s.Desc
    if ([string]::IsNullOrWhiteSpace($key)) { continue }
    if ($descSeen.ContainsKey($key)) { $dupDesc += $s.Name } else { $descSeen[$key] = $s.Name }
}

$dupHash = @()
$hashSeen = @{}
if (Test-Path -LiteralPath $skillDir) {
    foreach ($f in (Get-ChildItem -LiteralPath $skillDir -Filter 'SKILL.md' -Recurse -File)) {
        $h = (Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash
        if ($hashSeen.ContainsKey($h)) { $dupHash += ((Get-Rel $f.FullName) + ' = ' + $hashSeen[$h]) }
        else { $hashSeen[$h] = (Get-Rel $f.FullName) }
    }
}

# ── Markdown ─────────────────────────────────────────────────────────────────
$sb = New-Object System.Text.StringBuilder
# Başlık kopyaya göre değişir: kart varsa adı, yoksa klasör adı (kopyalar kökün adını taşımaz).
$indexName = Split-Path -Leaf $root
$cardFile = Join-Path $root 'agent.config.json'
if (Test-Path -LiteralPath $cardFile) {
    try {
        $cardObj = [System.IO.File]::ReadAllText($cardFile, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
        if (-not [string]::IsNullOrWhiteSpace([string]$cardObj.name)) { $indexName = [string]$cardObj.name }
    }
    catch { }
}
[void]$sb.AppendLine('# INDEX — ' + $indexName)
[void]$sb.AppendLine('')
[void]$sb.AppendLine('> Otomatik üretildi: `scripts/index.ps1` · Sürüm `' + $version + '` · **elle düzenlenmez**.')
[void]$sb.AppendLine('> Güncellik kapısı: `.\scripts\index.ps1 -Check` (0 = güncel, 1 = bayat).')
[void]$sb.AppendLine('')

[void]$sb.AppendLine('## 1. Nerede ne var')
[void]$sb.AppendLine('')
[void]$sb.AppendLine('| Aranan | Yer |')
[void]$sb.AppendLine('|---|---|')
[void]$sb.AppendLine('| Ajan sözleşmesi | `AGENTS.md` |')
[void]$sb.AppendLine('| Canlı durum / açık iş | `CONTEXT.md` |')
[void]$sb.AppendLine('| Devir notu | `docs/handoff.md` |')
[void]$sb.AppendLine('| Kararlar | `docs/adr/` |')
[void]$sb.AppendLine('| Şablon + soru listesi | `templates/` + `.agents/schemas/` |')
[void]$sb.AppendLine('| Üretim komutları | `scripts/` |')
[void]$sb.AppendLine('| Yetenekler | `skills/` |')
[void]$sb.AppendLine('| Ekipler | `teams/` |')
[void]$sb.AppendLine('| Türetilmiş projeler | `projects/` |')
[void]$sb.AppendLine('| Türetilmiş kitler | `kits/` |')
[void]$sb.AppendLine('| Tarama raporları | `research/` |')
[void]$sb.AppendLine('| Denetim kuralları | `.agents/rules/audit.rules` |')
[void]$sb.AppendLine('')

[void]$sb.AppendLine('## 2. Şablonlar ve şemalar')
[void]$sb.AppendLine('')
[void]$sb.AppendLine('| Şablon | Başlık | Şema | Çıktı | Blok |')
[void]$sb.AppendLine('|---|---|---|---|---:|')
foreach ($t in $templates) {
    [void]$sb.AppendLine(('| `{0}` | {1} | `{2}` | `{3}` | {4} |' -f $t.Id, $t.Title, $t.Schema, $t.Output, $t.Blocks))
}
[void]$sb.AppendLine('')

[void]$sb.AppendLine('## 3. Skill''ler')
[void]$sb.AppendLine('')
[void]$sb.AppendLine('Tür `.agents/rules/skills.rules`ten gelir: **component** = kitin kendi bileşeni, **capability** = üretilmiş yetenek.')
[void]$sb.AppendLine('')

function Write-SkillTable($list) {
    [void]$sb.AppendLine('| Skill | Ne zaman / ne yapar (ilk 110) | Blok |')
    [void]$sb.AppendLine('|---|---|---:|')
    foreach ($s in $list) {
        $d = $s.Desc
        if ($d.Length -gt 110) { $d = $d.Substring(0, 110) + '…' }
        $d = $d -replace '\|', '\|'
        [void]$sb.AppendLine(('| `{0}` | {1} | {2} |' -f $s.Name, $d, $s.Blocks))
    }
    [void]$sb.AppendLine('')
}

[void]$sb.AppendLine('### 3.1 Kit bileşenleri (' + @($skills | Where-Object { $_.Kind -eq 'component' }).Count + ')')
[void]$sb.AppendLine('')
Write-SkillTable @($skills | Where-Object { $_.Kind -eq 'component' })

[void]$sb.AppendLine('### 3.2 Üretilen yetenekler (' + @($skills | Where-Object { $_.Kind -eq 'capability' }).Count + ')')
[void]$sb.AppendLine('')
Write-SkillTable @($skills | Where-Object { $_.Kind -eq 'capability' })

$undefined = @($skills | Where-Object { $_.Kind -ne 'component' -and $_.Kind -ne 'capability' })
if ($undefined.Count -gt 0) {
    [void]$sb.AppendLine('### 3.3 Tanımsız (' + $undefined.Count + ')')
    [void]$sb.AppendLine('')
    Write-SkillTable $undefined
}

[void]$sb.AppendLine('## 4. Ekipler')
[void]$sb.AppendLine('')
[void]$sb.AppendLine('| Ekip | Başlık | Üyeler |')
[void]$sb.AppendLine('|---|---|---|')
foreach ($t in $teams) {
    [void]$sb.AppendLine(('| `{0}` | {1} | {2} |' -f $t.Name, $t.Title, $t.Members))
}
[void]$sb.AppendLine('')

[void]$sb.AppendLine('## 5. Komutlar')
[void]$sb.AppendLine('')
[void]$sb.AppendLine('| Komut | İş |')
[void]$sb.AppendLine('|---|---|')
foreach ($s in $scripts) {
    [void]$sb.AppendLine(('| `{0}` | {1} |' -f $s.Name, $s.Purpose))
}
[void]$sb.AppendLine('')

[void]$sb.AppendLine('## 6. Dokümanlar')
[void]$sb.AppendLine('')
[void]$sb.AppendLine('| Yol | Başlık |')
[void]$sb.AppendLine('|---|---|')
foreach ($d in $docs) {
    [void]$sb.AppendLine(('| `{0}` | {1} |' -f $d.Path, $d.Title))
}
[void]$sb.AppendLine('')

[void]$sb.AppendLine('## 7. Kopyalar (kit-malı değil)')
[void]$sb.AppendLine('')
[void]$sb.AppendLine('| Kopya | Tür | Sürüm | Skill |')
[void]$sb.AppendLine('|---|---|---:|---:|')
foreach ($c in $copies) {
    [void]$sb.AppendLine(('| `{0}` | {1} | {2} | {3} |' -f $c.Path, $c.Kind, $c.Version, $c.Skills))
}
[void]$sb.AppendLine('')

[void]$sb.AppendLine('## 8. Tekrar raporu')
[void]$sb.AppendLine('')
$dupTotal = $dupNames.Count + $dupDesc.Count + $dupHash.Count
if ($dupTotal -eq 0) {
    [void]$sb.AppendLine('- Tekrar yok: skill adları, açıklamalar ve dosya içerikleri benzersiz.')
}
else {
    if ($dupNames.Count -gt 0) {
        [void]$sb.AppendLine('- **Aynı ad** (skills/ ile ekip üyesi çakışması): ' + (($dupNames | Select-Object -Unique) -join ', '))
    }
    if ($dupDesc.Count -gt 0) {
        [void]$sb.AppendLine('- **Aynı açıklama**: ' + (($dupDesc | Select-Object -Unique) -join ', '))
    }
    if ($dupHash.Count -gt 0) {
        [void]$sb.AppendLine('- **Aynı içerik**: ' + (($dupHash | Select-Object -Unique) -join ' · '))
    }
}
[void]$sb.AppendLine('')

[void]$sb.AppendLine('## 9. Bileşen denetimi')
[void]$sb.AppendLine('')
[void]$sb.AppendLine('| Bileşen | Yol | Durum |')
[void]$sb.AppendLine('|---|---|---|')
$components = @(
    @{ N = 'Sözleşme'; P = 'AGENTS.md' },
    @{ N = 'Durum'; P = 'CONTEXT.md' },
    @{ N = 'Devir notu'; P = 'docs/handoff.md' },
    @{ N = 'Değişiklik kaydı'; P = 'CHANGELOG.md' },
    @{ N = 'Denetim kuralları'; P = '.agents/rules/audit.rules' },
    @{ N = 'Terminoloji'; P = '.agents/rules/terminology.md' },
    @{ N = 'Şablonlar'; P = 'templates' },
    @{ N = 'Şemalar'; P = '.agents/schemas' },
    @{ N = 'Komutlar'; P = 'scripts' },
    @{ N = 'Skill''ler'; P = 'skills' },
    @{ N = 'Ekipler'; P = 'teams' },
    @{ N = 'Personalar'; P = '.agents/personas' },
    @{ N = 'İş akışı'; P = '.agents/workflows/lifecycle.md' },
    @{ N = 'Designer'; P = 'designer/DESIGNER.md' },
    @{ N = 'Dizin'; P = 'INDEX.md' },
    @{ N = 'CI'; P = '.github/workflows/verify.yml' },
    @{ N = 'MCP sunucusu'; P = 'mcp/kit-server.mjs' },
    @{ N = 'Kütük (yerel)'; P = 'docs/team' },
    @{ N = 'Hook (Claude Code)'; P = '.claude/settings.json' },
    @{ N = 'Steering (Kiro)'; P = '.kiro/steering' },
    @{ N = 'Rules (Cursor)'; P = '.cursor/rules' },
    @{ N = 'Instructions (Copilot)'; P = '.github/copilot-instructions.md' },
    @{ N = 'Context (Gemini)'; P = 'GEMINI.md' }
)
foreach ($c in $components) {
    $exists = Test-Path -LiteralPath (Join-Path $root $c.P)
    # Yalnız sözleşmenin zorunlu bileşeni "eksik" sayılır. Profil veya platforma bağlı olanlar
    # "yok — gerekmez" yazılır: ajan "eksik" görünce oluşturmaya kalkar (ADR 0001 kopya dosya yasağı).
    $required = @('AGENTS.md', 'CONTEXT.md', 'docs/handoff.md', 'CHANGELOG.md', '.agents/rules/audit.rules', '.agents/rules/terminology.md', 'scripts', '.agents/workflows/lifecycle.md', 'INDEX.md')
    $state = if ($required -contains $c.P) { 'eksik' } else { 'yok — gerekmez' }
    if ($exists) { $state = 'var' }
    # Kendi kendini denetleme: INDEX.md bu satır yazılırken henüz diske inmemiş olabilir;
    # "eksik" yazmak dosyayı her üretimde bayat gösterirdi (ilk init'te garanti).
    if ($c.P -eq 'INDEX.md') { $state = 'var' }
    [void]$sb.AppendLine(('| {0} | `{1}` | {2} |' -f $c.N, $c.P, $state))
}
[void]$sb.AppendLine('')

[void]$sb.AppendLine('## 10. Sayılar')
[void]$sb.AppendLine('')
[void]$sb.AppendLine(('- Şablon: {0} · Şema: {1} · Skill: {2} · Ekip: {3} · Script: {4} · Doküman: {5} · Kopya: {6}' -f $templates.Count, $schemas.Count, $skills.Count, $teams.Count, $scripts.Count, $docs.Count, $copies.Count))

$markdown = $sb.ToString()

if ($Json) {
    [PSCustomObject]@{
        version   = $version
        templates = $templates.Count
        schemas   = $schemas.Count
        skills    = $skills.Count
        teams     = $teams.Count
        scripts   = $scripts.Count
        docs      = $docs.Count
        copies    = $copies.Count
        duplicates = $dupTotal
    } | ConvertTo-Json -Compress
    exit 0
}

$outPath = $Out
if (-not [System.IO.Path]::IsPathRooted($outPath)) { $outPath = Join-Path $root $outPath }

$existing = ''
if (Test-Path -LiteralPath $outPath) {
    $existing = [System.IO.File]::ReadAllText($outPath, [System.Text.Encoding]::UTF8)
}

if ($Check) {
    if ($existing -eq $markdown) {
        Write-Host 'INDEX: güncel' -ForegroundColor Green
        exit 0
    }
    Write-Host 'INDEX: BAYAT — `.\scripts\index.ps1` çalıştır ve commit et.' -ForegroundColor Yellow
    exit 1
}

[System.IO.File]::WriteAllText($outPath, $markdown, $utf8)
$rel = $outPath.Substring($root.Length).TrimStart('\', '/')
Write-Host ('index: ' + $rel + '  (' + $templates.Count + ' şablon, ' + $skills.Count + ' skill, ' + $teams.Count + ' ekip, ' + $scripts.Count + ' komut, ' + $dupTotal + ' tekrar adayı)') -ForegroundColor Green
exit 0
