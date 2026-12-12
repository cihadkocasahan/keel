# new-template.ps1 — Briften şablon + şema üretir (designer katmanı).
# Kullanım:
#   .\scripts\new-template.ps1 -Brief designer\briefs\research.json
#   .\scripts\new-template.ps1 -Brief designer\briefs\research.json -Force
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$Brief,

    [switch]$Force
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_lib.ps1')

$root = Split-Path -Parent $PSScriptRoot

# Brif yolu: yol verilmediyse designer/briefs/<ad>.json
$briefPath = $Brief
if (-not (Test-Path -LiteralPath $briefPath)) {
    $candidate = Join-Path $root ('designer/briefs/' + $Brief)
    if (Test-Path -LiteralPath $candidate) { $briefPath = $candidate }
    elseif (Test-Path -LiteralPath ($candidate + '.json')) { $briefPath = $candidate + '.json' }
    else { throw "Brif bulunamadı: $Brief`nBeklenen: designer/briefs/<id>.json" }
}

$b = [System.IO.File]::ReadAllText($briefPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json

# --- Tasarım kapısı: brif geçerli mi? ---
$id = [string]$b.id
if ($id -cnotmatch '^[a-z][a-z0-9-]*$') { throw "Brif 'id' kebab-case olmalı (ör. research): '$id'" }
if ([string]::IsNullOrWhiteSpace([string]$b.title)) { throw 'Brif "title" boş olamaz.' }
if ([string]::IsNullOrWhiteSpace([string]$b.output)) { throw 'Brif "output" boş olamaz (ör. docs/research.md).' }

$sections = @($b.sections)
if ($sections.Count -lt 2) { throw 'En az 2 bölüm gerekir.' }
if ($sections.Count -gt 12) { throw '12 bölümden fazlası doldurulmaz; brifi böl.' }

function Get-SectionKey {
    param($Item, [string]$Kind)
    $key = [string]$Item.id
    if ($key -cnotmatch '^[A-Z][A-Z0-9_]*$') { throw "$Kind '$key' BÜYÜK_HARF_ALT_ÇİZGİ olmalı." }
    if ($script:seen.ContainsKey($key)) { throw "Anchor anahtarı iki kez kullanılmış: $key" }
    $script:seen[$key] = $true
    return $key
}
$script:seen = @{}

foreach ($m in @($b.meta)) { if ($m) { Get-SectionKey $m 'meta' | Out-Null } }
foreach ($s in $sections) {
    Get-SectionKey $s 'bölüm' | Out-Null
    if ([string]::IsNullOrWhiteSpace([string]$s.heading)) { throw "Bölüm '$($s.id)' için heading boş." }
}

$tplPath = Join-Path $root ('templates/' + $id + '.md')
$schemaPath = Join-Path $root ('.agents/schemas/' + $id + '.json')

if (((Test-Path -LiteralPath $tplPath) -or (Test-Path -LiteralPath $schemaPath)) -and (-not $Force)) {
    throw "Şablon veya şema zaten var: $id`nÜzerine yazmak için -Force kullan."
}

# --- Şablonu kur ---
$sb = New-Object System.Text.StringBuilder
[void]$sb.AppendLine('<!-- template: ' + $id + ' | schema: ' + $id + ' | üretim: scripts/new-template.ps1 -->')
if ($b.docTitle) { [void]$sb.AppendLine([string]$b.docTitle) } else { [void]$sb.AppendLine('# ' + [string]$b.title) }
[void]$sb.AppendLine('')

$metaList = @($b.meta | Where-Object { $_ })
if ($metaList.Count -gt 0) {
    foreach ($m in $metaList) {
        $label = if ($m.label) { [string]$m.label } else { [string]$m.prompt }
        [void]$sb.AppendLine('- **' + $label + ':** {{ANS:' + [string]$m.id + '}}')
    }
    [void]$sb.AppendLine('')
}

$n = 0
foreach ($s in $sections) {
    $n++
    $req = if ($s.required -eq $false) { 'false' } else { 'true' }
    [void]$sb.AppendLine('## ' + $n + '. ' + [string]$s.heading)
    [void]$sb.AppendLine('<!-- @id:' + [string]$s.id + ' @required:' + $req + ' -->')
    $hint = if ($s.hint) { [string]$s.hint } else { 'doldurulacak' }
    [void]$sb.AppendLine('(doldurulacak: ' + $hint + ')')
    [void]$sb.AppendLine('<!-- @end -->')
    [void]$sb.AppendLine('')
}

# --- Şemayı kur ---
$questions = @()
foreach ($m in $metaList) {
    $q = [ordered]@{
        id       = [string]$m.id
        prompt   = [string]$m.prompt
        type     = if ($m.type) { [string]$m.type } else { 'text' }
        required = if ($m.required -eq $false) { $false } else { $true }
        default  = if ($null -ne $m.default) { [string]$m.default } else { '' }
    }
    $questions += [PSCustomObject]$q
}
foreach ($s in $sections) {
    $q = [ordered]@{
        id       = [string]$s.id
        prompt   = [string]$s.prompt
        type     = if ($s.type) { [string]$s.type } else { 'multiline' }
        required = if ($s.required -eq $false) { $false } else { $true }
        default  = if ($null -ne $s.default) { [string]$s.default } else { '' }
    }
    $questions += [PSCustomObject]$q
}

$schema = [ordered]@{
    id        = $id
    title     = [string]$b.title
    template  = 'templates/' + $id + '.md'
    output    = [string]$b.output
    purpose   = if ($b.purpose) { [string]$b.purpose } else { '' }
    questions = $questions
}

$tplDir = Split-Path -Parent $tplPath
if (-not (Test-Path -LiteralPath $tplDir)) { New-Item -ItemType Directory -Path $tplDir -Force | Out-Null }
[System.IO.File]::WriteAllText($tplPath, $sb.ToString(), (New-Object System.Text.UTF8Encoding($false)))
[System.IO.File]::WriteAllText($schemaPath, ($schema | ConvertTo-Json -Depth 6), (New-Object System.Text.UTF8Encoding($false)))

Write-Host ''
Write-Host ('Şablon : ' + $tplPath) -ForegroundColor Green
Write-Host ('Şema   : ' + $schemaPath) -ForegroundColor Green
Write-Host ("Bölüm  : " + $sections.Count + ' blok, ' + $metaList.Count + ' satır içi alan')

# Kimlik kartı varsa şablon listesini güncelle (kalıcı init kaydı bayat kalmasın)
$manifestPath = Join-Path $root 'agent.config.json'
if (Test-Path -LiteralPath $manifestPath) {
    $m = [System.IO.File]::ReadAllText($manifestPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
    $tpls = @($m.templates)
    if ($tpls -notcontains $id) { $tpls += $id }
    Write-Manifest -Path $manifestPath -Kind ([string]$m.kind) -Name ([string]$m.name) -Slug ([string]$m.slug) `
        -KitVersion ([string]$m.kitVersion) -Templates $tpls -Answers ([string]$m.answers) `
        -Outputs @($m.outputs) -Action 'new-template'
    Write-Host 'Kimlik kartı güncellendi: agent.config.json' -ForegroundColor DarkGray
}

Write-Host ''
Write-Host 'Sonraki adım:' -ForegroundColor Cyan
Write-Host ('  .\scripts\ask.ps1 -Schema ' + $id)
Write-Host ('  .\scripts\fill.ps1 -Schema ' + $id)
Write-Host '  .\scripts\verify.ps1'
