# new-project.ps1 — Kitten yeni bir proje türetir (kit dosyalarını kopyalar, isim/tarih basar).
# Kullanım:
#   .\scripts\new-project.ps1 -Name "siparis-servisi"
#   .\scripts\new-project.ps1 -Name "demo" -Force -InitGit
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$Name,

    [string]$Destination,

    [switch]$Force,

    [switch]$InitGit
)

$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot

function ConvertTo-Slug([string]$Text) {
    # Not: PowerShell hash literal anahtarları büyük/küçük harf duyarsızdır;
    # bu yüzden 'ş' ve 'Ş' tek anahtar sayılır. Eşleme char çifti dizisiyle yapılır.
    $pairs = @(
        @([char]0x0131, [char]'i'),  # ı
        @([char]0x0130, [char]'i'),  # İ
        @([char]'ş', [char]'s'),
        @([char]'Ş', [char]'s'),
        @([char]'ğ', [char]'g'),
        @([char]'Ğ', [char]'g'),
        @([char]'ü', [char]'u'),
        @([char]'Ü', [char]'u'),
        @([char]'ö', [char]'o'),
        @([char]'Ö', [char]'o'),
        @([char]'ç', [char]'c'),
        @([char]'Ç', [char]'c')
    )
    foreach ($p in $pairs) { $Text = $Text.Replace($p[0], $p[1]) }

    $out = ''
    foreach ($ch in $Text.ToCharArray()) {
        if ([string]$ch -cmatch '[A-Za-z0-9]') { $out += ([string]$ch).ToLowerInvariant() }
        else { $out += '-' }
    }
    $out = $out -replace '-{2,}', '-'
    return $out.Trim('-').ToLowerInvariant()
}

$slug = ConvertTo-Slug $Name
if ([string]::IsNullOrWhiteSpace($slug)) { throw "Proje adı boş olamaz: '$Name'" }

if (-not $Destination) { $Destination = Join-Path $root 'projects' }
if (-not [System.IO.Path]::IsPathRooted($Destination)) { $Destination = Join-Path $root $Destination }

$target = Join-Path $Destination $slug

if ((Test-Path -LiteralPath $target) -and (-not $Force)) {
    throw "Hedef klasör zaten var: $target`nÜzerine yazmak için -Force kullan."
}
if ((Test-Path -LiteralPath $target) -and $Force) {
    Remove-Item -LiteralPath $target -Recurse -Force
}

New-Item -ItemType Directory -Path $target -Force | Out-Null

# Kopyalanacak kit parçaları: proje dosyaları + kit-malı klasörler (tek kaynak: _lib)
$items = @('AGENTS.md', 'CONTEXT.md', 'README.md', '.gitignore', 'docs') + (Get-KitOwnedDirs)
foreach ($item in $items) {
    $src = Join-Path $root $item
    if (Test-Path -LiteralPath $src) {
        Copy-KitDirectory $root $target $item
    }
}

# Proje boş klasör iskeleti
foreach ($dir in @('docs', 'docs/adr', 'docs/stories', 'specs')) {
    $p = Join-Path $target $dir
    if (-not (Test-Path -LiteralPath $p)) { New-Item -ItemType Directory -Path $p -Force | Out-Null }
}

# CONTEXT.md kit kökünden kopyalanır ama projeye özel başlangıç metniyle değiştirilir.
# (Kit CONTEXT'i kendi adını taşır; token yerine burada starter yazılır.)
$today = (Get-Date).ToString('yyyy-MM-dd')
$starter = @"
# CONTEXT — $Name

> Canlı durum dosyası. İlk dolgu: .\scripts\init-project.ps1 -Name "$Name" -Profile full
> Son güncelleme: $today · Sürüm: 0.1.0

## Şu an neredeyiz

- **Aşama:** iskelet kuruldu; sözleşme ve durum dosyaları henüz projeye özel doldurulmadı.
- **Aktif iş:** init-project ile dört dosyayı üret.
- **Hazır olan:** scripts/, templates/, .agents/.
- **Hazır olmayan:** ürün dokümanları, kod.

## Son kararlar (ADR)

| No | Karar | Tarih |
|---|---|---|
| — | Henüz ADR yok | — |

## Açık sorular

- [?] Bu projenin ilk dilimi ne?

## Sıradaki adım

1. .\scripts\init-project.ps1 -Name "$Name" -Profile full
"@
[System.IO.File]::WriteAllText((Join-Path $target 'CONTEXT.md'), $starter, (New-Object System.Text.UTF8Encoding($false)))

# Proje kökünde ajanın önce okuyacağı işaret (tek kaynak: _lib.ps1 → Write-ProjectNote)
Write-ProjectNote -Path $target -Name $Name -Slug $slug
Initialize-ProjectCoordination $target $root

if ($InitGit) {
    try {
        Push-Location $target
        git init -b master -q 2>$null
        git add -A 2>$null
        git -c user.name='agent-kit' -c user.email='agent@local' commit -q -m "chore: scaffold from agent-env-setup" 2>$null
        git checkout -b develop -q 2>$null
        Pop-Location
        Write-Host 'Git deposu başlatıldı (master + develop).' -ForegroundColor DarkGray
    }
    catch {
        Write-Warning ("Git başlatılamadı: " + $_.Exception.Message)
        if ((Get-Location).Path -ne $root) { Pop-Location }
    }
}

Write-Host ''
Write-Host 'Proje oluşturuldu' -ForegroundColor Green
Write-Host ('  ad    : ' + $Name)
Write-Host ('  slug  : ' + $slug)
Write-Host ('  yol   : ' + $target)
Write-Host ''
Write-Host 'Sonraki adım:' -ForegroundColor Cyan
Write-Host ('  cd "' + $target + '"')
Write-Host '  .\scripts\ask.ps1 -Schema prd'
Write-Host '  .\scripts\fill.ps1 -Schema prd'
Write-Host '  .\scripts\verify.ps1'
