# new-skills.ps1 — Bir "paket brifi"nden birden çok skill üretir (ör. rust paketi).
# Kullanım:
#   .\scripts\new-skills.ps1 -Pack designer\briefs\rust-pack.json
#   .\scripts\new-skills.ps1 -Pack rust-pack -NonInteractive
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$Pack,

    [string]$Destination,

    [switch]$NonInteractive,

    [switch]$Force
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_lib.ps1')

$root = Split-Path -Parent $PSScriptRoot

$packPath = $Pack
if (-not (Test-Path -LiteralPath $packPath)) {
    foreach ($candidate in @(
            (Join-Path $root ('designer/briefs/' + $Pack)),
            (Join-Path $root ('designer/briefs/' + $Pack + '.json'))
        )) {
        if (Test-Path -LiteralPath $candidate) { $packPath = $candidate; break }
    }
}
if (-not (Test-Path -LiteralPath $packPath)) { throw "Paket brifi bulunamadı: $Pack`nBeklenen: designer/briefs/<pack>-pack.json" }

$p = [System.IO.File]::ReadAllText($packPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
$skills = @($p.skills)
if ($skills.Count -eq 0) { throw "Pakette 'skills' dizisi boş: $packPath" }

if (-not $Destination) { $Destination = Join-Path $root 'skills' }
else { $Destination = Resolve-AbsPath $root $Destination }

$defaults = [ordered]@{
    VERSION = '0.1.0'
    DATE    = (Get-Date).ToString('yyyy-MM-dd')
}
if ($p.common) {
    foreach ($k in @('VERSION', 'DATE')) {
        if ($p.common.$k) { $defaults[$k] = [string]$p.common.$k }
    }
}
if ($defaults['DATE'] -eq '') { $defaults['DATE'] = (Get-Date).ToString('yyyy-MM-dd') }

$fields = @('SKILL_NAME', 'TITLE', 'DESCRIPTION', 'VERSION', 'DATE', 'BASED_ON', 'WHEN', 'INPUTS', 'STEPS', 'OUTPUTS', 'CHECKLIST', 'ANTI', 'SOURCES', 'REFS')

Write-Host ''
Write-Host ('Paket: ' + $(if ($p.title) { $p.title } else { $packPath })) -ForegroundColor Cyan
Write-Host ('Adet : ' + $skills.Count)

$made = 0
$skipped = 0

foreach ($s in $skills) {
    $name = [string]$s.name
    if ([string]::IsNullOrWhiteSpace($name)) { throw '"skills[]" içinde "name" boş olan kayıt var.' }
    $slug = ConvertTo-Slug $name

    $dir = Join-Path $Destination $slug
    $skillFile = Join-Path $dir 'SKILL.md'
    if ((Test-Path -LiteralPath $skillFile) -and (-not $Force)) {
        Write-Host ('[atla] ' + $slug + ' — zaten var (-Force ile üzerine yaz)') -ForegroundColor Yellow
        $skipped++
        continue
    }
    if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }

    $ans = [ordered]@{}
    foreach ($f in $fields) {
        if ($f -eq 'SKILL_NAME') { $ans[$f] = $slug; continue }
        $val = $null
        if ($null -ne $s.$f) { $val = [string]$s.$f }
        elseif ($f -eq 'BASED_ON') { $val = '-' }
        elseif ($f -eq 'REFERENCE' -or $f -eq 'REFS') { $val = '- (yok)' }
        elseif ($f -eq 'SOURCES') { $val = '- (harici kaynak kullanılmadı)' }
        elseif ($f -eq 'ANTI') { $val = '- (tanımlanmadı)' }
        elseif ($defaults.Contains($f)) { $val = [string]$defaults[$f] }
        else { $val = '' }
        $ans[$f] = $val
    }

    $answersPath = Join-Path $root ('.answers/skill-' + $slug + '.json')
    $answersDir = Split-Path -Parent $answersPath
    if (-not (Test-Path -LiteralPath $answersDir)) { New-Item -ItemType Directory -Path $answersDir -Force | Out-Null }
    [System.IO.File]::WriteAllText($answersPath, ([PSCustomObject]$ans | ConvertTo-Json -Depth 4), (New-Object System.Text.UTF8Encoding($false)))

    & (Join-Path $PSScriptRoot 'ask.ps1') -Schema skill -Answers $answersPath -NonInteractive:$NonInteractive | Out-Null
    & (Join-Path $PSScriptRoot 'fill.ps1') -Schema skill -Answers $answersPath -Out $skillFile | Out-Null

    Write-Host ('[ok]   ' + $slug + '  →  ' + $skillFile) -ForegroundColor Green
    $made++
}

Write-Host ''
Write-Host ("Üretilen: $made    Atlanan: $skipped")
Write-Host 'Sonraki adım:' -ForegroundColor Cyan
Write-Host '  .\scripts\verify.ps1'
Write-Host '  .\scripts\new-team.ps1 -Name "<ekip>" -Members "<skill1,skill2>"'
