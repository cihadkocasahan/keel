# sync-kit.ps1 — Kiti projelere taşır: lite → kit.mjs upgrade/adopt (ADR 0016), full → klasör kopyası.
# "Tek yerde düzelt, her yere taşı": init-project turunu ve elle Copy-Item'ı gereksiz kılar.
# Kullanım:
#   .\scripts\sync-kit.ps1 -External D:\projects\x  # dış proje (lite: upgrade, kilitsizse adopt)
#   .\scripts\sync-kit.ps1                      # eski düzen: kit içindeki yerel kits/*, projects/* kopyaları
#   .\scripts\sync-kit.ps1 -DryRun              # yalnız plan; hiçbir dosya yazılmaz
#   .\scripts\sync-kit.ps1 -Only veri-api       # tek kopya (klasör adı veya proje/kit yolu)
#   .\scripts\sync-kit.ps1 -NoVerify            # verify'ı atla (hızlı taşıma)
[CmdletBinding()]
param(
    [string[]]$Only = @(),

    [string[]]$External = @(),

    [switch]$DryRun,

    [switch]$NoVerify,

    [switch]$SkipRootCheck
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_lib.ps1')

$root = (Resolve-Path -LiteralPath (Split-Path -Parent $PSScriptRoot)).Path
$rootVersion = Get-KitVersion $root

# Kitin malı olan klasörler: kopyada özel içerik barındırmaz, her sync'te tazelenir.
# (docs/ bilerek dışarıda: kopyanın kendi ADR'leri ve devir notları oradadır.)
$kitOwned = Get-KitOwnedDirs
# Kitin malı olan tek dosyalar. AGENTS.md / CONTEXT.md / agent.config.json taşınmaz:
# kopyaya özel bölümleri ve kendi künyesi vardır.
$kitFiles = @('.gitignore')

function Get-RelFileMap {
    param([string]$Base, [string]$Dir)

    $map = @{}
    $abs = Join-Path $Base $Dir
    if (-not (Test-Path -LiteralPath $abs)) { return $map }

    $prefixLen = $abs.Length
    foreach ($f in (Get-ChildItem -LiteralPath $abs -Recurse -File -Force -ErrorAction SilentlyContinue)) {
        $rel = $f.FullName.Substring($prefixLen).TrimStart('\', '/')
        $map[$rel] = $f.FullName
    }
    return $map
}

function Test-SameFile {
    param([string]$Source, [string]$Target)

    if (-not (Test-Path -LiteralPath $Target)) { return $false }
    $a = (Get-FileHash -LiteralPath $Source -Algorithm SHA256).Hash
    $b = (Get-FileHash -LiteralPath $Target -Algorithm SHA256).Hash
    return ($a -eq $b)
}

# ── 1) Kök kapısı: kırık kiti kopyalara taşıma ────────────────────────────────
if (-not $SkipRootCheck) {
    Write-Host ''
    Write-Host ('kök denetimi: ' + $root) -ForegroundColor DarkGray
    $rootOut = & (Join-Path $PSScriptRoot 'verify.ps1') -Root $root 6>&1 | Out-String
    if ($LASTEXITCODE -ne 0) {
        Write-Host $rootOut
        Write-Host 'sync iptal: kök verify FAIL verdi. Önce kökü düzelt, sonra taşı.' -ForegroundColor Red
        exit 1
    }
    Write-Host 'kök: TAMAM' -ForegroundColor Green
}

# ── 2) Hedefler: kimlik kartı taşıyan kopyalar ────────────────────────────────
$targets = New-Object System.Collections.ArrayList
foreach ($group in @('kits', 'projects')) {
    $g = Join-Path $root $group
    if (-not (Test-Path -LiteralPath $g)) { continue }

    foreach ($d in (Get-ChildItem -LiteralPath $g -Directory | Sort-Object Name)) {
        if (-not (Test-Path -LiteralPath (Join-Path $d.FullName 'AGENTS.md'))) { continue }
        $kind = 'proje'
        if ($group -eq 'kits') { $kind = 'kit' }
        $null = $targets.Add([PSCustomObject]@{
            Kind = $kind
            Dir  = $d
            Rel  = ($group + '/' + $d.Name)
        })
    }
}

foreach ($ext in $External) {
    if ([string]::IsNullOrWhiteSpace($ext)) { continue }
    $absExt = Resolve-AbsPath $root $ext
    if (-not (Test-Path -LiteralPath $absExt)) {
        Write-Host ('[UYARI] External hedef bulunamadı: ' + $absExt) -ForegroundColor Yellow
        continue
    }
    $dExt = Get-Item -LiteralPath $absExt
    $null = $targets.Add([PSCustomObject]@{
        Kind = 'external'
        Dir  = $dExt
        Rel  = $dExt.FullName
    })
}

if ($Only.Count -gt 0) {
    $filtered = New-Object System.Collections.ArrayList
    foreach ($t in $targets) {
        foreach ($o in $Only) {
            $hit = $false
            if ($t.Dir.Name -eq $o) { $hit = $true }
            elseif ($t.Rel -eq $o) { $hit = $true }
            elseif ($t.Rel -eq ('projects/' + $o)) { $hit = $true }
            elseif ($t.Rel -eq ('kits/' + $o)) { $hit = $true }
            elseif ($t.Dir.FullName -eq $o) { $hit = $true }
            if ($hit) { $null = $filtered.Add($t); break }
        }
    }
    $targets = $filtered
}

if ($targets.Count -eq 0) {
    Write-Host 'sync: taşınacak kopya bulunamadı (-External <proje> verin; yerel kits/*, projects/* de yok).' -ForegroundColor Yellow
    exit 0
}

# ── 3) Taşıma ────────────────────────────────────────────────────────────────
Write-Host ''
Write-Host ('sync: kit ' + $rootVersion + '  →  ' + $targets.Count + ' kopya') -ForegroundColor Cyan

$rows = @()
$failCount = 0

foreach ($t in $targets) {
    $before = Get-KitVersion $t.Dir.FullName

    # Künyesi olan proje (lite ya da full) kilitle yükselir; klasör kopyası yalnız kit kopyaları
    # (kind=kit) ve künyesiz eski klasörler için kalır.
    $isLite = $false
    $preCard = $null
    $preCardPath = Join-Path $t.Dir.FullName 'agent.config.json'
    if (Test-Path -LiteralPath $preCardPath) {
        try {
            $preCard = [System.IO.File]::ReadAllText($preCardPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
            if ($preCard -and ([string]$preCard.kind -ne 'kit')) { $isLite = $true }
        } catch {}
    }

    # Proje Node'a devredilir (ADR 0016 dilim 5; full profil de): kilidi olan proje `kit.mjs upgrade`,
    # kilidi olmayan eski proje `kit.mjs adopt` ile yükselir. Plan, `.kit-new`, `manual` satırları
    # ve göç adımları orada; bu betik yalnız hedefleri bulur, sonucu özetler ve verify çalıştırır.
    if ($isLite) {
        $kitCli = Join-Path $root 'scripts/kit.mjs'
        if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
            Write-Host ('[' + $t.Rel + '] proje yükseltmesi Node ister (ADR 0015); atlandı.') -ForegroundColor Red
            $failCount++
            continue
        }
        $hasLock = Test-Path -LiteralPath (Join-Path $t.Dir.FullName '.agents/kit.lock.json') -PathType Leaf
        $liteCmd = if ($hasLock) { 'upgrade' } else { 'adopt' }
        $liteArgs = @($kitCli, $liteCmd, $t.Dir.FullName, '--json')
        if ($DryRun) { $liteArgs += '--dry-run' }
        $liteOut = & node @liteArgs 2>&1 | ForEach-Object { "$_" }
        $liteCode = $LASTEXITCODE
        Write-Host ''
        if ($liteCode -ne 0) {
            Write-Host ('[' + $t.Rel + ']  ' + $liteCmd + ' · FAIL') -ForegroundColor Red
            $liteOut | ForEach-Object { Write-Host ('  ' + $_) -ForegroundColor DarkGray }
            $failCount++
            continue
        }
        $liteJson = ($liteOut -join "`n") | ConvertFrom-Json
        $litePlan = if ($hasLock) { $liteJson } else { $liteJson.upgrade }
        $liteProfile = [string]$litePlan.profile
        $liteChanges = @($litePlan.actions | Where-Object { $_.action -ne 'keep' })
        $liteMigr = 0
        foreach ($m in @($litePlan.migrations)) { if ($m) { $liteMigr += @($m.changes).Count } }
        $liteManual = @($litePlan.manual)
        if (-not $hasLock) { $liteManual = @($liteJson.adopt.manual) + $liteManual }
        $liteCount = $liteChanges.Count + $liteMigr
        if (-not $hasLock) { $liteCount++ }
        Write-Host ('[' + $t.Rel + ']  ' + $liteProfile + ' · ' + $liteCmd + ' · sürüm ' + $before + ' → ' + $rootVersion + ' · ' + $liteCount + ' değişiklik, ' + $liteManual.Count + ' manual') -ForegroundColor White
        if (-not $hasLock) { Write-Host '  kilit: geriye dönük kuruluyor (adopt)' -ForegroundColor Yellow }
        foreach ($a in $liteChanges) { Write-Host ('  ' + $a.action + ': ' + $a.path) -ForegroundColor Yellow }
        foreach ($m in $liteManual) { if ($m) { Write-Host ('  [manual] ' + $m.path + ' — ' + $m.reason) -ForegroundColor Magenta } }
        $liteVerify = '—'
        if (-not $DryRun -and -not $NoVerify) {
            $projCli = Join-Path $t.Dir.FullName '.agents/bin/kit.mjs'
            if (-not (Test-Path -LiteralPath $projCli)) { $projCli = Join-Path $t.Dir.FullName 'scripts/kit.mjs' }
            $null = & node $projCli verify 2>&1
            $liteVerify = if ($LASTEXITCODE -eq 0) { 'TAMAM' } else { 'FAIL' }
            if ($liteVerify -eq 'FAIL') { $failCount++ }
            Write-Host ('  verify: ' + $liteVerify) -ForegroundColor $(if ($liteVerify -eq 'TAMAM') { 'Green' } else { 'Red' })
        }
        $rows += [PSCustomObject]@{
            Target  = $t.Rel
            Kind    = $t.Kind
            Version = ($before + ' → ' + $rootVersion)
            New     = 0
            Updated = $liteCount
            Same    = 0
            Verify  = $liteVerify
        }
        continue
    }

    $alignmentBefore = if (-not $DryRun) { Get-KitAlignmentBaseline $root $t.Dir.FullName 'full' }

    $newCount = 0
    $updCount = 0
    $sameCount = 0
    $extraNotes = @()
    $newFiles = @()
    $updatedFiles = @()

    foreach ($dir in $kitOwned) {
        $srcMap = Get-RelFileMap -Base $root -Dir $dir
        $dstMap = Get-RelFileMap -Base $t.Dir.FullName -Dir $dir

        foreach ($k in $srcMap.Keys) {
            if (Test-LocalKitFile ($dir + '/' + $k)) { continue }
            $dstPath = Join-Path (Join-Path $t.Dir.FullName $dir) $k
            if (-not $dstMap.ContainsKey($k)) { $newCount++; $newFiles += ($dir + '/' + $k) }
            elseif (Test-SameFile -Source $srcMap[$k] -Target $dstPath) { $sameCount++ }
            else { $updCount++; $updatedFiles += ($dir + '/' + $k) }
        }

        # Kopyada olup kit kökünde olmayan dosyalar silinmez: proje türevi skill,
        # kopyaya özel şablon vb. olabilir. Yalnız raporlanır.
        $extra = @($dstMap.Keys | Where-Object { -not $srcMap.ContainsKey($_) })
        if ($extra.Count -gt 0) { $extraNotes += ($dir + ':' + $extra.Count) }
    }

    foreach ($f in $kitFiles) {
        $srcPath = Join-Path $root $f
        if (-not (Test-Path -LiteralPath $srcPath)) { continue }
        $dstPath = Join-Path $t.Dir.FullName $f
        if (-not (Test-Path -LiteralPath $dstPath)) { $newCount++; $newFiles += $f }
        elseif (Test-SameFile -Source $srcPath -Target $dstPath) { $sameCount++ }
        else { $updCount++; $updatedFiles += $f }
    }

    if (-not $DryRun) {
        foreach ($dir in $kitOwned) {
            $src = Join-Path $root $dir
            if (Test-Path -LiteralPath $src) {
                Copy-KitDirectory $root $t.Dir.FullName $dir
            }
        }
        foreach ($f in $kitFiles) {
            $src = Join-Path $root $f
            if (Test-Path -LiteralPath $src) { Copy-Item -LiteralPath $src -Destination $t.Dir.FullName -Force }
        }
    }

    $verifyResult = 'atlandı'

    if (-not $DryRun) {

        # Künye: kopya hangi kit sürümüyle tazelendiğini yazsın (R15).
        $cardPath = Join-Path $t.Dir.FullName 'agent.config.json'
        if (Test-Path -LiteralPath $cardPath) {
            $card = [System.IO.File]::ReadAllText($cardPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
            $cardKind = [string]$card.kind
            if ([string]::IsNullOrWhiteSpace($cardKind)) { $cardKind = 'project' }
            $cardName = [string]$card.name
            if ([string]::IsNullOrWhiteSpace($cardName)) { $cardName = $t.Dir.Name }
            $cardSlug = [string]$card.slug
            if ([string]::IsNullOrWhiteSpace($cardSlug)) { $cardSlug = $t.Dir.Name }

            $tpls = @()
            foreach ($x in @($card.templates)) { if ($x) { $tpls += [string]$x } }
            $outs = @()
            foreach ($x in @($card.outputs)) { if ($x) { $outs += [string]$x } }

            Write-Manifest -Path $cardPath -Kind $cardKind -Name $cardName -Slug $cardSlug `
                -KitVersion $rootVersion -Templates $tpls -Answers ([string]$card.answers) `
                -Outputs $outs -Action 'sync' `
                -SourceKit $(if ($t.Kind -eq 'external') { $root } else { '' })
        }
        Write-KitLock $root $t.Dir.FullName

        Initialize-ProjectCoordination $t.Dir.FullName $root

        # Dizin: her kopya kendi INDEX.md'sini taşır (R22).
        $indexPath = Join-Path $t.Dir.FullName 'scripts/index.ps1'
        if (Test-Path -LiteralPath $indexPath) {
            Push-Location $t.Dir.FullName
            try { & $indexPath | Out-Null } finally { Pop-Location }
        }

        if ($alignmentBefore) { Write-KitAlignmentNote $root $t.Dir.FullName $alignmentBefore }

        if (-not $NoVerify) {
            $verifyPath = Join-Path $t.Dir.FullName 'scripts/verify.ps1'
            if (Test-Path -LiteralPath $verifyPath) {
                Push-Location $t.Dir.FullName
                try {
                    $vOut = & $verifyPath 6>&1 | Out-String
                    $vCode = $LASTEXITCODE
                }
                finally { Pop-Location }

                if ($vCode -eq 0) { $verifyResult = 'TAMAM' }
                else {
                    $verifyResult = 'FAIL'
                    $failCount++
                    Write-Host ''
                    Write-Host ('[' + $t.Rel + '] verify FAIL:') -ForegroundColor Red
                    Write-Host $vOut -ForegroundColor DarkGray
                }
            }
            else { $verifyResult = 'script yok' }
        }
    }

    $versionText = $before
    if ($before -ne $rootVersion) { $versionText = $before + ' → ' + $rootVersion }

    Write-Host ''
    Write-Host ('[' + $t.Rel + ']  ' + $t.Kind + ' · sürüm ' + $versionText) -ForegroundColor White
    Write-Host ('  yeni: ' + $newCount + '  güncel: ' + $updCount + '  aynı: ' + $sameCount + '  verify: ' + $verifyResult) -ForegroundColor DarkGray
    if ($extraNotes.Count -gt 0) {
        Write-Host ('  korunan özel dosyalar → ' + ($extraNotes -join ', ')) -ForegroundColor DarkGray
    }

    if ($DryRun) {
        foreach ($file in $newFiles) { Write-Host ('  yeni: ' + $file) -ForegroundColor Green }
        foreach ($file in $updatedFiles) { Write-Host ('  güncellenecek: ' + $file) -ForegroundColor Yellow }
    }

    $rows += [PSCustomObject]@{
        Target  = $t.Rel
        Kind    = $t.Kind
        Version = $versionText
        New     = $newCount
        Updated = $updCount
        Same    = $sameCount
        Verify  = $verifyResult
    }
}

# ── 4) Özet ──────────────────────────────────────────────────────────────────
Write-Host ''
Write-Host '────────────────────────────────' -ForegroundColor DarkGray

if ($DryRun) {
    Write-Host 'DRY-RUN: hiçbir dosya yazılmadı.' -ForegroundColor Yellow

    # CI kapısı: fark varsa exit 2 (copier'in check-update'i gibi).
    # 0 = kopyalar güncel, 1 = kök verify kırmızı, 2 = fark var.
    $totalDiff = 0
    foreach ($r in $rows) { $totalDiff += ($r.New + $r.Updated) }
    if ($totalDiff -gt 0) {
        Write-Host ('Fark var: ' + $totalDiff + ' dosya taşınmayı bekliyor.') -ForegroundColor Yellow
        exit 2
    }
    Write-Host 'Fark yok: kopyalar güncel.' -ForegroundColor Green
    exit 0
}
else {
    $totalNew = 0
    $totalUpd = 0
    foreach ($r in $rows) { $totalNew += $r.New; $totalUpd += $r.Updated }
    Write-Host ('taşınan: ' + $totalNew + ' yeni, ' + $totalUpd + ' güncel dosya · ' + $rows.Count + ' kopya')
}

if ($failCount -gt 0) {
    Write-Host ('FAIL: ' + $failCount + ' kopya verify vermedi') -ForegroundColor Red
    exit 1
}

Write-Host 'Sonuç: TAMAM' -ForegroundColor Green
exit 0
