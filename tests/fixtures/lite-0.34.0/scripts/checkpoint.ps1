# checkpoint.ps1 — Kapıları koşar, sonra commit atar. "Bitti" ile "kaydedildi" arasındaki boşluğu kapatır.
# Kullanım:
#   .\scripts\checkpoint.ps1 -Files "src/inventory.rs" -Message "Add the window inventory skeleton" -DryRun
#   .\scripts\checkpoint.ps1 -Files "src/inventory.rs" -Message "Add the window inventory skeleton"
#   .\scripts\checkpoint.ps1 -Project projects/<proje> -Files "src/inventory.rs" -Message "..."
# Çıkış: 0 commit atıldı (veya değişiklik yok) · 1 kapı kırmızı / git hatası · 2 kullanım hatası
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$Message,

    [string]$Project,

    [switch]$DryRun,

    [string[]]$Files,
    [string]$FilesFrom,
    [switch]$All,
    [string]$SessionId,

    [switch]$SkipGates,

    # Handoff'u otomatik yazmayı kapat (elle devir notu yazacaksan)
    [switch]$NoHandoff,

    # Kökte çalışırken proje kodunu da sahnele (varsayılan: hayır — ajan işi kendi checkpoint'inde kalır)
    [switch]$IncludeProjectCode,

    # Milestone kapanışında otomatik arşiv handoff üret (docs/handoffs/<tarih>-<slug>.md)
    [string]$Milestone,

    # Kritik yüzey (release/communications/recovery/platform) değişikliklerinde review kanıtı veya açık onay
    [string]$Evidence = '',
    [switch]$AcknowledgeCritical
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_lib.ps1')

$root = (Resolve-Path -LiteralPath (Split-Path -Parent $PSScriptRoot)).Path
$target = $root
if ($Project) {
    # Göreli yol önce çağrılan dizine göre çözülür: proje içinden `-Project .` kit kökünü değil projeyi göstersin.
    $candidate = Resolve-AbsPath (Get-Location).Path $Project
    if (-not (Test-Path -LiteralPath $candidate)) { $candidate = Resolve-AbsPath $root $Project }
    if (-not (Test-Path -LiteralPath $candidate)) { throw "Hedef yok: $candidate" }
    $target = (Resolve-Path -LiteralPath $candidate).Path
}

if ([string]::IsNullOrWhiteSpace($Message)) {
    Write-Host 'KULLANIM: -Message zorunlu (tek satır İngilizce özet).' -ForegroundColor Red
    exit 2
}

Write-Host ''
Write-Host ('checkpoint: ' + $target) -ForegroundColor Cyan

# ── 1) Git var mı ─────────────────────────────────────────────────────────
$repo = (& git -C $target rev-parse --show-toplevel 2>$null)
if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($repo)) {
    Write-Host '  git deposu yok — önce `git init` (ya da depo içinde çalış).' -ForegroundColor Red
    exit 2
}
Write-Host ('  depo   : ' + $repo.Trim()) -ForegroundColor DarkGray

if ($FilesFrom) {
    if ($Files) { throw '-Files ile -FilesFrom birlikte kullanılamaz.' }
    $Files = @(Read-ProjectPathList $FilesFrom)
}

if (($All -and $Files) -or (-not $All -and -not $Files) -or ($All -and $SessionId)) {
    throw 'Kaydedilecek dosyaları -Files veya -FilesFrom ile belirtin. Tek başına çalışırken tüm değişiklikler için -All kullanın.'
}

# ── 1b) Handoff: CONTEXT NEXT'i handoff'a kopyala, son işi ve DONE satırını yaz ──
# Sözleşme "CONTEXT NEXT = handoff NEXT" diyor; el ile iki yerde yazmak drift üretiyordu.
function Update-Handoff([string]$base, [string]$message) {
    $ctx = Join-Path $base 'CONTEXT.md'
    $hf = Join-Path $base 'docs/handoff.md'
    if (-not (Test-Path -LiteralPath $ctx) -or -not (Test-Path -LiteralPath $hf)) { return '' }
    # Handoff tek satır taşır: commit gövdesi değil, ilk satır yazılır.
    $oneLine = (($message -split "`r?`n") | Where-Object { $_.Trim() } | Select-Object -First 1).Trim()

    $ctxText = [System.IO.File]::ReadAllText($ctx, [System.Text.Encoding]::UTF8)
    $hfText = [System.IO.File]::ReadAllText($hf, [System.Text.Encoding]::UTF8)
    $nextBody = ''

    $cm = [regex]::Match($ctxText, '<!--\s*@id:NEXT[^>]*-->')
    if ($cm.Success) {
        $cend = $ctxText.IndexOf('<!-- @end -->', $cm.Index + $cm.Length, [StringComparison]::Ordinal)
        if ($cend -gt 0) {
            $nextBody = $ctxText.Substring($cm.Index + $cm.Length, $cend - ($cm.Index + $cm.Length))
            $hm = [regex]::Match($hfText, '<!--\s*@id:NEXT[^>]*-->')
            if ($hm.Success) {
                $hend = $hfText.IndexOf('<!-- @end -->', $hm.Index + $hm.Length, [StringComparison]::Ordinal)
                if ($hend -gt 0) {
                    $hfText = $hfText.Substring(0, $hm.Index + $hm.Length) + $nextBody + $hfText.Substring($hend)
                }
            }
        }
    }

    $today = (Get-Date).ToString('yyyy-MM-dd')
    $hfText = [regex]::Replace($hfText, '(?m)^- \*\*Tarih:\*\*.*$', '- **Tarih:** ' + $today)
    $hfText = [regex]::Replace($hfText, '(?m)^- \*\*Son iş:\*\*.*$', '- **Son iş:** ' + $oneLine)

    $dm = [regex]::Match($hfText, '<!--\s*@id:DONE[^>]*-->')
    if ($dm.Success) {
        $dend = $hfText.IndexOf('<!-- @end -->', $dm.Index + $dm.Length, [StringComparison]::Ordinal)
        if ($dend -gt 0) {
            $entry = '- ' + $today + ' — ' + $oneLine
            $body = $hfText.Substring($dm.Index + $dm.Length, $dend - ($dm.Index + $dm.Length))
            if (-not $body.Contains($entry)) {
                $hfText = $hfText.Substring(0, $dend) + $entry + "`r`n" + $hfText.Substring($dend)
            }
        }
    }

    [System.IO.File]::WriteAllText($hf, $hfText, (New-Object System.Text.UTF8Encoding($false)))
    return $nextBody.Trim()
}

function Write-MilestoneHandoff([string]$base, [string]$milestoneName, [string]$message) {
    $today = (Get-Date).ToString('yyyy-MM-dd')
    $slug = ConvertTo-Slug $milestoneName
    if ([string]::IsNullOrWhiteSpace($slug)) { $slug = 'milestone' }
    $dir = Join-Path $base 'docs/handoffs'
    if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    $stamp = (Get-Date).ToString('HHmmssfff')
    $outPath = Join-Path $dir ($today + '-' + $slug + '-' + $stamp + '-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.md')

    $branch = '-'
    $rev = '-'
    if (Test-Path -LiteralPath (Join-Path $base '.git')) {
        $b = (& git -C $base rev-parse --abbrev-ref HEAD 2>$null)
        if ($LASTEXITCODE -eq 0 -and -not [string]::IsNullOrWhiteSpace($b)) { $branch = $b.Trim() }
        $r = (& git -C $base rev-parse --short HEAD 2>$null)
        if ($LASTEXITCODE -eq 0 -and -not [string]::IsNullOrWhiteSpace($r)) { $rev = $r.Trim() }
    }

    $ctx = Join-Path $base 'CONTEXT.md'
    $nowSection = ''
    $nextSection = ''
    if (Test-Path -LiteralPath $ctx) {
        $ctxText = [System.IO.File]::ReadAllText($ctx, [System.Text.Encoding]::UTF8)
        foreach ($pair in @(@('NOW', [ref]$nowSection), @('NEXT', [ref]$nextSection))) {
            $m = [regex]::Match($ctxText, ('<!--\s*@id:' + $pair[0] + '[^>]*-->'))
            if ($m.Success) {
                $e = $ctxText.IndexOf('<!-- @end -->', $m.Index + $m.Length, [StringComparison]::Ordinal)
                if ($e -gt 0) { $pair[1].Value = $ctxText.Substring($m.Index + $m.Length, $e - ($m.Index + $m.Length)).Trim() }
            }
        }
    }

    $sessLines = @()
    $logFile = Join-Path $base '.agents/logs/sessions.jsonl'
    if (Test-Path -LiteralPath $logFile) {
        foreach ($ln in @(Get-Content -LiteralPath $logFile -Encoding UTF8 | Select-Object -Last 10)) {
            try {
                $o = $ln | ConvertFrom-Json
                [void](Protect-SessionRecord $o)
                $sessLines += ('- `{0}` ({1}) [{2}]: {3}' -f $o.id, $o.agent, $o.status, $(if ($o.summary) { $o.summary } else { '-' }))
            } catch {}
        }
    }
    if ($sessLines.Count -eq 0) { $sessLines += '- (oturum logu yok)' }

    $content = @"
# Milestone Handoff — $milestoneName

- **Tarih:** $today
- **Dal / Revizyon:** ``$branch`` @ ``$rev``
- **Özet:** $message

## Mevcut Durum (NOW)

$nowSection

## Oturum Kayıtları

$($sessLines -join "`r`n")

## Sıradaki Adım (NEXT)

$nextSection
"@
    [System.IO.File]::WriteAllText($outPath, $content + [Environment]::NewLine, (New-Object System.Text.UTF8Encoding($false)))
    return $outPath
}

$coordinationLock = Open-ProjectCoordinationLock $target
try {
    $active = @(Read-ProjectSessions $target | Where-Object status -eq 'active')
    $ownSession = $active | Where-Object id -eq $SessionId
    if ($SessionId -and -not $ownSession) { throw "Aktif oturum bulunamadı: $SessionId" }
    if ($active.Count -gt 0 -and -not $ownSession) { throw 'Aktif oturum var. -SessionId ve -Files zorunludur.' }
    if ($SessionId -and $Milestone) { throw 'Milestone kapanışı için önce aktif oturumları kapatın.' }

    $changed = @(
        & git -C $target -c core.quotePath=false diff --cached --no-renames --name-only --relative -- .
        if ($LASTEXITCODE -ne 0) { throw 'Sahnelenen dosyalar okunamadı.' }
        & git -C $target -c core.quotePath=false ls-files --modified --deleted --others --exclude-standard -- .
        if ($LASTEXITCODE -ne 0) { throw 'Çalışma ağacı değişiklikleri okunamadı.' }
    )
    if ($All) { $Files = $changed | Sort-Object -Unique -CaseSensitive }
    $selected = @(
        foreach ($file in $Files) {
            $path = ($file -replace '\\', '/') -replace '^\./', ''
            if ($path -match '(^/|:|(^|/)\.{1,2}(/|$))' -or ($path -cnotin $changed -and -not $All)) {
                if ($Files.Count -eq 1 -and $file.Contains(',')) {
                    throw 'Dosya listesi tek argüman olarak geldi. powershell -File ile -FilesFrom ve satır başına bir UTF-8 yol kullanın.'
                }
                throw "Değişen tekil dosya yolu bekleniyor: $file"
            }
            if ($ownSession) {
                if (-not ($ownSession.scope | Where-Object { Test-SessionPathWithin $path $_ })) {
                    throw "Dosya oturum kapsamı dışında: $path"
                }
                foreach ($other in ($active | Where-Object id -ne $SessionId)) {
                    if ($other.scope | Where-Object { Test-SessionPathWithin $path $_ }) {
                        throw "Dosya başka oturumun kapsamında: $path ($($other.id))"
                    }
                }
                if ($path -match '^(CONTEXT\.md|CHANGELOG\.md|docs/handoff\.md|docs/handoffs/)') {
                    throw "Ortak proje devri ve durum dosyaları ayrı kapanışta kaydedilir: $path"
                }
            }
            $path
        }
    )
    $nextText = ''
    if (-not $SessionId -and -not $NoHandoff -and -not $DryRun -and ($All -or $Milestone -or 'docs/handoff.md' -in $selected)) {
        $effectiveMsg = if ($Milestone) { "[milestone $Milestone] $Message" } else { $Message }
        $nextText = Update-Handoff -base $target -message $effectiveMsg
        if (Test-Path -LiteralPath (Join-Path $target 'docs/handoff.md')) { $selected += 'docs/handoff.md' }
        if ($nextText) { Write-Host '  handoff: son iş + DONE + NEXT eşitlendi' -ForegroundColor DarkGray }
        if ($Milestone) {
            $mhPath = Write-MilestoneHandoff -base $target -milestoneName $Milestone -message $Message
            $selected += 'docs/handoffs/' + (Split-Path -Leaf $mhPath)
            Write-Host ('  milestone handoff: ' + $mhPath) -ForegroundColor Green
        }
    }

    # ── 2) Kapılar ────────────────────────────────────────────────────────────
    if (-not $SkipGates) {
        $verify = Join-Path $target 'scripts/verify.ps1'
        if (Test-Path -LiteralPath $verify) {
            & powershell -NoProfile -ExecutionPolicy Bypass -File $verify -Strict | Out-Host
            if ($LASTEXITCODE -ne 0) {
                Write-Host 'CHECKPOINT: FAIL — verify kırmızı, commit atılmadı.' -ForegroundColor Red
                exit 1
            }
        }
        $index = Join-Path $target 'scripts/index.ps1'
        if (Test-Path -LiteralPath $index) {
            & powershell -NoProfile -ExecutionPolicy Bypass -File $index -Check | Out-Host
            if ($LASTEXITCODE -ne 0) {
                Write-Host 'CHECKPOINT: FAIL — INDEX bayat, commit atılmadı.' -ForegroundColor Red
                exit 1
            }
        }
        $hc = Join-Path $target 'scripts/handoff-check.mjs'
        if ((Test-Path -LiteralPath $hc) -and (Get-Command node -ErrorAction SilentlyContinue)) {
            & node $hc | Out-Host
            if ($LASTEXITCODE -ne 0) {
                Write-Host 'CHECKPOINT: FAIL — devir tutarsız (CONTEXT NEXT ≠ handoff NEXT), commit atılmadı.' -ForegroundColor Red
                exit 1
            }
        }

        # Kritik yüzey zorunlu duraklama (interrupt): release/communications/recovery/platform sinyalleri
        $criticalHits = New-Object System.Collections.Generic.List[string]
        $wfFile = Join-Path $target '.agents/project-workflow.json'
        $wfPaths = @()
        if (Test-Path -LiteralPath $wfFile -PathType Leaf) {
            try {
                $wfObj = [System.IO.File]::ReadAllText($wfFile, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
                if ($wfObj.signals) {
                    foreach ($areaName in @('release', 'communications', 'recovery', 'platform')) {
                        $prop = $wfObj.signals.PSObject.Properties | Where-Object { $_.Name -eq $areaName } | Select-Object -First 1
                        if ($prop) {
                            foreach ($sp in @($prop.Value)) {
                                if ($sp) { $wfPaths += (($sp -replace '\\', '/').TrimEnd('/')) }
                            }
                        }
                    }
                }
            } catch {}
        }
        foreach ($sel in $selected) {
            $normSel = ($sel -replace '\\', '/').TrimStart('./')
            $matched = $false
            foreach ($wp in $wfPaths) {
                if ($normSel.Equals($wp, [StringComparison]::OrdinalIgnoreCase) -or $normSel.StartsWith($wp + '/', [StringComparison]::OrdinalIgnoreCase)) {
                    $matched = $true; break
                }
            }
            if (-not $matched -and $normSel -cmatch '(?i)^(setup.*\.iss|scripts/publish-.*\.ps1|Dockerfile|docker-compose\.ya?ml|backups/|nas-recovery/)') {
                $matched = $true
            }
            if ($matched) { [void]$criticalHits.Add($normSel) }
        }
        if ($criticalHits.Count -gt 0) {
            if ($Evidence) {
                $pwScript = Join-Path $target 'scripts/project-workflow.ps1'
                $headRev = (& git -C $target rev-parse --verify --quiet HEAD 2>$null)
                if ((Test-Path -LiteralPath $pwScript -PathType Leaf) -and $headRev) {
                    & powershell -NoProfile -ExecutionPolicy Bypass -File $pwScript -Mode Verify -Path $target -Stage Review -Revision $headRev.Trim() -Evidence $Evidence | Out-Host
                    if ($LASTEXITCODE -ne 0) {
                        Write-Host 'CHECKPOINT: FAIL — kritik yüzey review kanıtı geçersiz.' -ForegroundColor Red
                        exit 1
                    }
                }
            } elseif (-not $AcknowledgeCritical) {
                Write-Host ('[INTERRUPT] Kritik yuzey degisikligi tespit edildi: ' + (($criticalHits | Select-Object -Unique) -join ', ')) -ForegroundColor Yellow
                Write-Host '  Devam etmek icin -Evidence <review.json> veya kullanici onayiyla -AcknowledgeCritical verin.' -ForegroundColor Yellow
                exit 2
            }
        }
    }

    # ── 3) Sahnele ────────────────────────────────────────────────────────────
    # Kit kökünde çalışırken, projelerde yarıda olan kodu yanlışlıkla almamalı: ajan
    # kendi dilimini `-Project .` ile kaydeder. Kopyalarda `$root` zaten projenin kendisidir,
    # bu yüzden ölçüt yol değil künyedir (kind=kit).
    $kind = ''
    $cardFile = Join-Path $root 'agent.config.json'
    if (Test-Path -LiteralPath $cardFile) {
        try { $kind = [string](([System.IO.File]::ReadAllText($cardFile, [System.Text.Encoding]::UTF8) | ConvertFrom-Json).kind) } catch { }
    }
    if (($kind -eq 'kit') -and ($target -eq $root) -and (-not $IncludeProjectCode)) {
        $codeChanges = @(& git -C $target status --porcelain -- . |
            Where-Object { $_ -match '(projects|kits)/[^/]+/(src/|tests/|Cargo\.(toml|lock))' })
        if ($codeChanges.Count -gt 0) {
            Write-Host '  DİKKAT: projelerde commit edilmemiş kod var:' -ForegroundColor Yellow
            $codeChanges | Select-Object -First 10 | ForEach-Object { '    ' + $_ }
            Write-Host '  Bu kod ajanın kendi checkpoint ine ait. Yine de almak için -IncludeProjectCode.' -ForegroundColor Yellow
            exit 3
        }
    }

    $staged = @($selected | Sort-Object -Unique -CaseSensitive)
    if ($staged.Count -eq 0) {
        Write-Host '  değişiklik yok — commit atılmadı.' -ForegroundColor Yellow
        exit 0
    }

    Write-Host ('  dosya  : ' + $staged.Count) -ForegroundColor DarkGray
    if ($DryRun) {
        $staged | Select-Object -First 20 | ForEach-Object { '    ' + $_ }
        Write-Host '  DRY-RUN: sahne ve commit değişmedi.' -ForegroundColor Yellow
        exit 0
    }

    # Sadece seçilen yeni dosyalar indekse tanıtılır; --only mevcut diğer stage kayıtlarını korur.
    $newFiles = @(& git -C $target --literal-pathspecs -c core.quotePath=false ls-files --others --exclude-standard -- @staged)
    if ($LASTEXITCODE -ne 0) { throw 'Yeni dosyalar okunamadı.' }
    if ($newFiles.Count -gt 0) {
        # ls-files çıktısı hedefe göre göreli. Seçilen özgün yolları Git'e ilet.
        $newFiles = @($staged | Where-Object { $_ -cin $newFiles })
        if ($newFiles.Count -gt 0) {
            & git -C $target --literal-pathspecs add -N -- @newFiles
            if ($LASTEXITCODE -ne 0) { throw 'Yeni dosyalar indekse eklenemedi.' }
        }
    }
    $null = & git -C $target rev-parse --verify --quiet HEAD
    $base = @(if ($LASTEXITCODE -eq 0) { 'HEAD' })
    & git -C $target --literal-pathspecs -c core.whitespace=cr-at-eol diff @base --check -- @staged
    if ($LASTEXITCODE -ne 0) { throw 'Seçilen dosyalarda boşluk hatası var.' }

    # ── 4) Commit ─────────────────────────────────────────────────────────────
    # Mesaj dosyadan verilir: PS 5.1, native komuta gömülü çift tırnaklı metni böler.
    $msgFile = Join-Path $env:TEMP ('checkpoint-msg-' + [guid]::NewGuid().ToString('N') + '.txt')
    [System.IO.File]::WriteAllText($msgFile, $Message, (New-Object System.Text.UTF8Encoding($false)))
    try {
        & git -C $target --literal-pathspecs commit -q -F $msgFile --only -- @staged
    }
    finally {
        Remove-Item -LiteralPath $msgFile -Force -ErrorAction SilentlyContinue
    }
    if ($LASTEXITCODE -ne 0) { Write-Host 'CHECKPOINT: FAIL — commit.' -ForegroundColor Red; exit 1 }

    $sha = (& git -C $target rev-parse --short HEAD).Trim()
    Write-Host ''
    Write-Host ('CHECKPOINT: TAMAM — ' + $sha + ' · ' + $staged.Count + ' dosya') -ForegroundColor Green

} finally {
    $coordinationLock.ReleaseMutex()
    $coordinationLock.Dispose()
}

# ── 5) Bellek notu (yerel + varsa mem0) ───────────────────────────────────
$memSink = Join-Path $PSScriptRoot 'memory-sink.ps1'
if (Test-Path -LiteralPath $memSink) {
    & $memSink -Message $Message -Project (Split-Path -Leaf $target) -Sha $sha -Next $nextText | Out-Host
}

exit 0
