# extend-skill.ps1 — Var olan bir skillden projeye özel türev üretir.
# En küçük yapı taşı: skill → (türetme) → proje skill'i → team member → team.
# Kullanım:
#   .\scripts\extend-skill.ps1 -From rust-db -Name "rust-db-backend" -Project projects\veri-api
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$From,

    [Parameter(Mandatory = $true, Position = 1)]
    [string]$Name,

    [string]$Project,

    [string]$Context,

    [string]$Delta,

    [switch]$NonInteractive,

    [switch]$Force
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_lib.ps1')

$root = Split-Path -Parent $PSScriptRoot
$slug = ConvertTo-Slug $Name
$fromSlug = ConvertTo-Slug $From

# Temel skill'i bul: skills/ → teams/*/members/ → <proje>/skills/
$basePath = $null
$candidates = @(Join-Path $root ('skills/' + $fromSlug + '/SKILL.md'))
$teamDirs = Get-ChildItem -LiteralPath (Join-Path $root 'teams') -Directory -ErrorAction SilentlyContinue
foreach ($t in $teamDirs) {
    $candidates += Join-Path $t.FullName ('members/' + $fromSlug + '/SKILL.md')
}
if ($Project) {
    $candidates += Join-Path (Resolve-AbsPath $root $Project) ('skills/' + $fromSlug + '/SKILL.md')
}
foreach ($c in $candidates) {
    if (Test-Path -LiteralPath $c) { $basePath = $c; break }
}
if (-not $basePath) {
    throw "Temel skill bulunamadı: '$From'`nBeklenen: skills/$fromSlug/SKILL.md veya teams/*/members/$fromSlug/SKILL.md"
}

$baseText = [System.IO.File]::ReadAllText($basePath, [System.Text.Encoding]::UTF8)
$fmMatch = [regex]::Match($baseText, '(?s)^---\r?\n(.*?)\r?\n---\r?\n')
$baseFm = ''
$body = $baseText
if ($fmMatch.Success) {
    $baseFm = $fmMatch.Groups[1].Value
    $body = $baseText.Substring($fmMatch.Length)
}
$body = [regex]::Replace($body, '^#\s+.*\r?\n', '')

$baseTitle = ''
$tm = [regex]::Match($baseText, '(?m)^#\s+(.+)$')
if ($tm.Success) { $baseTitle = $tm.Groups[1].Value.Trim() }

$baseDesc = ''
$dm = [regex]::Match($baseFm, '(?m)^description:\s*"?([^"\r\n]*)"?\s*$')
if ($dm.Success) { $baseDesc = $dm.Groups[1].Value.Trim() }

# Proje bağlamı
$projectLabel = '(kit)'
$projectRel = ''
if ($Project) {
    $projPath = Resolve-AbsPath $root $Project
    $projectLabel = Split-Path -Leaf $projPath
    $projectRel = Normalize-RelPath $root $projPath
}

if (-not $Context -and -not $NonInteractive) {
    Write-Host ''
    Write-Host ('Temel skill: ' + $baseTitle + '  (' + $basePath + ')') -ForegroundColor Cyan
    Write-Host 'Bu türev neden gerekiyor? (tek cümle)' -ForegroundColor Cyan
    $Context = Read-Host '  >'
}
if ([string]::IsNullOrWhiteSpace($Context)) { $Context = "$projectLabel projesinde kullanılacak." }

if (-not $Delta -and -not $NonInteractive) {
    Write-Host 'Temel skillden farkı ne? (her satır bir madde; boş satır = bitir)' -ForegroundColor Cyan
    $lines = @()
    while ($true) {
        $more = Read-Host '  +'
        if ([string]::IsNullOrWhiteSpace($more)) { break }
        $lines += $more
    }
    if ($lines.Count -gt 0) { $Delta = ($lines -join "`r`n") }
}
if ([string]::IsNullOrWhiteSpace($Delta)) { $Delta = "- Temel skill'in tüm adımları geçerli; proje kısıtları `docs/handoff.md` ve `AGENTS.md`'de." }

# Hedef klasör: proje verildiyse projenin skills/, yoksa kitin skills/
if ($Project) { $targetRoot = Join-Path (Resolve-AbsPath $root $Project) 'skills' }
else { $targetRoot = Join-Path $root 'skills' }

$skillDir = Join-Path $targetRoot $slug
$skillFile = Join-Path $skillDir 'SKILL.md'
if ((Test-Path -LiteralPath $skillFile) -and (-not $Force)) {
    throw "Türev skill zaten var: $skillFile`nÜzerine yazmak için -Force kullan."
}
if (-not (Test-Path -LiteralPath $skillDir)) { New-Item -ItemType Directory -Path $skillDir -Force | Out-Null }

$today = (Get-Date).ToString('yyyy-MM-dd')
$relBase = Normalize-RelPath $root $basePath

$sb = New-Object System.Text.StringBuilder
[void]$sb.AppendLine('---')
[void]$sb.AppendLine('name: ' + $slug)
[void]$sb.AppendLine('description: "' + (($baseDesc -replace '"', '''').TrimEnd('.', ',', ' ')) + ' — ' + $projectLabel + ' projesine özel"')
[void]$sb.AppendLine('version: 0.1.0')
[void]$sb.AppendLine('updated: ' + $today)
[void]$sb.AppendLine('based_on: ' + $fromSlug)
[void]$sb.AppendLine('---')
[void]$sb.AppendLine('')
[void]$sb.AppendLine('# ' + $Name)
[void]$sb.AppendLine('')
[void]$sb.AppendLine('> Türetilmiş skill. Temel: `' + $relBase + '` · Proje: `' + $projectRel + '` · Üretim: `scripts/extend-skill.ps1`')
[void]$sb.AppendLine('')
[void]$sb.AppendLine('## 0. Türetim')
[void]$sb.AppendLine('<!-- @id:DERIVATION @required:true -->')
[void]$sb.AppendLine('- **Temel skill:** `' + $relBase + '` (' + $baseTitle + ')')
[void]$sb.AppendLine('- **Proje:** `' + $projectRel + '`')
[void]$sb.AppendLine('- **Tarih:** ' + $today)
[void]$sb.AppendLine('- **Neden türetildi:** ' + $Context)
[void]$sb.AppendLine('<!-- @end -->')
[void]$sb.AppendLine('')
[void]$sb.Append($body.TrimEnd())
[void]$sb.AppendLine('')
[void]$sb.AppendLine('')
[void]$sb.AppendLine('## 9. Bu projede geçerli olanlar')
[void]$sb.AppendLine('<!-- @id:PROJECT_RULES @required:true -->')
[void]$sb.AppendLine($Delta)
[void]$sb.AppendLine('<!-- @end -->')

[System.IO.File]::WriteAllText($skillFile, $sb.ToString(), (New-Object System.Text.UTF8Encoding($false)))

# R24: türev skill'in türü kaydedilmezse `verify` kırmızı yanar.
# Kit skill'i → kökte `.agents/rules/skills.rules`; proje türevi → projede `skills.local.rules`.
if ($Project) { $rulesFile = Join-Path $projPath '.agents/rules/skills.local.rules' }
else { $rulesFile = Join-Path $root '.agents/rules/skills.rules' }
if (Test-Path -LiteralPath (Split-Path -Parent $rulesFile)) {
    $existing = ''
    if (Test-Path -LiteralPath $rulesFile) { $existing = [System.IO.File]::ReadAllText($rulesFile, [System.Text.Encoding]::UTF8) }
    if ($existing -notmatch ('(?m)^' + [regex]::Escape($slug) + "`t")) {
        $why = 'turev skill'
        if ($projectRel) { $why = $projectRel }
        if ($existing -and -not $existing.EndsWith("`n")) { $existing += "`r`n" }
        $existing += ($slug + "`tcapability`t" + $why + "`r`n")
        [System.IO.File]::WriteAllText($rulesFile, $existing, (New-Object System.Text.UTF8Encoding($false)))
        Write-Host ('Tür kaydı : ' + $rulesFile) -ForegroundColor DarkGray
    }
}

Write-Host ''
Write-Host ('Türev skill: ' + $skillFile) -ForegroundColor Green
Write-Host ('Temel       : ' + $relBase) -ForegroundColor DarkGray
Write-Host ''
Write-Host 'Sonraki adım:' -ForegroundColor Cyan
Write-Host ('  .\scripts\new-team.ps1 -Name "<ekip>" -Members "' + $slug + ',<diğerleri>"')
Write-Host '  .\scripts\verify.ps1'
