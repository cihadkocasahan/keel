# new-skill.ps1 — Şablon + sorularla yeni skill üretir (skills/<slug>/SKILL.md).
# Kullanım:
#   .\scripts\new-skill.ps1 -Name "Spec Yazımı"
#   .\scripts\new-skill.ps1 -Name "Stok Rezervasyon Kuralı" -Team ozellik-teslimi
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$Name,

    [string]$Team,

    [switch]$NonInteractive,

    [switch]$Force,

    [string]$Answers
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_lib.ps1')

$root = Split-Path -Parent $PSScriptRoot
$slug = ConvertTo-Slug $Name
if ([string]::IsNullOrWhiteSpace($slug)) { throw "Skill adı boş olamaz: '$Name'" }

if ($Team) {
    $teamDir = Join-Path $root ('teams/' + $Team)
    if (-not (Test-Path -LiteralPath $teamDir)) {
        throw "Ekip yok: teams/$Team`nÖnce: .\scripts\new-team.ps1 -Name `"...`""
    }
    $skillDir = Join-Path $teamDir ('members/' + $slug)
}
else {
    $skillDir = Join-Path $root ('skills/' + $slug)
}

if ((Test-Path -LiteralPath $skillDir) -and (-not $Force)) {
    throw "Skill zaten var: $skillDir`nGüncellemek için -Force kullan."
}

New-Item -ItemType Directory -Path $skillDir -Force | Out-Null

if (-not $Answers) { $Answers = Join-Path $root ('.answers/skill-' + $slug + '.json') }
else { $Answers = Resolve-AbsPath $root $Answers }

# İlk çalıştırmada cevap dosyasını tohumla (ad/tarih/sürüm sorulmasın diye varsayılan olur)
if (-not (Test-Path -LiteralPath $Answers)) {
    $seed = [PSCustomObject][ordered]@{
        SKILL_NAME  = $slug
        TITLE       = $Name
        VERSION     = '0.1.0'
        DATE        = (Get-Date).ToString('yyyy-MM-dd')
    }
    $dir = Split-Path -Parent $Answers
    if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    [System.IO.File]::WriteAllText($Answers, ($seed | ConvertTo-Json), (New-Object System.Text.UTF8Encoding($false)))
}

Write-Host ''
Write-Host ('Skill: ' + $Name + '  →  ' + $skillDir) -ForegroundColor Cyan

& (Join-Path $PSScriptRoot 'ask.ps1') -Schema skill -Answers $Answers -NonInteractive:$NonInteractive
& (Join-Path $PSScriptRoot 'fill.ps1') -Schema skill -Answers $Answers -Out (Join-Path $skillDir 'SKILL.md')

# Ekip üyesi ise TEAM.md üye tablosuna satır ekle
if ($Team) {
    $teamFile = Join-Path $root ('teams/' + $Team + '/TEAM.md')
    $row = '| ' + $slug + ' | `members/' + $slug + '/SKILL.md` | (bkz. SKILL.md → Çıktılar) |'
    if (Add-LineToBlock -File $teamFile -Key 'MEMBERS' -Line $row -Marker $slug) {
        Write-Host ('Ekip tablosuna eklendi: ' + $teamFile) -ForegroundColor DarkGray
    }
}

Write-Host ''
Write-Host 'Sonraki adım:' -ForegroundColor Cyan
Write-Host ('  type "' + (Join-Path $skillDir 'SKILL.md') + '"')
