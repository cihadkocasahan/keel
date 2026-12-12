# index-parity.ps1 — index.ps1 -Legacy ile node kit.mjs index aynı INDEX.md'yi üretiyor mu (bayt bayt).
# Kullanım: .\tests\index-parity.ps1 -Roots <klasör>,<klasör>   (varsayılan: kit kökü)
# Her kökte iki çıktı geçici dosyaya yazılır; köke dokunulmaz.
param([string[]]$Roots)
$ErrorActionPreference = 'Stop'
$kit = Split-Path -Parent $PSScriptRoot
if (-not $Roots) { $Roots = @($kit) }
$bad = 0
foreach ($r in $Roots) {
    $r = (Resolve-Path -LiteralPath $r).Path
    $tmp = Join-Path ([IO.Path]::GetTempPath()) ('index-parity-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $tmp | Out-Null
    try {
        $psOut = Join-Path $tmp 'ps.md'
        $nodeOut = Join-Path $tmp 'node.md'
        & (Join-Path $kit 'scripts/index.ps1') -Legacy -Root $r -Out $psOut | Out-Null
        & node (Join-Path $kit 'scripts/kit.mjs') index --root $r --out $nodeOut | Out-Null
        $a = [IO.File]::ReadAllBytes($psOut)
        $b = [IO.File]::ReadAllBytes($nodeOut)
        $same = $a.Length -eq $b.Length
        if ($same) { for ($i = 0; $i -lt $a.Length; $i++) { if ($a[$i] -ne $b[$i]) { $same = $false; break } } }
        if ($same) { Write-Host "[EŞİT] $r  ($($a.Length) bayt)" -ForegroundColor Green }
        else {
            $bad++
            Write-Host "[FARK] $r  (ps $($a.Length) bayt, node $($b.Length) bayt)" -ForegroundColor Red
            $la = [IO.File]::ReadAllLines($psOut); $lb = [IO.File]::ReadAllLines($nodeOut)
            $n = [Math]::Max($la.Count, $lb.Count); $shown = 0
            for ($i = 0; $i -lt $n -and $shown -lt 6; $i++) {
                $x = if ($i -lt $la.Count) { $la[$i] } else { '<yok>' }
                $y = if ($i -lt $lb.Count) { $lb[$i] } else { '<yok>' }
                if ($x -cne $y) { Write-Host ("  satır {0}`n    ps  : {1}`n    node: {2}" -f ($i + 1), $x, $y); $shown++ }
            }
        }
    }
    finally { Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue }
}
if ($bad) { Write-Host "INDEX PARITY: $bad FARK" -ForegroundColor Red; exit 1 }
Write-Host 'INDEX PARITY: TAMAM' -ForegroundColor Green
exit 0
