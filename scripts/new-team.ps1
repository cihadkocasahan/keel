# new-team.ps1 — Şablon + sorularla yeni ekip üretir (teams/<slug>/TEAM.md + members/).
# Kullanım:
#   .\scripts\new-team.ps1 -Name "Özellik Teslimi"
#   .\scripts\new-skill.ps1 -Name "Spec Yazımı" -Team ozellik-teslimi
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$Name,

    [switch]$NonInteractive,

    [switch]$Force,

    [string]$Answers,

    [string[]]$Members
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_lib.ps1')

$root = Split-Path -Parent $PSScriptRoot
$slug = ConvertTo-Slug $Name
if ([string]::IsNullOrWhiteSpace($slug)) { throw "Ekip adı boş olamaz: '$Name'" }

$teamDir = Join-Path $root ('teams/' + $slug)

if ((Test-Path -LiteralPath $teamDir) -and (-not $Force)) {
    throw "Ekip zaten var: $teamDir`nGüncellemek için -Force kullan."
}

New-Item -ItemType Directory -Path $teamDir -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $teamDir 'members') -Force | Out-Null

if (-not $Answers) { $Answers = Join-Path $root ('.answers/team-' + $slug + '.json') }
else { $Answers = Resolve-AbsPath $root $Answers }

# -Members tek string olarak da gelebilir ("a,b"); virgül/noktalı virgülden böl
$memberList = @()
foreach ($mb in @($Members)) {
    if ([string]::IsNullOrWhiteSpace([string]$mb)) { continue }
    foreach ($part in ([string]$mb -split '[,;]')) {
        $t = $part.Trim()
        if ($t) { $memberList += $t }
    }
}

if (-not (Test-Path -LiteralPath $Answers)) {
    $seed = [ordered]@{
        TEAM_NAME = $slug
        TITLE     = $Name
        VERSION   = '0.1.0'
        DATE      = (Get-Date).ToString('yyyy-MM-dd')
    }

    # -Members verildiyse üye tablosu hazır gelir (en küçük yapıdan ekibe)
    if ($memberList.Count -gt 0) {
        $rows = @()
        foreach ($mb in $memberList) {
            $mSlug = ConvertTo-Slug $mb
            $note = ''
            if (-not (Test-Path -LiteralPath (Join-Path $root ('skills/' + $mSlug + '/SKILL.md')))) {
                $note = ' **(skills/' + $mSlug + ' yok)**'
            }
            $rows += '| ' + $mSlug + ' | `skills/' + $mSlug + '/SKILL.md` | (bkz. SKILL.md → Çıktılar)' + $note + ' |'
        }
        $seed['MEMBERS'] = ($rows -join "`r`n")
    }

    $dir = Split-Path -Parent $Answers
    if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    [System.IO.File]::WriteAllText($Answers, ([PSCustomObject]$seed | ConvertTo-Json), (New-Object System.Text.UTF8Encoding($false)))
}

Write-Host ''
Write-Host ('Ekip: ' + $Name + '  →  ' + $teamDir) -ForegroundColor Cyan

& (Join-Path $PSScriptRoot 'ask.ps1') -Schema team -Answers $Answers -NonInteractive:$NonInteractive
& (Join-Path $PSScriptRoot 'fill.ps1') -Schema team -Answers $Answers -Out (Join-Path $teamDir 'TEAM.md')

Write-Host ''
Write-Host 'Üye ekle:' -ForegroundColor Cyan
Write-Host ('  .\scripts\new-skill.ps1 -Name "<üye skill>" -Team ' + $slug)
