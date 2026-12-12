# new-kit.ps1 — Bu kittten yeni bir fabrika kopyası üretir (kits/<slug>/).
# "Makineyi üreten makine": kopya, kendi şablonlarını ve projelerini üretebilir.
# Kullanım:
#   .\scripts\new-kit.ps1 -Name "Mobil Uygulama Kiti"
#   .\scripts\new-kit.ps1 -Name "Veri Kiti" -NonInteractive
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$Name,

    [string]$Destination,

    [string]$Answers,

    [switch]$NonInteractive,

    [switch]$Force
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_lib.ps1')

$root = Split-Path -Parent $PSScriptRoot
$slug = ConvertTo-Slug $Name
if ([string]::IsNullOrWhiteSpace($slug)) { throw "Kit adı boş olamaz: '$Name'" }

if (-not $Destination) { $Destination = Join-Path $root 'kits' }
else { $Destination = Resolve-AbsPath $root $Destination }

$target = Join-Path $Destination $slug

if ((Test-Path -LiteralPath $target) -and (-not $Force)) {
    throw "Kit zaten var: $target`nÜzerine yazmak için -Force kullan."
}
if ((Test-Path -LiteralPath $target) -and $Force) {
    Remove-Item -LiteralPath $target -Recurse -Force
}

New-Item -ItemType Directory -Path $target -Force | Out-Null

# Kitin sahip olduğu her şey kopyalanır: kopya, kendi başına fabrika olur
foreach ($dir in @('scripts', 'payload', 'templates', '.agents', 'designer', 'skills', 'teams', 'docs')) {
    Copy-KitDirectory $root $target $dir
}
foreach ($file in @('.gitignore')) {
    $src = Join-Path $root $file
    if (Test-Path -LiteralPath $src) { Copy-Item -LiteralPath $src -Destination $target -Force }
}
foreach ($dir in @('projects', 'kits', 'docs/adr', 'docs/stories', 'specs')) {
    New-Item -ItemType Directory -Path (Join-Path $target $dir) -Force | Out-Null
}

$version = Get-KitVersion $root
$today = (Get-Date).ToString('yyyy-MM-dd')

if (-not $Answers) { $Answers = Join-Path $target '.answers/kit-agents.json' }
else { $Answers = Resolve-AbsPath $root $Answers }

if (-not (Test-Path -LiteralPath $Answers)) {
    $seed = [PSCustomObject][ordered]@{
        KIT_NAME = $Name
        DATE     = $today
        VERSION  = $version
    }
    $dir = Split-Path -Parent $Answers
    if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    [System.IO.File]::WriteAllText($Answers, ($seed | ConvertTo-Json), (New-Object System.Text.UTF8Encoding($false)))
}

Write-Host ''
Write-Host ('Kit: ' + $Name + '  →  ' + $target) -ForegroundColor Cyan

Push-Location $target
try {
    & (Join-Path $target 'scripts/ask.ps1') -Schema kit-agents -Answers $Answers -NonInteractive:$NonInteractive
    & (Join-Path $target 'scripts/fill.ps1') -Schema kit-agents -Answers $Answers
}
finally {
    Pop-Location
}

# Kitin kendi durum dosyası
$context = @"
# CONTEXT — $Name

> Canlı durum dosyası. Her oturum açılışında okunur, kapanışta güncellenir.
> Son güncelleme: $today · Sürüm: $version

## Şu an neredeyiz

- **Aşama:** fabrika kopyası kuruldu (kaynak: agent-env-setup).
- **Aktif iş:** bu kite özel şablon ve yetenekleri tanımlamak.
- **Hazır olan:** ``scripts/``, ``templates/``, ``.agents/``, ``designer/`` — hepsi bu kopyada çalışır.
- **Hazır olmayan:** domaine özel skill/ekip, ilk proje.

## Son kararlar (ADR)

| No | Karar | Tarih |
|---|---|---|
| — | Kaynak kitin kararları ``docs/adr/`` altında taşındı | $today |

## Açık sorular

- [?] Bu kite hangi doküman şablonları eklenecek?

## Sıradaki adım

1. ``.\scripts\new-template.ps1 -Brief designer\briefs\<yeni>.json``
2. ``.\scripts\new-team.ps1 -Name "..."``
3. ``.\scripts\init-project.ps1 -Name "..."``

---

## Projeler

| Proje | Yol | Durum |
|---|---|---|
| (henüz yok) | ``projects/<slug>`` | — |
"@
[System.IO.File]::WriteAllText((Join-Path $target 'CONTEXT.md'), $context, (New-Object System.Text.UTF8Encoding($false)))

# Kalıcı kimlik kartı
$tpls = @()
$tplDir = Join-Path $target 'templates'
if (Test-Path -LiteralPath $tplDir) {
    $tpls = @(Get-ChildItem -LiteralPath $tplDir -Filter '*.md' -File | ForEach-Object { $_.BaseName } | Sort-Object)
}
Write-Manifest -Path (Join-Path $target 'agent.config.json') -Kind 'kit' -Name $Name -Slug $slug `
    -KitVersion $version -Templates $tpls -Answers '.answers/kit-agents.json' -Action 'new-kit'

Write-Host ''
Write-Host ('Kimlik kartı yazıldı: ' + (Join-Path $target 'agent.config.json')) -ForegroundColor DarkGray
Write-Host ('Şablon sayısı: ' + $tpls.Count) -ForegroundColor DarkGray

$indexPath = Join-Path $target 'scripts/index.ps1'
if (Test-Path -LiteralPath $indexPath) {
    Push-Location $target
    try { & $indexPath | Out-Null } finally { Pop-Location }
}

Write-Host ''
Write-Host 'Sonraki adım:' -ForegroundColor Cyan
Write-Host ('  cd "' + $target + '"')
Write-Host '  .\scripts\verify.ps1'
Write-Host '  .\scripts\new-template.ps1 -Brief designer\briefs\<id>.json'
