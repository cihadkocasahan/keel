# rebuild-project.ps1 — Bir projeyi kendi recipe/ tarifinden sıfırdan yeniden üretir.
# Amaç: "sil ve tekrar üret" tekrarlanabilir olsun; tarif projenin içinde (recipe/) yaşar.
# Kullanım:
#   .\scripts\rebuild-project.ps1 -Project projects/<proje> -DryRun
#   .\scripts\rebuild-project.ps1 -Project projects/<proje> -Force
#   .\scripts\rebuild-project.ps1 -Project projects/<proje> -Target projects/_uretim-testi -Force
# Çıkış: 0 yeniden üretildi ve kapılar yeşil · 1 FAIL · 2 kullanım hatası
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$Project,

    # Tarifin kaynağı başka, üretim yeri başka olsun: gerçek projeyi yıkmadan doğrulama.
    [string]$Target,

    [switch]$Force,

    [switch]$DryRun
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_lib.ps1')

$root = (Resolve-Path -LiteralPath (Split-Path -Parent $PSScriptRoot)).Path

# Klasörü hedefin İÇİNE değil, hedefin kendisine kopyalar (Copy-Item -Recurse
# mevcut klasörde iç içe kopya üretir: teams/teams).
function Copy-CarryItem {
    param([string]$From, [string]$To)

    if (Test-Path -LiteralPath $From -PathType Container) {
        if (-not (Test-Path -LiteralPath $To)) { New-Item -ItemType Directory -Path $To -Force | Out-Null }
        foreach ($child in (Get-ChildItem -LiteralPath $From -Force)) {
            Copy-CarryItem -From $child.FullName -To (Join-Path $To $child.Name)
        }
    }
    else {
        $parent = Split-Path -Parent $To
        if ($parent -and -not (Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
        Copy-Item -LiteralPath $From -Destination $To -Force
    }
}
$projectsRoot = Join-Path $root 'projects'

$srcAbs = Resolve-AbsPath $root $Project
if (-not (Test-Path -LiteralPath $srcAbs)) { throw "Proje yok: $srcAbs" }
$srcAbs = (Resolve-Path -LiteralPath $srcAbs).Path
if (-not $srcAbs.StartsWith($projectsRoot, [StringComparison]::OrdinalIgnoreCase)) {
    throw "Tarif yalnız projects/ altındaki bir projeden okunur: $srcAbs"
}

$buildAbs = $srcAbs
if ($Target) {
    $buildAbs = Resolve-AbsPath $root $Target
    if (-not $buildAbs.StartsWith($projectsRoot, [StringComparison]::OrdinalIgnoreCase)) {
        throw "Üretim yeri projects/ altında olmalı: $buildAbs"
    }
    $leaf = Split-Path -Leaf $buildAbs
    if ($leaf -notlike '_*') {
        Write-Host ('GÜVENLİK: -Target yalnız "_" ile başlayan geçici klasör olabilir (hedef: ' + $leaf + ').') -ForegroundColor Red
        Write-Host '  Gerçek projeyi yeniden üretmek için -Target vermeden -Force kullan.' -ForegroundColor Red
        exit 2
    }
    if ($buildAbs -eq $srcAbs) { throw 'Target ile Project aynı olamaz.' }
}

$manifestPath = Join-Path $srcAbs 'recipe/manifest.json'
if (-not (Test-Path -LiteralPath $manifestPath)) {
    throw "Tarif yok: $srcAbs\recipe\manifest.json — bu proje yeniden üretilemez. Önce tarifi yaz."
}
$manifest = [System.IO.File]::ReadAllText($manifestPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json

# "carry": cevaplarla üretilemeyen ama projenin parçası olan yollar (kod, test, araç).
# Bu yollar kaynak projeden birebir taşınır; yoksa rebuild kodu kaybeder.
$carry = @()
foreach ($c in @($manifest.carry)) { if ($c) { $carry += [string]$c } }
# Proje tarifleri paylaşılır. Çalıştırma kayıtları yerel .zwork altında kalır.
$workflowRecipes = '.devin/workflows'
$coveredRecipes = $false
foreach ($entry in $carry) {
    if (($entry.Trim() -replace '\\', '/').TrimEnd('/') -in @('.devin', $workflowRecipes)) { $coveredRecipes = $true }
}
if (-not $coveredRecipes -and (Test-Path -LiteralPath (Join-Path $srcAbs $workflowRecipes) -PathType Container)) {
    $carry += $workflowRecipes
}

$cardPath = Join-Path $srcAbs 'agent.config.json'
if (Test-Path -LiteralPath $cardPath) {
    $card = [System.IO.File]::ReadAllText($cardPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
    if ([string]$card.kind -ne 'project') { throw ("kind=" + [string]$card.kind + " — yalnız proje kopyası yeniden üretilir") }
}
if ([string]::IsNullOrWhiteSpace([string]$manifest.name)) { throw 'Tarifte "name" alanı yok.' }

Write-Host ''
Write-Host ('rebuild: ' + $buildAbs) -ForegroundColor Cyan
if ($buildAbs -ne $srcAbs) { Write-Host ('  tarif : ' + $srcAbs) -ForegroundColor DarkGray }
Write-Host ('  plan  : ' + @($manifest.documents).Count + ' doküman · ' + @($manifest.skills).Count + ' skill') -ForegroundColor DarkGray

if ($DryRun) {
    Write-Host ''
    Write-Host 'Plan (hiçbir şey silinmedi):' -ForegroundColor Yellow
    Write-Host ('  1. yedek: $env:TEMP\rebuild-baseline-*')
    Write-Host ('  2. sil  : ' + $buildAbs)
    Write-Host ('  3. init : init-project -Name "' + [string]$manifest.name + '" -Profile full (recipe/project.json)')
    foreach ($d in @($manifest.documents)) {
        Write-Host ('  4. fill : ' + [string]$d.schema + ' → ' + [string]$d.out)
    }
    foreach ($s in @($manifest.skills)) {
        Write-Host ('  5. skill: ' + [string]$s.from + ' → ' + [string]$s.name)
    }
    foreach ($c in $carry) {
        Write-Host ('  6. taşı : ' + $c)
    }
    Write-Host '  7. kapı : index + verify -Strict + alignment-test -AuditOnly'
    if ($carry.Count -eq 0 -and (Test-Path -LiteralPath (Join-Path $srcAbs 'src'))) {
        Write-Host '  UYARI: tarif kod taşımıyor (carry boş) — src/ yeniden üretilmez.' -ForegroundColor Yellow
    }
    exit 0
}

if (-not $Force) {
    Write-Host ''
    Write-Host 'YIKICI ISLEM: hedef klasörün içeriği silinip tariften yeniden üretilecek.' -ForegroundColor Red
    Write-Host '  Onaylamak için: -Force' -ForegroundColor Red
    exit 2
}

$stamp = (Get-Date).ToString('yyyyMMdd-HHmmss')
$slug = Split-Path -Leaf $buildAbs
$baseline = Join-Path $env:TEMP ('rebuild-baseline-' + $slug + '-' + $stamp)
$recipeTmp = Join-Path $env:TEMP ('rebuild-recipe-' + $slug + '-' + $stamp)

if (Test-Path -LiteralPath $buildAbs) { Copy-Item -LiteralPath $buildAbs -Destination $baseline -Recurse -Force }
$carrySource = if ($buildAbs -eq $srcAbs) { $baseline } else { $srcAbs }
Copy-Item -LiteralPath (Join-Path $srcAbs 'recipe') -Destination $recipeTmp -Recurse -Force
Write-Host ('  yedek : ' + $baseline) -ForegroundColor DarkGray

# Klasörün kendisini silmek Windows'ta kilitlenebilir (editör/MCP süreci tutar);
# içeriği silmek yeterli — init-project boş klasörü de doldurabilir.
if (Test-Path -LiteralPath $buildAbs) {
    Get-ChildItem -LiteralPath $buildAbs -Force -ErrorAction SilentlyContinue | ForEach-Object {
        Remove-Item -LiteralPath $_.FullName -Recurse -Force -ErrorAction Stop
    }
}
# Hedef klasör her zaman VAR olsun: yoksa init-project -> new-project dalı çalışır ve
# manifest adının slug'ı gerçek projeyle çakışabilir (ör. aynı adlı gerçek proje).
if (-not (Test-Path -LiteralPath $buildAbs)) { New-Item -ItemType Directory -Path $buildAbs -Force | Out-Null }
Write-Host '  içerik silindi (klasör kabuğu korunur)' -ForegroundColor DarkGray

# init, CONTEXT/AGENTS içindeki ADR ve proje skill bağlantılarını (R33) ve skill türünü (R24) denetler:
# hedefler init'ten önce yerinde olmalı.
foreach ($c in $carry) {
    $rel = $c.Trim()
    if ($rel -notmatch '^(docs[/\\]adr|skills[/\\]|\.agents[/\\]rules[/\\]skills\.local\.rules$)') { continue }
    $srcItem = Join-Path $carrySource $rel
    if (Test-Path -LiteralPath $srcItem) {
        Copy-CarryItem -From $srcItem -To (Join-Path $buildAbs $rel)
        Write-Host ('  init öncesi taşındı: ' + $rel) -ForegroundColor DarkGray
    }
}

& (Join-Path $root 'scripts/init-project.ps1') -Name ([string]$manifest.name) -Path $buildAbs -Profile full -Answers (Join-Path $recipeTmp 'project.json') -NonInteractive
$initCode = $LASTEXITCODE
if ($initCode -ne 0) { throw ('init-project FAIL (exit ' + $initCode + ')') }

Copy-Item -LiteralPath $recipeTmp -Destination (Join-Path $buildAbs 'recipe') -Recurse -Force

Push-Location $buildAbs
try {
    foreach ($d in @($manifest.documents)) {
        $schema = [string]$d.schema
        $out = [string]$d.out
        $parent = Split-Path -Parent (Join-Path $buildAbs $out)
        if ($parent -and -not (Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
        & (Join-Path $buildAbs 'scripts/fill.ps1') -Schema $schema -Answers (Join-Path $recipeTmp ([string]$d.answers)) -Out $out
        if ($LASTEXITCODE -ne 0) { throw ('fill ' + $schema + ' FAIL (exit ' + $LASTEXITCODE + ')') }
    }
}
finally {
    Pop-Location
}

foreach ($s in @($manifest.skills)) {
    & (Join-Path $root 'scripts/extend-skill.ps1') -From ([string]$s.from) -Name ([string]$s.name) -Project $buildAbs `
        -Context ([string]$s.context) -Delta ([string]$s.delta) -NonInteractive -Force
    if ($LASTEXITCODE -ne 0) { throw ('extend-skill ' + [string]$s.name + ' FAIL') }
}

# Tarifin taşıdığı kod/test/araç yolları: init onları üretemez, kaynaktan kopyalanır.
foreach ($c in $carry) {
    $rel = $c.Trim()
    if ([string]::IsNullOrWhiteSpace($rel)) { continue }
    if ([System.IO.Path]::IsPathRooted($rel) -or $rel -match '\.\.') {
        throw ('carry yolu proje köküne göreli olmalı: ' + $rel)
    }
    $srcItem = Join-Path $carrySource $rel
    if (-not (Test-Path -LiteralPath $srcItem)) {
        Write-Warning ('carry: kaynakta yok, atlandı → ' + $rel)
        continue
    }
    $dstItem = Join-Path $buildAbs $rel
    $dstParent = Split-Path -Parent $dstItem
    if ($dstParent -and -not (Test-Path -LiteralPath $dstParent)) {
        New-Item -ItemType Directory -Path $dstParent -Force | Out-Null
    }
    Copy-CarryItem -From $srcItem -To $dstItem
    Write-Host ('  taşındı: ' + $rel) -ForegroundColor DarkGray
}

# Bir test kopyasına yerel yürütme kayıtlarını taşımadan, aynı projenin geçmişini koru.
if ($buildAbs -eq $srcAbs) {
    $localRuns = '.zwork/workflow-runs'
    $savedRuns = Join-Path $baseline $localRuns
    if (Test-Path -LiteralPath $savedRuns -PathType Container) {
        Copy-CarryItem -From $savedRuns -To (Join-Path $buildAbs $localRuns)
    }
}

& (Join-Path $buildAbs 'scripts/index.ps1') | Out-Null
& (Join-Path $buildAbs 'scripts/verify.ps1') -Strict
$verifyCode = $LASTEXITCODE

$align = & (Join-Path $root 'scripts/alignment-test.ps1') -Project $buildAbs -AuditOnly 2>&1
$alignCode = $LASTEXITCODE
$alignFails = @($align | Where-Object { $_ -match '^\[FAIL\]' })
$alignVerdict = 'TAMAM'
if ($alignCode -ne 0 -or $alignFails.Count -gt 0) { $alignVerdict = ('FAIL (' + $alignFails.Count + ')') }

Write-Host ''
Write-Host ('  yedek : ' + $baseline) -ForegroundColor DarkGray
Write-Host ('  verify: exit ' + $verifyCode + ' · hizalama: ' + $alignVerdict) -ForegroundColor DarkGray

if ($verifyCode -ne 0 -or $alignCode -ne 0 -or $alignFails.Count -gt 0) {
    Write-Host 'REBUILD: FAIL' -ForegroundColor Red
    exit 1
}
Write-Host 'REBUILD: TAMAM — proje tariften yeniden üretildi, kapılar yeşil.' -ForegroundColor Green
exit 0
