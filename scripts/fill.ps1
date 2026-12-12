# fill.ps1 — Cevapları şablondaki anchor'lara basar, anchor'lı markdown üretir.
# Tek çıktı:  .\scripts\fill.ps1 -Schema prd
# Çoklu çıktı: .\scripts\fill.ps1 -Schema project      (şema "outputs" dizisi tanımlar)
# Yol ezme:   .\scripts\fill.ps1 -Schema spec -Out specs/002-x/spec.md
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$Schema,

    [string]$Answers,

    [string]$Out,

    # Yalnız seçilen çıktıları üret (şema "outputs" tanımlıyorsa).
    # init-project mevcut dokümanları ezmemek için eksikleri bu parametreyle üretir.
    [string[]]$Only = @()
)

$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot

function Resolve-SchemaPath([string]$Name) {
    if (Test-Path -LiteralPath $Name -PathType Leaf) { return (Resolve-Path -LiteralPath $Name).Path }
    $candidate = Join-Path $root ('.agents/schemas/' + $Name + '.json')
    if (Test-Path -LiteralPath $candidate) { return $candidate }
    $dir = Join-Path $root '.agents/schemas'
    $available = @()
    if (Test-Path -LiteralPath $dir) {
        $available = Get-ChildItem -LiteralPath $dir -Filter '*.json' | ForEach-Object { $_.BaseName }
    }
    throw "Şema bulunamadı: '$Name'. Mevcut şemalar: $($available -join ', ')"
}

<#
    Blok anchor'ı doldurur.
    Girdi : <!-- @id:KEY @required:true -->  ...  <!-- @end -->
    Kural : işaretler korunur, sadece aradaki gövde değişir.
#>
function Set-TemplateBlock {
    param(
        [string]$Text,
        [string]$Key,
        [string]$Value
    )

    $tagOpen = '<!-- @id:'
    $pos = 0
    while ($true) {
        $i = $Text.IndexOf($tagOpen, $pos, [StringComparison]::Ordinal)
        if ($i -lt 0) { return $Text }

        $keyStart = $i + $tagOpen.Length
        $j = $keyStart
        while ($j -lt $Text.Length) {
            $ch = $Text[$j]
            if ([char]::IsWhiteSpace($ch) -or $ch -eq '>' -or $ch -eq '-') { break }
            $j++
        }
        $found = $Text.Substring($keyStart, $j - $keyStart)

        if ($found -ne $Key) {
            $pos = $keyStart
            continue
        }

        $openEnd = $Text.IndexOf('-->', $j, [StringComparison]::Ordinal)
        if ($openEnd -lt 0) { return $Text }

        $endTag = '<!-- @end -->'
        $endIdx = $Text.IndexOf($endTag, $openEnd, [StringComparison]::Ordinal)
        if ($endIdx -lt 0) {
            Write-Warning ("'$Key' bloğu açılmış ama '<!-- @end -->' ile kapatılmamış.")
            return $Text
        }

        $head = $Text.Substring(0, $openEnd + 3)
        $tail = $Text.Substring($endIdx)
        return ($head + "`r`n" + $Value.TrimEnd() + "`r`n" + $tail)
    }
}

function Get-AnswerPairs {
    param($Obj)
    $list = @()
    if ($null -eq $Obj) { return $list }

    # ConvertFrom-Json sürüme göre IDictionary veya PSCustomObject döndürebilir
    if ($Obj -is [System.Collections.IDictionary]) {
        foreach ($k in $Obj.Keys) {
            $list += [PSCustomObject]@{ Key = [string]$k; Value = [string]$Obj[$k] }
        }
    }
    else {
        foreach ($p in $Obj.PSObject.Properties) {
            $list += [PSCustomObject]@{ Key = [string]$p.Name; Value = [string]$p.Value }
        }
    }
    return $list
}

function Get-LeadingArgs([string]$Text, [string]$Token) {
    $out = @()
    $idx = 0
    while ($true) {
        $idx = $Text.IndexOf($Token, $idx, [StringComparison]::Ordinal)
        if ($idx -lt 0) { return $out }
        $close = $Text.IndexOf('}}', $idx, [StringComparison]::Ordinal)
        if ($close -lt 0) { return $out }
        $out += $Text.Substring($idx, $close - $idx + 2)
        $idx = $close + 2
    }
}

# "docs/CONTEXT.md" ile "docs\context.md" aynı hedefi gösterir.
function Test-OutputSelected {
    param(
        [string]$Path,
        [string[]]$Filter
    )

    if (-not $Filter -or $Filter.Count -eq 0) { return $true }
    $norm = ($Path -replace '\\', '/').TrimStart('.', '/').ToLowerInvariant()
    foreach ($f in $Filter) {
        $cand = ([string]$f -replace '\\', '/').TrimStart('.', '/').ToLowerInvariant()
        if ($norm -eq $cand) { return $true }
    }
    return $false
}

$schemaPath = Resolve-SchemaPath $Schema
$sch = [System.IO.File]::ReadAllText($schemaPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json

if (-not $Answers) {
    $Answers = Join-Path $root ('.answers/' + $sch.id + '.json')
}
elseif (-not [System.IO.Path]::IsPathRooted($Answers)) {
    $Answers = Join-Path $root $Answers
}

if (-not (Test-Path -LiteralPath $Answers)) {
    throw "Cevap dosyası yok: $Answers`nÖnce çalıştır: .\scripts\ask.ps1 -Schema $($sch.id)"
}

# DİKKAT: değişken adları büyük/küçük harf duyarsızdır; '$Answers' (yol) ile
# '$answers' (JSON) aynı değişkendir. Bu yüzden $answersObj kullanılır.
$answersObj = [System.IO.File]::ReadAllText($Answers, [System.Text.Encoding]::UTF8) | ConvertFrom-Json

# Hedef listesi: -Out > şemanın "outputs" dizisi > tek "output" alanı
$targets = @()
if ($Out) {
    if ($sch.outputs) {
        Write-Warning 'Bu şema çoklu çıktı tanımlıyor; -Out verildiği için yalnızca tek dosya üretildi.'
    }
    if ([string]::IsNullOrWhiteSpace([string]$sch.template)) {
        throw '-Out verildi ama şema "template" tanımlamıyor.'
    }
    $targets += [PSCustomObject]@{ Template = [string]$sch.template; Output = $Out }
}
elseif ($sch.outputs) {
    foreach ($o in $sch.outputs) {
        if ($Only.Count -gt 0 -and -not (Test-OutputSelected ([string]$o.output) $Only)) { continue }
        $targets += [PSCustomObject]@{ Template = [string]$o.template; Output = [string]$o.output }
    }
}
else {
    if ([string]::IsNullOrWhiteSpace([string]$sch.output)) {
        throw 'Bu şema çıktı yolu tanımlamıyor. -Out ver, ör: -Out docs/adr/0002-karar.md'
    }
    $targets += [PSCustomObject]@{ Template = [string]$sch.template; Output = [string]$sch.output }
}

if ($targets.Count -eq 0) {
    throw ('Seçilen çıktı bulunamadı. -Only: ' + ($Only -join ', '))
}

$totalBlocks = 0
$totalInline = 0
$allRemaining = @()
$allStale = 0

foreach ($t in $targets) {
    $tplPath = $t.Template
    if (-not [System.IO.Path]::IsPathRooted($tplPath)) { $tplPath = Join-Path $root $tplPath }
    if (-not (Test-Path -LiteralPath $tplPath)) { throw "Şablon bulunamadı: $tplPath" }

    $text = [System.IO.File]::ReadAllText($tplPath, [System.Text.Encoding]::UTF8)
    $inlineCount = 0
    $blockCount = 0

    foreach ($pair in (Get-AnswerPairs $answersObj)) {
        $key = $pair.Key
        $val = $pair.Value

        if ($text.Contains('{{ANS:' + $key + '}}')) {
            $before = $text
            $text = $text.Replace('{{ANS:' + $key + '}}', $val)
            if ($text -ne $before) { $inlineCount++ }
        }

        if ($text.Contains('<!-- @id:' + $key)) {
            $before = $text
            $text = Set-TemplateBlock -Text $text -Key $key -Value $val
            if ($text -ne $before) { $blockCount++ }
        }
    }

    $outPath = $t.Output
    if (-not [System.IO.Path]::IsPathRooted($outPath)) { $outPath = Join-Path $root $outPath }

    $outDir = Split-Path -Parent $outPath
    if ($outDir -and -not (Test-Path -LiteralPath $outDir)) {
        New-Item -ItemType Directory -Path $outDir -Force | Out-Null
    }

    $existed = Test-Path -LiteralPath $outPath
    [System.IO.File]::WriteAllText($outPath, $text, (New-Object System.Text.UTF8Encoding($false)))

    $rel = $outPath.Substring($root.Length).TrimStart('\', '/')
    Write-Host ("[ok] {0,-28} {1} blok, {2} satır içi{3}" -f $rel, $blockCount, $inlineCount, $(if ($existed) { '  (güncellendi)' } else { '' })) -ForegroundColor Green

    $totalBlocks += $blockCount
    $totalInline += $inlineCount
    $allRemaining += Get-LeadingArgs $text '{{ANS:'
    $allStale += ([regex]::Matches($text, '\(doldurulacak')).Count
}

Write-Host ''
Write-Host ("Cevaplar : " + $Answers) -ForegroundColor DarkGray
Write-Host ("Toplam   : $totalBlocks blok, $totalInline satır içi alan, " + $targets.Count + ' dosya')

if ($allRemaining.Count -gt 0) {
    Write-Warning ("Çözülmemiş " + $allRemaining.Count + " placeholder: " + (($allRemaining | Select-Object -Unique) -join ', '))
}
if ($allStale -gt 0) {
    Write-Warning ("'$allStale' adet '(doldurulacak)' metni kaldı. Şemada karşılığı olmayan bölümü elle doldur veya şemaya soru ekle.")
}

Write-Host ''
Write-Host 'Sonraki adım:' -ForegroundColor Cyan
Write-Host '  .\scripts\verify.ps1'
