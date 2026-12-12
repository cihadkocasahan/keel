# init-parity.ps1 — init-project.ps1 -Legacy (PowerShell) ile node kit.mjs init aynı projeyi kuruyor mu.
# Kullanım: .\tests\init-parity.ps1 [-Scenarios empty,rust,py,git] [-Keep]
# Her senaryo iki geçici klasörde aynı yaprak adla (proj) kurulur; slug bu yüzden aynıdır.
# Karşılaştırma: dosya listesi ve baytlar aynı olmalı. JSON dosyaları anlamca karşılaştırılır
# (Windows PowerShell 5.1 ConvertTo-Json biçimi farklıdır) ve zaman damgaları (initializedAt,
# updatedAt, at) yok sayılır. .git klasörü yerine dal listesi, etkin dal, ilk commit'in dosya
# listesi ve core.hooksPath karşılaştırılır.
param(
    [ValidateSet('empty', 'rust', 'py', 'git')]
    [string[]]$Scenarios = @('empty', 'rust', 'py', 'git'),
    [switch]$Keep
)
$ErrorActionPreference = 'Stop'
$kit = Split-Path -Parent $PSScriptRoot
$initPs = Join-Path $kit 'scripts/init-project.ps1'
$kitMjs = Join-Path $kit 'scripts/kit.mjs'
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Write-Host 'INIT PARITY: node yok' -ForegroundColor Red; exit 1 }
$volatile = @('initializedAt', 'updatedAt', 'at')
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function New-Fixture([string]$Dir, [string]$Scenario) {
    switch ($Scenario) {
        'rust' {
            New-Item -ItemType Directory -Path (Join-Path $Dir 'src') -Force | Out-Null
            [IO.File]::WriteAllText((Join-Path $Dir 'Cargo.toml'), "[package]`nname = ""parite""`nversion = ""0.1.0""`nedition = ""2021""`n", $utf8NoBom)
            [IO.File]::WriteAllText((Join-Path $Dir 'src/main.rs'), "fn main() {}`n", $utf8NoBom)
        }
        'py' {
            New-Item -ItemType Directory -Path $Dir -Force | Out-Null
            [IO.File]::WriteAllText((Join-Path $Dir 'pyproject.toml'), "[project]`nname = ""parite""`nversion = ""0.1.0""`n", $utf8NoBom)
            [IO.File]::WriteAllText((Join-Path $Dir 'app.py'), "print('ok')`n", $utf8NoBom)
        }
        default { }
    }
}

function ConvertTo-Canonical($Value) {
    if ($null -eq $Value) { return $null }
    if ($Value -is [string] -or $Value -is [ValueType]) { return $Value }
    if ($Value -is [System.Collections.IList]) {
        $items = New-Object System.Collections.ArrayList
        foreach ($v in $Value) { [void]$items.Add((ConvertTo-Canonical $v)) }
        return , $items.ToArray()
    }
    $o = [ordered]@{}
    foreach ($n in @($Value.PSObject.Properties | ForEach-Object { $_.Name } | Sort-Object -CaseSensitive)) {
        if ($volatile -contains $n) { continue }
        $o[$n] = ConvertTo-Canonical $Value.$n
    }
    return $o
}

function Get-JsonText([string]$File) {
    $raw = [IO.File]::ReadAllText($File, [Text.Encoding]::UTF8)
    return (ConvertTo-Canonical ($raw | ConvertFrom-Json)) | ConvertTo-Json -Depth 30 -Compress
}

function Get-Tree([string]$Root) {
    $base = (Resolve-Path -LiteralPath $Root).Path.TrimEnd('\', '/')
    return @(Get-ChildItem -LiteralPath $base -Recurse -File -Force |
        ForEach-Object { $_.FullName.Substring($base.Length + 1).Replace('\', '/') } |
        Where-Object { -not ($_ -eq '.git' -or $_.StartsWith('.git/')) } |
        Sort-Object -CaseSensitive)
}

function Get-GitState([string]$Root) {
    if (-not (Test-Path -LiteralPath (Join-Path $Root '.git'))) { return '(git yok)' }
    $prev = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    try {
        $branches = (& git -C $Root for-each-ref --format='%(refname:short)' refs/heads 2>$null | Sort-Object) -join ','
        $current = (& git -C $Root rev-parse --abbrev-ref HEAD 2>$null) -join ''
        $files = (& git -C $Root ls-tree -r --name-only HEAD 2>$null | Sort-Object -CaseSensitive) -join ','
        $hooks = (& git -C $Root config --get core.hooksPath 2>$null) -join ''
    }
    finally { $ErrorActionPreference = $prev }
    return "dallar=$branches; etkin=$current; hooksPath=$hooks; commit dosyaları=$files"
}

function Test-SameBytes([string]$A, [string]$B) {
    $x = [IO.File]::ReadAllBytes($A); $y = [IO.File]::ReadAllBytes($B)
    if ($x.Length -ne $y.Length) { return $false }
    for ($i = 0; $i -lt $x.Length; $i++) { if ($x[$i] -ne $y[$i]) { return $false } }
    return $true
}

$bad = 0
foreach ($sc in $Scenarios) {
    $tmp = Join-Path ([IO.Path]::GetTempPath()) ('init-parity-' + $sc + '-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
    $psDir = Join-Path $tmp 'ps/proj'
    $nodeDir = Join-Path $tmp 'node/proj'
    try {
        New-Item -ItemType Directory -Path (Split-Path -Parent $psDir), (Split-Path -Parent $nodeDir) -Force | Out-Null
        New-Fixture $psDir $sc
        New-Fixture $nodeDir $sc
        $git = $sc -eq 'git'

        # -File ile -InitGit:$false geçilemez (Windows PowerShell 5.1 anahtarı dönüştüremez); yalnız gerekince eklenir.
        $psArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $initPs, '-Name', 'Parite Deneme', '-Path', $psDir, '-Profile', 'lite', '-NonInteractive', '-Legacy')
        if ($git) { $psArgs += '-InitGit' }
        $nodeArgs = @($kitMjs, 'init', 'Parite Deneme', '--path', $nodeDir)
        if ($git) { $nodeArgs += '--git' }
        # Stop altında 5.1, yerel komutun stderr satırını hataya çevirir; çıkış kodu yeterli.
        $prevEap = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
        try {
            $psLog = & powershell @psArgs 2>&1 | Out-String
            $psCode = $LASTEXITCODE
            $nodeLog = & node @nodeArgs 2>&1 | Out-String
            $nodeCode = $LASTEXITCODE
        }
        finally { $ErrorActionPreference = $prevEap }

        $diffs = New-Object System.Collections.ArrayList
        if ($psCode -ne 0 -or $nodeCode -ne 0) { [void]$diffs.Add("çıkış kodu: ps $psCode, node $nodeCode") }
        $ta = Get-Tree $psDir; $tb = Get-Tree $nodeDir
        foreach ($f in $ta) { if ($tb -notcontains $f) { [void]$diffs.Add("yalnız ps: $f") } }
        foreach ($f in $tb) { if ($ta -notcontains $f) { [void]$diffs.Add("yalnız node: $f") } }
        foreach ($f in ($ta | Where-Object { $tb -contains $_ })) {
            $a = Join-Path $psDir $f; $b = Join-Path $nodeDir $f
            if ($f.EndsWith('.json')) {
                if ((Get-JsonText $a) -cne (Get-JsonText $b)) { [void]$diffs.Add("json farklı: $f") }
            }
            elseif (-not (Test-SameBytes $a $b)) { [void]$diffs.Add("bayt farklı: $f") }
        }
        $ga = Get-GitState $psDir; $gb = Get-GitState $nodeDir
        if ($ga -cne $gb) { [void]$diffs.Add("git: ps [$ga] / node [$gb]") }

        if ($diffs.Count -eq 0) { Write-Host ("[EŞİT] {0}  ({1} dosya)" -f $sc, $ta.Count) -ForegroundColor Green }
        else {
            $bad++
            Write-Host ("[FARK] {0}" -f $sc) -ForegroundColor Red
            $diffs | Select-Object -First 12 | ForEach-Object { Write-Host ('  ' + $_) }
            if ($psCode -ne 0) { Write-Host ($psLog.Trim() -split "`r?`n" | Select-Object -Last 8 | Out-String) }
            if ($nodeCode -ne 0) { Write-Host ($nodeLog.Trim() -split "`r?`n" | Select-Object -Last 8 | Out-String) }
        }
    }
    finally {
        if ($Keep) { Write-Host "  korundu: $tmp" -ForegroundColor DarkGray }
        else { Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue }
    }
}
if ($bad) { Write-Host "INIT PARITY: $bad FARK" -ForegroundColor Red; exit 1 }
Write-Host 'INIT PARITY: TAMAM' -ForegroundColor Green
exit 0
