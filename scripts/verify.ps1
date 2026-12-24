# verify.ps1 — .agents/rules/audit.rules dosyasındaki kuralları uygular.
# Kullanım:
#   .\scripts\verify.ps1
#   .\scripts\verify.ps1 -Root projects/ornek-proje
#   .\scripts\verify.ps1 -Strict           # WARN da başarısızlık sayılır
#   .\scripts\verify.ps1 -Legacy           # Node'a devretmeden eski PowerShell denetimini çalıştır
# Node varsa denetim `node scripts/keel.mjs verify` ile yapılır (tek kaynak, ADR 0015).
# Node yoksa aşağıdaki PowerShell uygulaması yedek olarak çalışır; yeni kural türlerini bilmez ve WARN verir.
[CmdletBinding()]
param(
    [string]$Root,
    [switch]$Strict,
    [switch]$Compact,
    [switch]$Legacy
)

$ErrorActionPreference = 'Stop'

if ([string]::IsNullOrWhiteSpace($Root)) {
    # Kök: Keel deposunda scripts/, üretilen projede .agents/bin/ altındayız (ADR 0016).
    $Root = Split-Path -Parent $PSScriptRoot
    if ((Split-Path -Leaf $PSScriptRoot) -eq 'bin' -and (Split-Path -Leaf $Root) -eq '.agents') { $Root = Split-Path -Parent $Root }
}
$Root = (Resolve-Path -LiteralPath $Root).Path

$nodeCli = Join-Path $PSScriptRoot 'keel.mjs'
$nodeExe = Get-Command node -ErrorAction SilentlyContinue
if (-not $Legacy -and $nodeExe -and (Test-Path -LiteralPath $nodeCli)) {
    $nodeArgs = @($nodeCli, 'verify', '--root', $Root)
    if ($Strict) { $nodeArgs += '--strict' }
    if ($Compact) { $nodeArgs += '--compact' }
    & $nodeExe.Source @nodeArgs
    exit $LASTEXITCODE
}
if (-not $Legacy) { Write-Host '[UYARI] node bulunamadı: PowerShell yedek denetimi çalışıyor (yeni kurallar atlanır).' -ForegroundColor Yellow }

$script:failCount = 0
$script:warnCount = 0
# .agentwork (eski adı .zwork): araç çalışma klasörü; worktrees/.qoder/samples: dış ajan iş ağacı ve örnek dokümanlar — denetim dışı.
$skipDirs = @('.git', 'node_modules', '.answers', 'templates', '.agentwork', '.zwork', 'worktrees', '.qoder', 'samples')

function Add-Finding {
    param([string]$Severity, [string]$Id, [string]$Message, [string]$File)

    $suffix = ''
    if ($File) { $suffix = '  → ' + $File }
    $line = '[{0}] {1} {2}{3}' -f $Severity, $Id, $Message, $suffix

    if ($Severity -eq 'FAIL') {
        $script:failCount++
        Write-Host $line -ForegroundColor Red
    }
    else {
        $script:warnCount++
        Write-Host $line -ForegroundColor Yellow
    }
}

function Get-MarkdownFiles([string]$Base) {
    Get-ChildItem -LiteralPath $Base -Filter '*.md' -Recurse -File -ErrorAction SilentlyContinue |
        Where-Object {
            $p = $_.FullName
            $skip = $false
            foreach ($d in $skipDirs) {
                if ($p -match [regex]::Escape([System.IO.Path]::DirectorySeparatorChar + $d + [System.IO.Path]::DirectorySeparatorChar)) { $skip = $true }
            }
            -not $skip
        }
}

function Test-Rule {
    param([string]$Id, [string]$Severity, [string]$Kind, [string]$Arg1, [string]$Arg2, [string]$Message)

    $target = $Arg1
    if ($target -and -not [System.IO.Path]::IsPathRooted($target)) { $target = Join-Path $Root $target }

    switch ($Kind) {
        'file-exists' {
            if (-not (Test-Path -LiteralPath $target)) {
                Add-Finding -Severity $Severity -Id $Id -Message $Message -File $Arg1
            }
        }

        'heading-exists' {
            if (Test-Path -LiteralPath $target) {
                $content = [System.IO.File]::ReadAllText($target, [System.Text.Encoding]::UTF8)
                if (-not $content.Contains($Arg2)) {
                    Add-Finding -Severity $Severity -Id $Id -Message ($Message + " (aranan: '$Arg2')") -File $Arg1
                }
            }
            else {
                Add-Finding -Severity $Severity -Id $Id -Message ($Message + ' — dosya yok') -File $Arg1
            }
        }

        'anchors' {
            if (Test-Path -LiteralPath $target) {
                $files = Get-ChildItem -LiteralPath $target -Filter '*.md' -Recurse -File
                foreach ($f in $files) {
                    $content = [System.IO.File]::ReadAllText($f.FullName, [System.Text.Encoding]::UTF8)
                    if (-not $content.Contains('@id:')) {
                        Add-Finding -Severity $Severity -Id $Id -Message $Message -File $f.Name
                    }
                }
            }
        }

        'placeholders' {
            # Yalnızca üretilen dokümanlar: docs/ ve specs/ altı + kök CONTEXT.md.
            # Sözleşme dosyaları (AGENTS.md, .agents/) placeholder sözdizimini anlattığı için kapsam dışı.
            $docs = @()
            foreach ($base in @($Root)) {
                $ctx = Join-Path $base 'CONTEXT.md'
                if (Test-Path -LiteralPath $ctx) { $docs += (Get-Item -LiteralPath $ctx) }
                $docs += Get-ChildItem -LiteralPath $base -Filter '*.md' -Recurse -File -ErrorAction SilentlyContinue |
                    Where-Object { $_.Directory.FullName -match '[\\/](docs|specs|research)([\\/]|$)' }
            }
            $seenPaths = @{}
            foreach ($f in $docs) {
                if ($seenPaths.ContainsKey($f.FullName)) { continue }
                $seenPaths[$f.FullName] = $true
                $content = [System.IO.File]::ReadAllText($f.FullName, [System.Text.Encoding]::UTF8)
                # Kod span'i içindeki örnek sözdizimi placeholder sayılmaz
                $scan = [regex]::Replace($content, '`[^`]*`', '')
                if ($scan.Contains('{{ANS:') -or $scan.Contains('(doldurulacak')) {
                    $rel = $f.FullName.Substring($Root.Length).TrimStart('\', '/')
                    $hits = @()
                    if ($scan.Contains('{{ANS:')) { $hits += '{{ANS:...}}' }
                    if ($scan.Contains('(doldurulacak')) { $hits += '(doldurulacak)' }
                    Add-Finding -Severity $Severity -Id $Id -Message ($Message + ' [' + ($hits -join ', ') + ']') -File $rel
                }
            }
        }

        'required-blocks' {
            # Zorunlu anchor bloğunun gövdesi boş kalamaz.
            # Cevaplarda değer "" gelirse fill bloğu boş bırakır; placeholder taraması
            # bunu yakalamaz çünkü ortada '{{ANS:...}}' ya da '(doldurulacak' kalmaz.
            $docs = @()
            $ctx = Join-Path $Root 'CONTEXT.md'
            if (Test-Path -LiteralPath $ctx) { $docs += (Get-Item -LiteralPath $ctx) }
            $docs += Get-ChildItem -LiteralPath $Root -Filter '*.md' -Recurse -File -ErrorAction SilentlyContinue |
                Where-Object { $_.Directory.FullName -match '[\\/](docs|specs|research)([\\/]|$)' }

            # Skill ve ekip giriş dosyaları da zorunlu blok taşır (R19 kapsamı).
            foreach ($r in @('skills', 'teams')) {
                $rp = Join-Path $Root $r
                if (Test-Path -LiteralPath $rp) {
                    $docs += Get-ChildItem -LiteralPath $rp -Filter '*.md' -Recurse -File -ErrorAction SilentlyContinue |
                        Where-Object { $_.Name -in @('SKILL.md', 'TEAM.md') }
                }
            }

            $seenPaths = @{}
            foreach ($f in $docs) {
                if ($seenPaths.ContainsKey($f.FullName)) { continue }
                $seenPaths[$f.FullName] = $true
                $content = [System.IO.File]::ReadAllText($f.FullName, [System.Text.Encoding]::UTF8)
                # Kod span'i içindeki örnek işaretler anchor sayılmaz
                $scan = [regex]::Replace($content, '`[^`]*`', '')
                foreach ($m in [regex]::Matches($scan, '<!--\s*@id:([A-Z0-9_]+)([^>]*)-->')) {
                    if ($m.Groups[2].Value -notmatch '@required:true') { continue }

                    $endIdx = $scan.IndexOf('<!-- @end -->', $m.Index + $m.Length, [StringComparison]::Ordinal)
                    if ($endIdx -lt 0) { continue }

                    $body = $scan.Substring($m.Index + $m.Length, $endIdx - ($m.Index + $m.Length)).Trim()
                    if ([string]::IsNullOrWhiteSpace($body)) {
                        $rel = $f.FullName.Substring($Root.Length).TrimStart('\', '/')
                        Add-Finding -Severity $Severity -Id $Id -Message ($Message + " ('" + $m.Groups[1].Value + "')") -File $rel
                    }
                }
            }
        }

        'skill-description' {
            # Skill description seçim anında görünen tek metindir: çok kısa yetmez,
            # çok uzun kataloğu kirletir. Aralık arg2'den gelir ("30,500").
            $min = 30
            $max = 500
            if ($Arg2) {
                $parts = $Arg2 -split ','
                if ($parts.Count -eq 2) { $min = [int]$parts[0].Trim(); $max = [int]$parts[1].Trim() }
            }

            foreach ($r in @((Join-Path $Root 'skills'), (Join-Path $Root 'teams'))) {
                if (-not (Test-Path -LiteralPath $r)) { continue }
                foreach ($f in (Get-ChildItem -LiteralPath $r -Filter 'SKILL.md' -Recurse -File -ErrorAction SilentlyContinue)) {
                    $t = [System.IO.File]::ReadAllText($f.FullName, [System.Text.Encoding]::UTF8)
                    $desc = ''
                    if ($t -match '(?m)^description:\s*(.+)$') { $desc = $Matches[1].Trim(' ', '"') }
                    if ([string]::IsNullOrWhiteSpace($desc)) { continue }
                    if ($desc.Length -lt $min -or $desc.Length -gt $max) {
                        $rel = $f.FullName.Substring($Root.Length).TrimStart('\', '/')
                        Add-Finding -Severity $Severity -Id $Id -Message ($Message + ' (' + $desc.Length + ' karakter)') -File $rel
                    }
                }
            }
        }

        'team-gates' {
            # Ölçülemeyen kapı, temennidir: her satır somut bir komut/artefakt ve
            # '→ beklenen sonuç' taşır. Metin-only satır FAIL.
            $teamsDir = Join-Path $Root 'teams'
            if (-not (Test-Path -LiteralPath $teamsDir)) { return }

            foreach ($f in (Get-ChildItem -LiteralPath $teamsDir -Filter 'TEAM.md' -Recurse -File -ErrorAction SilentlyContinue)) {
                $text = [System.IO.File]::ReadAllText($f.FullName, [System.Text.Encoding]::UTF8)
                $start = $text.IndexOf('<!-- @id:GATES', [StringComparison]::Ordinal)
                if ($start -lt 0) { continue }
                $openEnd = $text.IndexOf('-->', $start, [StringComparison]::Ordinal)
                if ($openEnd -lt 0) { continue }
                $endIdx = $text.IndexOf('<!-- @end -->', $openEnd, [StringComparison]::Ordinal)
                if ($endIdx -lt 0) { continue }

                $block = $text.Substring($openEnd + 3, $endIdx - ($openEnd + 3))
                $rel = $f.FullName.Substring($Root.Length).TrimStart('\', '/')
                $lineNo = 0
                foreach ($line in ($block -split "`r?`n")) {
                    $lineNo++
                    $t = $line.Trim()
                    if ([string]::IsNullOrWhiteSpace($t)) { continue }
                    $hasArrow = $t.Contains([char]0x2192)
                    $hasCmd = $t -match '`[^`]+`'
                    if (-not ($hasArrow -and $hasCmd)) {
                        Add-Finding -Severity $Severity -Id $Id -Message ($Message + ' (' + $rel + ' → ' + $t.Substring(0, [Math]::Min(50, $t.Length)) + ')') -File $rel
                    }
                }
            }
        }

        'skill-kinds' {
            # Her skill'in türü tek kaynakta tanımlı olmalı: component | capability.
            $rulesPath = Join-Path $Root '.agents/rules/skills.rules'
            if (-not (Test-Path -LiteralPath $rulesPath)) {
                Add-Finding -Severity 'WARN' -Id $Id -Message ($Message + ' — skills.rules yok') -File '.agents/rules/skills.rules'
                return
            }

            # Kök kuralları + projeye özel uzantı (sync bu dosyayı taşımaz)
            $map = @{}
            foreach ($rf in @($rulesPath, (Join-Path $Root '.agents/rules/skills.local.rules'))) {
                if (-not (Test-Path -LiteralPath $rf)) { continue }
                foreach ($line in [System.IO.File]::ReadAllLines($rf, [System.Text.Encoding]::UTF8)) {
                    if ([string]::IsNullOrWhiteSpace($line) -or $line.TrimStart().StartsWith('#')) { continue }
                    $parts = $line -split "`t"
                    if ($parts.Count -ge 2) { $map[$parts[0].Trim()] = $parts[1].Trim() }
                }
            }

            $skillsDir = Join-Path $Root 'skills'
            if (Test-Path -LiteralPath $skillsDir) {
                foreach ($d in (Get-ChildItem -LiteralPath $skillsDir -Directory)) {
                    if (-not (Test-Path -LiteralPath (Join-Path $d.FullName 'SKILL.md'))) { continue }
                    $k = ''
                    if ($map.ContainsKey($d.Name)) { $k = $map[$d.Name] }
                    if ($k -ne 'component' -and $k -ne 'capability') {
                        Add-Finding -Severity $Severity -Id $Id -Message ($Message + ' (' + $d.Name + ')') -File 'skills'
                    }
                }
                foreach ($slug in $map.Keys) {
                    if (-not (Test-Path -LiteralPath (Join-Path $skillsDir $slug))) {
                        Add-Finding -Severity $Severity -Id $Id -Message ($Message + ' (satır var, skill yok: ' + $slug + ')') -File '.agents/rules/skills.rules'
                    }
                }
            }
        }

        'links' {
            foreach ($f in (Get-MarkdownFiles $Root)) {
                $content = [System.IO.File]::ReadAllText($f.FullName, [System.Text.Encoding]::UTF8)
                $matches = [regex]::Matches($content, '\[[^\]]*\]\(([^)\s]+)\)')
                foreach ($m in $matches) {
                    $link = $m.Groups[1].Value
                    if ($link -match '^(https?:|mailto:|#)') { continue }
                    if ($link -notmatch '\.md(#|$)') { continue }

                    $clean = ($link -split '#')[0]
                    $baseDir = Split-Path -Parent $f.FullName
                    $resolved = Join-Path $baseDir $clean
                    if (-not (Test-Path -LiteralPath $resolved)) {
                        $rel = $f.FullName.Substring($Root.Length).TrimStart('\', '/')
                        Add-Finding -Severity $Severity -Id $Id -Message ("Kırık link: '$link'") -File $rel
                    }
                }
            }
        }

        'parity' {
            $tplDir = Join-Path $Root 'templates'
            $schDir = Join-Path $Root '.agents/schemas'
            if (-not (Test-Path -LiteralPath $tplDir)) { return }

            $qmap = @{}
            $tplToSchema = @{}
            if (Test-Path -LiteralPath $schDir) {
                foreach ($sf in (Get-ChildItem -LiteralPath $schDir -Filter '*.json' -File)) {
                    $obj = [System.IO.File]::ReadAllText($sf.FullName, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
                    $keys = @()
                    foreach ($q in @($obj.questions)) { if ($q) { $keys += [string]$q.id } }
                    $qmap[$sf.BaseName] = $keys

                    # Bir şema birden çok şablon besleyebilir (ör. project.json → 4 dosya)
                    foreach ($tplRef in @([string]$obj.template) + @($obj.outputs | ForEach-Object { if ($_) { [string]$_.template } })) {
                        if ([string]::IsNullOrWhiteSpace($tplRef)) { continue }
                        $tb = [System.IO.Path]::GetFileNameWithoutExtension($tplRef)
                        if ($tb) { $tplToSchema[$tb] = $sf.BaseName }
                    }
                }
            }

            foreach ($tf in (Get-ChildItem -LiteralPath $tplDir -Filter '*.md' -File)) {
                $base = $tf.BaseName
                $content = [System.IO.File]::ReadAllText($tf.FullName, [System.Text.Encoding]::UTF8)
                $rel = 'templates/' + $tf.Name

                # Kod span'i içindeki örnek işaretler anchor sayılmaz
                # (ör. "R2 — Anchor silinmez" kuralında yazılı <!-- @id:KEY --> örneği)
                $scan = [regex]::Replace($content, '`[^`]*`', '')

                $schemaKey = $null
                if ($tplToSchema.ContainsKey($base)) { $schemaKey = $tplToSchema[$base] }
                elseif ($qmap.ContainsKey($base)) { $schemaKey = $base }

                if (-not $schemaKey) {
                    Add-Finding -Severity 'WARN' -Id $Id -Message ($Message + " — '$base' şeması yok") -File $rel
                    continue
                }
                $known = $qmap[$schemaKey]

                foreach ($m in [regex]::Matches($scan, '\{\{ANS:([A-Z0-9_]+)\}\}')) {
                    $k = $m.Groups[1].Value
                    if ($known -notcontains $k) {
                        Add-Finding -Severity $Severity -Id $Id -Message ("Şemada sorusu yok: {{ANS:$k}}") -File $rel
                    }
                }

                foreach ($m in [regex]::Matches($scan, '<!--\s*@id:([A-Z0-9_]+)([^>]*)-->')) {
                    $k = $m.Groups[1].Value
                    $attrs = $m.Groups[2].Value
                    if ($known -contains $k) { continue }
                    if ($attrs -match '@static:true') { continue }
                    if ($attrs -match '@required:true') {
                        Add-Finding -Severity $Severity -Id $Id -Message ("Zorunlu blok '" + $k + "' için şemada soru yok") -File $rel
                    }
                    else {
                        Add-Finding -Severity 'WARN' -Id $Id -Message ("Opsiyonel blok '" + $k + "' için şema sorusu yok") -File $rel
                    }
                }
            }
        }

        'manifest' {
            $mf = Join-Path $Root 'agent.config.json'
            if (-not (Test-Path -LiteralPath $mf)) {
                Add-Finding -Severity 'WARN' -Id $Id -Message ($Message + ' — agent.config.json yok (init çalıştır)') -File 'agent.config.json'
                return
            }

            $m = [System.IO.File]::ReadAllText($mf, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
            foreach ($fld in @('kind', 'name', 'keelVersion')) {
                if ([string]::IsNullOrWhiteSpace([string]$m.$fld)) {
                    Add-Finding -Severity $Severity -Id $Id -Message ('Kimlik kartı alanı boş: ' + $fld) -File 'agent.config.json'
                }
            }

            $keelVer = ''
            $vf = Join-Path $Root '.agents/VERSION'
            if (Test-Path -LiteralPath $vf) { $keelVer = ([System.IO.File]::ReadAllText($vf, [System.Text.Encoding]::UTF8)).Trim() }
            if ($keelVer -and ([string]$m.keelVersion -ne $keelVer)) {
                Add-Finding -Severity 'WARN' -Id $Id -Message ('Keel sürümü farklı: kart ' + $m.keelVersion + ', Keel ' + $keelVer + ' → init çalıştır') -File 'agent.config.json'
            }

            foreach ($t in @($m.templates)) {
                if ([string]::IsNullOrWhiteSpace([string]$t)) { continue }
                if (-not (Test-Path -LiteralPath (Join-Path $Root ('templates/' + $t + '.md')))) {
                    Add-Finding -Severity $Severity -Id $Id -Message ('Kartta yazan şablon yok: ' + $t) -File 'agent.config.json'
                }
            }

            # Alt fabrikalar ve projeler de künye taşımalı
            foreach ($group in @('projects', 'keels')) {
                $g = Join-Path $Root $group
                if (-not (Test-Path -LiteralPath $g)) { continue }
                foreach ($d in (Get-ChildItem -LiteralPath $g -Directory)) {
                    if (-not (Test-Path -LiteralPath (Join-Path $d.FullName 'AGENTS.md'))) { continue }
                    $subCardPath = Join-Path $d.FullName 'agent.config.json'
                    if (-not (Test-Path -LiteralPath $subCardPath)) {
                        Add-Finding -Severity 'WARN' -Id $Id -Message ('Alt klasörde kimlik kartı yok: ' + $group + '/' + $d.Name) -File ($group + '/' + $d.Name)
                        continue
                    }

                    # Sürüm geriliği = sessiz drift: kopya eski script/şablonla çalışıyor.
                    if ($keelVer) {
                        $subCard = [System.IO.File]::ReadAllText($subCardPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
                        $subVer = [string]$subCard.keelVersion
                        if ($subVer -and ($subVer -ne $keelVer)) {
                            Add-Finding -Severity 'WARN' -Id $Id -Message ('Kopya geride: ' + $group + '/' + $d.Name + ' kart ' + $subVer + ', kök ' + $keelVer + ' → sync-keel çalıştır') -File ($group + '/' + $d.Name + '/agent.config.json')
                        }
                    }
                }
            }
        }

        'frontmatter' {
            if (Test-Path -LiteralPath $target) {
                # Yalnız giriş dosyaları frontmatter taşır: SKILL.md / TEAM.md.
                # references/*.md gibi yardımcı dosyalar serbest markdown'dır (ilerlemeli açılım).
                $files = Get-ChildItem -LiteralPath $target -Filter '*.md' -Recurse -File |
                    Where-Object { $_.Name -in @('SKILL.md', 'TEAM.md') }
                foreach ($f in $files) {
                    $content = [System.IO.File]::ReadAllText($f.FullName, [System.Text.Encoding]::UTF8)
                    $ok = $content.StartsWith('---')
                    if ($ok) {
                        foreach ($k in ($Arg2 -split ',')) {
                            if (-not $content.Contains($k.Trim() + ':')) { $ok = $false }
                        }
                    }
                    if ($ok) {
                        # YAML: `alan: - değer` skalar yerde dizi demek → geçersiz ("sequence entries are not allowed here").
                        $allLines = $content -split "`r?`n"
                        $fmEnd = 0
                        for ($li = 1; $li -lt [Math]::Min($allLines.Count, 40); $li++) {
                            if ($allLines[$li].Trim() -eq '---') { $fmEnd = $li; break }
                        }
                        if ($fmEnd -gt 0) {
                            for ($li = 1; $li -lt $fmEnd; $li++) {
                                if ($allLines[$li] -match '^[A-Za-z_]+:\s+-\s') { $ok = $false; break }
                            }
                        }
                        # YAML: çift tırnaklı description içinde kaçışsız " olamaz.
                        $descLine = ($allLines | Where-Object { $_ -match '^description:' } | Select-Object -First 1)
                        if ($descLine) {
                            $val = ($descLine -replace '^description:\s*', '').Trim()
                            if ($val.StartsWith('"')) {
                                $inner = $val.TrimEnd('"').Substring(1)
                                if ($inner.Contains('"')) { $ok = $false }
                            }
                        }
                    }
                    if (-not $ok) {
                        Add-Finding -Severity $Severity -Id $Id -Message ($Message + ' (beklenen alanlar: ' + $Arg2 + ')') -File ($f.FullName.Substring($Root.Length).TrimStart('\', '/'))
                    }
                }
            }
        }

        'ref-integrity' {
            $cardPath = Join-Path $Root 'agent.config.json'
            if (Test-Path -LiteralPath $cardPath) {
                try {
                    $card = [System.IO.File]::ReadAllText($cardPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
                    foreach ($outRel in @($card.outputs)) {
                        if ([string]::IsNullOrWhiteSpace([string]$outRel)) { continue }
                        $outAbs = Join-Path $Root ([string]$outRel)
                        if (-not (Test-Path -LiteralPath $outAbs)) {
                            Add-Finding -Severity $Severity -Id $Id -Message ("Manifest çıktısı eksik: $outRel") -File 'agent.config.json'
                        }
                    }
                    if ($card.PSObject.Properties['sourceKeel'] -and -not [string]::IsNullOrWhiteSpace([string]$card.sourceKeel)) {
                        $sk = [string]$card.sourceKeel
                        $skOk = $sk.StartsWith('$') -or (Test-Path -LiteralPath $sk)
                        if (-not $skOk -and -not [string]::IsNullOrWhiteSpace($env:KEEL_HOME)) {
                            $skOk = Test-Path -LiteralPath (Join-Path $env:KEEL_HOME 'scripts/keel.mjs')
                        }
                        if (-not $skOk -and -not [string]::IsNullOrWhiteSpace($env:AGENT_KIT_DIR)) {
                            $skOk = Test-Path -LiteralPath (Join-Path $env:AGENT_KIT_DIR 'scripts/init-project.ps1')
                        }
                        if (-not $skOk -and -not [string]::IsNullOrWhiteSpace($env:USERPROFILE)) {
                            $skOk = Test-Path -LiteralPath (Join-Path $env:USERPROFILE '.keel/scripts/keel.mjs')
                            if (-not $skOk) { $skOk = Test-Path -LiteralPath (Join-Path $env:USERPROFILE '.agent-env-setup/scripts/init-project.ps1') }
                        }
                        if (-not $skOk) {
                            Add-Finding -Severity 'WARN' -Id $Id -Message ("sourceKeel yolu erişilemiyor: $sk") -File 'agent.config.json'
                        }
                    }
                }
                catch {
                    Add-Finding -Severity $Severity -Id $Id -Message ('agent.config.json okunamadı: ' + $_.Exception.Message) -File 'agent.config.json'
                }
            }

            if (Test-Path -LiteralPath (Join-Path $Root '.git')) {
                $hp = (& git -C $Root config --get core.hooksPath 2>$null)
                if ($LASTEXITCODE -eq 0 -and -not [string]::IsNullOrWhiteSpace($hp)) {
                    $hpStr = ([string]$hp).Trim()
                    $hookDir = $hpStr
                    if (-not [System.IO.Path]::IsPathRooted($hookDir)) { $hookDir = Join-Path $Root $hookDir }
                    $preCommit = Join-Path $hookDir 'pre-commit'
                    if (-not (Test-Path -LiteralPath $preCommit)) {
                        Add-Finding -Severity $Severity -Id $Id -Message ("core.hooksPath='$hpStr' ancak pre-commit yok") -File ($hpStr + '/pre-commit')
                    }
                }
            }
        }

        'max-lines' {
            if (Test-Path -LiteralPath $target) {
                $maxLines = 0
                if ([int]::TryParse($Arg2, [ref]$maxLines) -and $maxLines -gt 0) {
                    $lineCount = ([System.IO.File]::ReadAllLines($target, [System.Text.Encoding]::UTF8)).Count
                    if ($lineCount -gt $maxLines) {
                        Add-Finding -Severity $Severity -Id $Id -Message ("$Arg1 cok uzun ($lineCount/$maxLines satir) - $Message") -File $Arg1
                    }
                }
            }
        }

        default {
            Add-Finding -Severity 'WARN' -Id $Id -Message ("Bilinmeyen kural türü: $Kind")
        }
    }
}

$rulesPath = Join-Path $Root '.agents/rules/audit.rules'
if (-not $Compact) {
    Write-Host ''
    Write-Host ('verify: ' + $Root) -ForegroundColor Cyan
}

if (-not (Test-Path -LiteralPath $rulesPath)) {
    Add-Finding -Severity 'FAIL' -Id 'R00' -Message 'audit.rules bulunamadı, denetim yapılamaz.' -File '.agents/rules/audit.rules'
}
else {
    $lines = [System.IO.File]::ReadAllLines($rulesPath, [System.Text.Encoding]::UTF8)
    foreach ($line in $lines) {
        if ([string]::IsNullOrWhiteSpace($line)) { continue }
        if ($line.TrimStart().StartsWith('#')) { continue }

        $parts = $line -split "`t"
        if ($parts.Count -lt 6) { continue }

        Test-Rule -Id $parts[0].Trim() -Severity $parts[1].Trim() -Kind $parts[2].Trim() `
            -Arg1 $parts[3].Trim() -Arg2 $parts[4].Trim() -Message $parts[5].Trim()
    }
}

if ($Compact -and $script:failCount -eq 0 -and $script:warnCount -eq 0) {
    Write-Host ('verify: TAMAM (0 FAIL, 0 WARN) - ' + $Root) -ForegroundColor Green
    exit 0
}

Write-Host ''
Write-Host '────────────────────────────────' -ForegroundColor DarkGray
Write-Host ("FAIL: $script:failCount    WARN: $script:warnCount")

if ($script:failCount -gt 0) {
    Write-Host 'Sonuç: BAŞARISIZ' -ForegroundColor Red
    exit 1
}
if ($Strict -and $script:warnCount -gt 0) {
    Write-Host 'Sonuç: BAŞARISIZ (-Strict: WARN kapatılmadı)' -ForegroundColor Red
    exit 1
}

Write-Host 'Sonuç: TAMAM' -ForegroundColor Green
exit 0
