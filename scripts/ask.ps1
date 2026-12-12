# ask.ps1 — Şemadan soru sorar, cevapları .answers/<id>.json dosyasına yazar.
# Kullanım:
#   .\scripts\ask.ps1 -Schema prd
#   .\scripts\ask.ps1 -Schema prd -NonInteractive        # varsayılanlarla (duman testi)
#   .\scripts\ask.ps1 -Schema adr -Answers .answers/adr-0002.json -Force
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$Schema,

    [string]$Answers,

    [switch]$NonInteractive,

    [switch]$Force
)

$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot

function Resolve-SchemaPath([string]$Name) {
    if (Test-Path -LiteralPath $Name -PathType Leaf) { return (Resolve-Path -LiteralPath $Name).Path }
    $dir = Join-Path $root '.agents/schemas'
    $candidate = Join-Path $dir ($Name + '.json')
    if (Test-Path -LiteralPath $candidate) { return $candidate }
    $available = @()
    if (Test-Path -LiteralPath $dir) {
        $available = Get-ChildItem -LiteralPath $dir -Filter '*.json' | ForEach-Object { $_.BaseName }
    }
    throw "Şema bulunamadı: '$Name'. Mevcut şemalar: $($available -join ', ')"
}

$schemaPath = Resolve-SchemaPath $Schema
$sch = [System.IO.File]::ReadAllText($schemaPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json

if (-not $Answers) {
    $Answers = Join-Path $root ('.answers/' + $sch.id + '.json')
}
elseif (-not [System.IO.Path]::IsPathRooted($Answers)) {
    $Answers = Join-Path $root $Answers
}

# Önceki cevapları varsayılan olarak yükle (yeniden çalıştırmada işi kolaylaştırır)
$prev = @{}
if ((Test-Path -LiteralPath $Answers) -and (-not $Force)) {
    $prevObj = [System.IO.File]::ReadAllText($Answers, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
    foreach ($p in $prevObj.PSObject.Properties) { $prev[$p.Name] = [string]$p.Value }
    Write-Host ("Önceki cevaplar yüklendi: " + $Answers) -ForegroundColor DarkGray
}

Write-Host ''
Write-Host ("Şema      : " + $sch.title) -ForegroundColor Cyan
Write-Host ("Şablon    : " + $sch.template)
Write-Host ("Çıktı     : " + $(if ($sch.output) { $sch.output } else { '(fill.ps1 -Out ile verilecek)' }))
Write-Host ''

$result = [ordered]@{}
$i = 0
$total = @($sch.questions).Count
$marks = 0

foreach ($q in $sch.questions) {
    $i++
    $id = [string]$q.id
    $def = ''
    if ($prev.ContainsKey($id)) { $def = $prev[$id] }
    elseif ($null -ne $q.default) { $def = [string]$q.default }

    if ([string]$q.type -eq 'date' -and [string]::IsNullOrWhiteSpace($def)) {
        $def = (Get-Date).ToString('yyyy-MM-dd')
    }

    $val = ''
    if ($NonInteractive) {
        $val = $def
        Write-Host ("[{0}/{1}] {2} = {3}" -f $i, $total, $id, $val) -ForegroundColor DarkGray
    }
    else {
        Write-Host ''
        Write-Host ("[{0}/{1}] {2}" -f $i, $total, $q.prompt) -ForegroundColor Cyan
        if ($q.type -eq 'multiline') {
            Write-Host '  (ilk satırı yaz, sonra ek satırlar; boş satır = cevabı bitir)' -ForegroundColor DarkGray
        }
        if ($def) {
            $flat = ($def -replace "`r?`n", ' / ')
            Write-Host ('  varsayılan: ' + $flat) -ForegroundColor DarkGray
        }
        $val = Read-Host '  >'
        if ([string]::IsNullOrWhiteSpace($val)) { $val = $def }

        if ($q.type -eq 'multiline') {
            $lines = @()
            if (-not [string]::IsNullOrWhiteSpace($val)) { $lines += $val }
            while ($true) {
                $more = Read-Host '  +'
                if ([string]::IsNullOrWhiteSpace($more)) { break }
                $lines += $more
            }
            if ($lines.Count -gt 0) { $val = ($lines -join "`r`n") }
        }
    }

    if ($q.required -and [string]::IsNullOrWhiteSpace($val)) {
        if ($NonInteractive) {
            Write-Warning ("Zorunlu soru cevapsız: $id → '[?]' ile işaretlendi")
            $val = "[?] $id — cevap bekliyor"
            $marks++
        }
        else {
            $tries = 0
            while ([string]::IsNullOrWhiteSpace($val) -and $tries -lt 2) {
                Write-Host '  Bu soru zorunlu, boş geçilemez.' -ForegroundColor Yellow
                $val = Read-Host '  >'
                $tries++
            }
            if ([string]::IsNullOrWhiteSpace($val)) {
                Write-Warning ("Zorunlu soru cevapsız: $id → '[?]' ile işaretlendi")
                $val = "[?] $id — cevap bekliyor"
                $marks++
            }
        }
    }

    if ([string]$q.type -eq 'date' -and $val -notmatch '^\d{4}-\d{2}-\d{2}$') {
        Write-Warning ("Tarih formatı beklenen YYYY-AA-GG: '$val'")
    }

    $result[$id] = $val
}

$answerDir = Split-Path -Parent $Answers
if (-not (Test-Path -LiteralPath $answerDir)) {
    New-Item -ItemType Directory -Path $answerDir -Force | Out-Null
}

$json = [PSCustomObject]$result | ConvertTo-Json -Depth 5
[System.IO.File]::WriteAllText($Answers, $json, (New-Object System.Text.UTF8Encoding($false)))

Write-Host ''
Write-Host ('Cevaplar yazıldı: ' + $Answers) -ForegroundColor Green
if ($marks -gt 0) {
    Write-Host ("Dikkat: $marks zorunlu cevap '[?]' olarak işaretlendi. CONTEXT.md → Açık sorular bölümüne ekle.") -ForegroundColor Yellow
}
Write-Host ''
Write-Host 'Sonraki adım:' -ForegroundColor Cyan
Write-Host ("  .\scripts\fill.ps1 -Schema " + $sch.id)
