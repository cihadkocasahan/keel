# _lib.ps1 — scriptler arası ortak yardımcılar (dot-source edilir, doğrudan çalıştırılmaz).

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
        # DİKKAT: -match harf sınıfları tr-TR yerel ayarında 'I' harfini eşleştirmez
        # ('I'.ToLower() = 'ı'). Bu yüzden case-sensitive -cmatch kullanılır.
        if ([string]$ch -cmatch '[A-Za-z0-9]') { $out += ([string]$ch).ToLowerInvariant() }
        else { $out += '-' }
    }
    $out = $out -replace '-{2,}', '-'
    return $out.Trim('-').ToLowerInvariant()
}

function Resolve-AbsPath([string]$Base, [string]$Path) {
    if ([System.IO.Path]::IsPathRooted($Path)) { return $Path }
    return (Join-Path $Base $Path)
}

# Bir yolu, verilen köke göre '/' ayraçlı göreli yola çevirir (markdown için)
function Normalize-RelPath([string]$Root, [string]$Path) {
    $r = (Resolve-Path -LiteralPath $Root).Path.TrimEnd('\', '/')
    $p = (Resolve-Path -LiteralPath $Path).Path
    if ($p.StartsWith($r, [StringComparison]::OrdinalIgnoreCase)) {
        return $p.Substring($r.Length).TrimStart('\', '/') -replace '\\', '/'
    }
    return ($p -replace '\\', '/')
}

function Get-KitVersion([string]$Root) {
    $f = Join-Path $Root '.agents/VERSION'
    if (Test-Path -LiteralPath $f) {
        return ([System.IO.File]::ReadAllText($f, [System.Text.Encoding]::UTF8)).Trim()
    }
    return '0.0.0'
}

# Kitin projeye yazdığı dosyalar tek kaynaktan okunur: scripts/lib/payload.json (ADR 0016).
# PowerShell ve Node (kit.mjs manifest) aynı listeyi kullanır; listeyi iki yerde tutmak sessiz drift üretir.
function Get-KitPayload {
    $file = Join-Path $PSScriptRoot 'lib/payload.json'
    if (-not (Test-Path -LiteralPath $file)) { throw "Yük listesi bulunamadı: $file" }
    return ([System.IO.File]::ReadAllText($file, [System.Text.Encoding]::UTF8) | ConvertFrom-Json)
}

function Get-KitOwnedDirs {
    return @((Get-KitPayload).full.dirs)
}

function Get-LiteKitFiles {
    return @((Get-KitPayload).lite.files)
}

# Yalnız yoksa yazılan (seed) dosyalar: hedef yol -> kit içindeki kaynak yol.
# Lite metin şablonu: scripts/lib/lite/<ad> içindeki {{DEĞİŞKEN}} yerlerini doldurur.
# Node tarafı (lib/init.mjs → renderTemplate) aynı dosyaları okur; verilmeyen değişken hatadır.
function Get-LiteTemplate([string]$Name, [hashtable]$Vars) {
    $file = Join-Path $PSScriptRoot ('lib/lite/' + $Name)
    $text = [System.IO.File]::ReadAllText($file, [System.Text.Encoding]::UTF8)
    return [regex]::Replace($text, '\{\{([A-Z_]+)\}\}', {
        param($m)
        $key = $m.Groups[1].Value
        if (-not $Vars.ContainsKey($key)) { throw "Şablon değişkeni verilmedi: $key ($Name)" }
        return [string]$Vars[$key]
    })
}

# Kit kilidi (.agents/kit.lock.json, ADR 0016): init ve sync sonrası projedeki kit dosyaları
# bu kitin baytlarıyla aynıdır; kilit bu anı kayda alır. Node yoksa yazılmaz, söylenir.
function Write-KitLock([string]$KitRoot, [string]$Target) {
    if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
        Write-Host '[kilit]  node yok — .agents/kit.lock.json yazılmadı; yükseltme dosya kökenini bilemez.' -ForegroundColor Yellow
        return
    }
    $out = & node (Join-Path $KitRoot 'scripts/kit.mjs') lock --project $Target 2>&1 | ForEach-Object { "$_" }
    if ($LASTEXITCODE -eq 0) { Write-Host '[kilit]  .agents/kit.lock.json yazıldı' -ForegroundColor DarkGray }
    else {
        Write-Host '[kilit]  .agents/kit.lock.json yazılmadı:' -ForegroundColor Yellow
        $out | Select-Object -First 8 | ForEach-Object { Write-Host ('  ' + $_) -ForegroundColor Yellow }
    }
    $global:LASTEXITCODE = 0
}

function Get-LiteSeedFiles {
    $seed = (Get-KitPayload).lite.seed
    $map = [ordered]@{}
    foreach ($p in $seed.PSObject.Properties) { $map[$p.Name] = [string]$p.Value }
    return $map
}

# Tek kaynak, iki profil: kit metinlerinde yalnız full profilde var olan dosya/komutları anlatan bölüm
#   <!-- @profile:full --> ... <!-- @end-profile -->
# arasına yazılır; lite kopyada bu bölüm çıkarılır (ajan lite projede olmayan dosyaya yönlenmesin).
function Get-LiteFileBytes([string]$Source) {
    $bytes = [System.IO.File]::ReadAllBytes($Source)
    if ([System.IO.Path]::GetExtension($Source) -ne '.md') { return , $bytes }
    $text = [System.Text.Encoding]::UTF8.GetString($bytes)
    if (-not $text.Contains('<!-- @profile:full -->')) { return , $bytes }
    $text = [regex]::Replace($text, '(?ms)^[ \t]*<!-- @profile:full -->[ \t]*\r?\n.*?^[ \t]*<!-- @end-profile -->[ \t]*(\r?\n|\z)', '')
    return , ([System.Text.UTF8Encoding]::new($false)).GetBytes($text)
}

function Copy-LiteKitFile([string]$Source, [string]$Target) {
    $parent = Split-Path -Parent $Target
    if (-not (Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
    [System.IO.File]::WriteAllBytes($Target, (Get-LiteFileBytes $Source))
}

function Test-SameLiteFile([string]$Source, [string]$Target) {
    if (-not (Test-Path -LiteralPath $Target)) { return $false }
    $a = Get-LiteFileBytes $Source
    $b = [System.IO.File]::ReadAllBytes($Target)
    if ($a.Length -ne $b.Length) { return $false }
    for ($i = 0; $i -lt $a.Length; $i++) { if ($a[$i] -ne $b[$i]) { return $false } }
    return $true
}

<#
    Kalıcı init kaydı: agent.config.json
    Bu dosya "bu klasörü hangi fabrika, hangi sürümle, hangi şablonlarla üretti" sorusunun
    tek cevabıdır. Yeniden init'te initializedAt korunur, history'ye satır eklenir.
#>
function Write-Manifest {
    param(
        [string]$Path,
        [string]$Kind,
        [string]$Name,
        [string]$Slug,
        [string]$KitVersion,
        [string[]]$Templates = @(),
        [string]$Answers = '',
        [string[]]$Outputs = @(),
        [string]$Action = 'init',
        [string]$Profile = '',
        [string]$Stack = '',
        [string]$SourceKit = ''
    )

    $existing = $null
    if (Test-Path -LiteralPath $Path) {
        $existing = [System.IO.File]::ReadAllText($Path, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
    }

    $history = @()
    foreach ($h in @($existing.history)) { if ($h) { $history += $h } }
    $now = (Get-Date).ToString('s')
    $history += [PSCustomObject][ordered]@{ at = $now; action = $Action; kitVersion = $KitVersion }

    $initialized = $now
    if ($existing -and $existing.initializedAt) { $initialized = [string]$existing.initializedAt }
    $answersValue = $Answers
    if ([string]::IsNullOrWhiteSpace($answersValue) -and $existing) { $answersValue = [string]$existing.answers }

    $m = [ordered]@{
        schema        = 1
        kind          = $Kind
        name          = $Name
        slug          = $Slug
        kitVersion    = $KitVersion
        initializedAt = $initialized
        updatedAt     = $now
        answers       = $answersValue
        templates     = @($Templates)
        outputs       = @($Outputs)
        history       = @($history | Select-Object -Last 20)
    }
    if (-not [string]::IsNullOrWhiteSpace($Profile)) { $m['profile'] = $Profile }
    elseif ($existing -and $existing.PSObject.Properties['profile']) { $m['profile'] = [string]$existing.profile }
    if (-not [string]::IsNullOrWhiteSpace($Stack)) { $m['stack'] = $Stack }
    elseif ($existing -and $existing.PSObject.Properties['stack']) { $m['stack'] = [string]$existing.stack }
    if (-not [string]::IsNullOrWhiteSpace($SourceKit)) { $m['sourceKit'] = $SourceKit }
    elseif ($existing -and $existing.PSObject.Properties['sourceKit']) { $m['sourceKit'] = [string]$existing.sourceKit }

    [System.IO.File]::WriteAllText($Path, ($m | ConvertTo-Json -Depth 6), (New-Object System.Text.UTF8Encoding($false)))
}

# Proje kökünde ajanın önce okuyacağı işaret dosyası (PROJE.md).
# Tek kaynak: new-project.ps1 ve init-project.ps1 buradan yazar; metin iki yerde tutulmaz.
function Write-ProjectNote {
    param(
        [string]$Path,
        [string]$Name,
        [string]$Slug
    )

    $today = (Get-Date).ToString('yyyy-MM-dd')
    $template = @'
<!-- proje: {{SLUG}} | türetim: {{DATE}} | kaynak kit: agent-env-setup -->
# {{NAME}}

Bu proje `agent-env-setup` kittinden türetildi. Ajanlar için giriş sözleşmesi: [AGENTS.md](AGENTS.md).

## İlk üç adım

1. `CONTEXT.md` → "Şu an neredeyiz" bölümünü bu projeye göre düzelt.
2. `.\scripts\ask.ps1 -Schema prd` → soruları yanıtla, sonra `.\scripts\fill.ps1 -Schema prd`.
3. `.\scripts\verify.ps1` → 0 FAIL gör.

## Bu projede kit ile aynı olan

- `.agents/` (kurallar, personalar, şemalar)
- `templates/` (anchor'lı şablonlar)
- `scripts/` (ask, fill, verify, new-project)

Kit tarafında bir düzeltme yaparsan **önce kit kökünde** yap; sonra bu projeye taşı.
'@
    $note = $template.Replace('{{SLUG}}', $Slug).Replace('{{DATE}}', $today).Replace('{{NAME}}', $Name)
    [System.IO.File]::WriteAllText((Join-Path $Path 'PROJE.md'), $note, (New-Object System.Text.UTF8Encoding($false)))
}

# Bir dosyadaki anchor bloğuna satır ekler (varsa tekrar eklemez).
function Add-LineToBlock {
    param(
        [string]$File,
        [string]$Key,
        [string]$Line,
        [string]$Marker
    )

    if (-not (Test-Path -LiteralPath $File)) { return $false }
    $text = [System.IO.File]::ReadAllText($File, [System.Text.Encoding]::UTF8)
    if ($text.Contains($Marker)) { return $false }

    $tagOpen = '<!-- @id:'
    $pos = 0
    while ($true) {
        $i = $text.IndexOf($tagOpen, $pos, [StringComparison]::Ordinal)
        if ($i -lt 0) { return $false }
        $keyStart = $i + $tagOpen.Length
        $j = $keyStart
        while ($j -lt $text.Length) {
            $ch = $text[$j]
            if ([char]::IsWhiteSpace($ch) -or $ch -eq '>' -or $ch -eq '-') { break }
            $j++
        }
        if ($text.Substring($keyStart, $j - $keyStart) -ne $Key) { $pos = $keyStart; continue }

        $openEnd = $text.IndexOf('-->', $j, [StringComparison]::Ordinal)
        if ($openEnd -lt 0) { return $false }
        $endIdx = $text.IndexOf('<!-- @end -->', $openEnd, [StringComparison]::Ordinal)
        if ($endIdx -lt 0) { return $false }

        $updated = $text.Substring(0, $endIdx) + $Line + "`r`n" + $text.Substring($endIdx)
        [System.IO.File]::WriteAllText($File, $updated, (New-Object System.Text.UTF8Encoding($false)))
        return $true
    }
}


function Open-ProjectCoordinationLock([string]$Root) {
    $key = [System.IO.Path]::GetFullPath($Root)
    if ([System.IO.Path]::DirectorySeparatorChar -eq '\') { $key = $key.ToUpperInvariant() }
    $hash = [System.Security.Cryptography.SHA256]::Create()
    try { $name = 'agent-kit-' + [BitConverter]::ToString($hash.ComputeHash([Text.Encoding]::UTF8.GetBytes($key))) }
    finally { $hash.Dispose() }

    $mutex = New-Object System.Threading.Mutex($false, $name)
    try {
        try { $acquired = $mutex.WaitOne([TimeSpan]::FromSeconds(30)) }
        catch [System.Threading.AbandonedMutexException] { $acquired = $true }
        if (-not $acquired) { throw 'Oturum kaydı meşgul. İşlemi yeniden deneyin.' }
        return $mutex
    } catch {
        $mutex.Dispose()
        throw
    }
}

function Read-ProjectSessions([string]$Root) {
    $path = Join-Path $Root '.agents/sessions.json'
    if (-not (Test-Path -LiteralPath $path)) { return }
    $state = [IO.File]::ReadAllText($path, [Text.Encoding]::UTF8) | ConvertFrom-Json
    if (-not $state -or $state.schema -ne 1 -or -not $state.PSObject.Properties['sessions']) {
        throw "Oturum kaydı okunamadı: $path"
    }
    $state.sessions | Where-Object { $_ }
}

function Write-AtomicProjectText([string]$Path, [string]$Text) {
    $temp = $Path + '.' + [guid]::NewGuid().ToString('N') + '.tmp'
    try {
        [IO.File]::WriteAllText($temp, $Text, (New-Object Text.UTF8Encoding($false)))
        if ([IO.File]::Exists($Path)) { [IO.File]::Replace($temp, $Path, [NullString]::Value) }
        else { [IO.File]::Move($temp, $Path) }
    } finally {
        if ([IO.File]::Exists($temp)) { [IO.File]::Delete($temp) }
    }
}

function Test-SessionPathWithin([string]$Path, [string]$Scope) {
    $comparison = if ([IO.Path]::DirectorySeparatorChar -eq '\') {
        [StringComparison]::OrdinalIgnoreCase
    } else { [StringComparison]::Ordinal }
    return ($Scope -eq '*' -or $Path.Equals($Scope, $comparison) -or $Path.StartsWith($Scope + '/', $comparison))
}

function Initialize-ProjectCoordination([string]$Root, [string]$SourceRoot) {
    $ignorePath = Join-Path $Root '.gitignore'
    $ignoreLines = if (Test-Path -LiteralPath $ignorePath) { [IO.File]::ReadAllLines($ignorePath) }
    $ignored = @('.agents/sessions.json', '.agents/sessions.json.*.tmp', '.agents/logs/sessions.jsonl', '.agents/kit-alignment.json.*.tmp', '/.devin/developer.local.json', '/.devin/developer.local.json.*.tmp')
    if ('.zwork/' -notin $ignoreLines) { $ignored += '/.zwork/workflow-runs/' }
    $missing = @($ignored | Where-Object { $_ -notin $ignoreLines })
    if ($missing.Count -gt 0) {
        [IO.File]::AppendAllText($ignorePath, [Environment]::NewLine + ($missing -join [Environment]::NewLine) + [Environment]::NewLine, (New-Object Text.UTF8Encoding($false)))
    }

    if ($SourceRoot) { Initialize-LocalDeveloperProfile $SourceRoot $Root }

    $path = Join-Path $Root 'AGENTS.md'
    if (-not (Test-Path -LiteralPath $path)) { return }
    $body = [IO.File]::ReadAllText($path, [Text.Encoding]::UTF8)
    if ($body -match '\.agents[/\\]workflows[/\\]orchestration\.md') { return }
    $newline = if ($body.Contains("`r`n")) { "`r`n" } else { "`n" }
    $pointer = 'İşe başlamadan ve devir alırken [orkestrasyon kurallarını](.agents/workflows/orchestration.md) oku. Araç keşfi, betik yeniden kullanımı, oturum ve devir adımlarını uygula.'
    [IO.File]::AppendAllText($path, $newline + $pointer + $newline, (New-Object Text.UTF8Encoding($false)))
}


function Test-LocalKitFile([string]$RelativePath) {
    return (($RelativePath -replace '\\', '/') -cmatch [string](Get-KitPayload).local)
}

function Copy-KitDirectory([string]$SourceRoot, [string]$TargetRoot, [string]$Directory) {
    $source = Join-Path $SourceRoot $Directory
    if (-not (Test-Path -LiteralPath $source)) { return }
    if ($Directory -ne '.agents') {
        Copy-Item -LiteralPath $source -Destination $TargetRoot -Recurse -Force
        return
    }

    $entries = Get-ChildItem -LiteralPath $source -Force | Where-Object { -not ($_.Attributes -band [IO.FileAttributes]::ReparsePoint) }
    $files = foreach ($entry in $entries) {
        if ($entry.PSIsContainer) { Get-ChildItem -LiteralPath $entry.FullName -Recurse -File -Force }
        else { $entry }
    }
    foreach ($item in $files) {
        $relative = $item.FullName.Substring($SourceRoot.Length + 1)
        $target = Join-Path $TargetRoot $relative
        if ((Test-LocalKitFile $relative) -and
            (($relative -replace '\\', '/') -ne '.agents/claims.md' -or (Test-Path -LiteralPath $target))) { continue }
        $parent = Split-Path -Parent $target
        New-Item -ItemType Directory -Path $parent -Force | Out-Null
        Copy-Item -LiteralPath $item.FullName -Destination $target -Force
    }
}


function Get-KitPendingPaths([string]$Root) {
    if (-not (Get-Command git -ErrorAction SilentlyContinue)) { return $null }
    try { $prefix = [string](& git -C $Root rev-parse --show-prefix 2>$null) }
    catch { return $null }
    if ($LASTEXITCODE -ne 0) { return $null }

    $output = & git -C $Root status --porcelain=v1 -z --no-renames --untracked-files=all -- .
    if ($LASTEXITCODE -ne 0) { throw "Git durumu okunamadı: $Root" }
    $paths = @{}
    foreach ($entry in (($output -join "`n") -split [char]0)) {
        if ($entry.Length -le 3) { continue }
        $path = $entry.Substring(3)
        if ($path.StartsWith($prefix, [StringComparison]::Ordinal)) {
            $paths[$path.Substring($prefix.Length)] = $true
        }
    }
    return $paths
}

function Get-KitAlignmentBaseline([string]$Source, [string]$Target, [string]$Profile) {
    $relative = if ($Profile -eq 'lite') {
        Get-LiteKitFiles
    } else {
        foreach ($directory in Get-KitOwnedDirs) {
            $dir = Join-Path $Source $directory
            if (Test-Path -LiteralPath $dir) {
                Get-ChildItem -LiteralPath $dir -Recurse -File -Force | ForEach-Object {
                    $_.FullName.Substring($Source.Length + 1) -replace '\\', '/'
                }
            }
        }
    }
    $paths = @($relative | Where-Object { -not (Test-LocalKitFile $_) }) + @(
        '.gitignore', 'AGENTS.md', 'INDEX.md', 'agent.config.json', 'CONTEXT.md', 'CHANGELOG.md',
        'docs/handoff.md', 'docs/adr/README.md', '.agents/claims.md', '.agents/adapters/README.md',
        '.agents/user-profile.md', '.agents/logs/README.md', '.agents/rules/audit.rules',
        '.agents/project-workflow.json', 'teams/project-delivery/TEAM.md'
    )
    $hashes = @{}
    foreach ($path in ($paths | Sort-Object -Unique)) {
        $file = Join-Path $Target $path
        $hashes[$path] = if (Test-Path -LiteralPath $file -PathType Leaf) {
            (Get-FileHash -LiteralPath $file).Hash
        } else { '' }
    }
    return @{ hashes = $hashes; pending = Get-KitPendingPaths $Target; sourceFiles = @($relative) }
}

function Write-KitAlignmentNote([string]$Source, [string]$Target, $Baseline) {
    $note = Join-Path $Target '.agents/kit-alignment.json'
    $pending = Get-KitPendingPaths $Target
    $files = @{}
    if (Test-Path -LiteralPath $note) {
        $previous = [IO.File]::ReadAllText($note, [Text.Encoding]::UTF8) | ConvertFrom-Json
        if ($previous.schema -ne 1) { throw "Hizalama kaydı şeması tanınmıyor: $note" }
        foreach ($entry in $previous.files) {
            if ($null -eq $pending -or $pending.ContainsKey($entry.path)) { $files[$entry.path] = $entry }
        }
    }
    foreach ($path in $Baseline.hashes.Keys) {
        if ($null -ne $pending -and -not $pending.ContainsKey($path)) { continue }
        $file = Join-Path $Target $path
        if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { continue }
        $hash = (Get-FileHash -LiteralPath $file).Hash
        $before = $Baseline.hashes[$path]
        $prior = $files[$path]
        $sourceFile = Join-Path $Source $path
        $adopted = ($null -ne $pending -and $path -in $Baseline.sourceFiles -and
            (Test-Path -LiteralPath $sourceFile -PathType Leaf) -and $hash -eq (Get-FileHash -LiteralPath $sourceFile).Hash)
        $pendingProjectFile = ($null -ne $pending -and $path -in @('AGENTS.md', 'INDEX.md', '.gitignore') -and
            [IO.File]::ReadAllText($file, [Text.Encoding]::UTF8) -match 'orchestration\.md|\bINDEX\b|\.agents/sessions\.json')
        if ($hash -eq $before -and -not $prior -and -not $adopted -and -not $pendingProjectFile) { continue }

        $review = if ($prior) { $prior.reviewRequired -or $prior.sha256 -ne $before }
        else { [bool]($before -and $Baseline.pending -and $Baseline.pending.ContainsKey($path) -and ($hash -ne $before -or $pendingProjectFile)) }
        $files[$path] = [ordered]@{ path = $path; sha256 = $hash; reviewRequired = [bool]$review }
    }
    if ($files.Count -eq 0) { return }
    $record = [ordered]@{
        schema = 1
        source = 'agent-env-setup'
        kitVersion = Get-KitVersion $Target
        files = @($files.Keys | Sort-Object | ForEach-Object { $files[$_] })
    }
    $text = ($record | ConvertTo-Json -Depth 5) + [Environment]::NewLine
    if ((Test-Path -LiteralPath $note) -and [IO.File]::ReadAllText($note, [Text.Encoding]::UTF8) -eq $text) { return }
    Write-AtomicProjectText $note $text
    Write-Host '[kit] hizalama kaydı: .agents/kit-alignment.json' -ForegroundColor DarkGray
}


function Read-ProjectPathList([string]$Path) {
    $absolute = (Resolve-Path -LiteralPath $Path).Path
    $paths = @([IO.File]::ReadAllLines($absolute, [Text.Encoding]::UTF8) | Where-Object { -not [string]::IsNullOrWhiteSpace($_) })
    if ($paths.Count -eq 0) { throw 'Yol listesi boş. UTF-8 dosyasına her satırda bir yol yazın.' }
    $paths
}

function Protect-SessionRecord($Record) {
    $fields = @('summary', 'next', 'verification') | Where-Object { $Record.PSObject.Properties[$_] }
    $value = '(?<value>"[^"\r\n]+"|''[^''\r\n]+''|[^\s,;()]+)'
    $patterns = @(
        '(?i)\b(?:password|passwd|passphrase|pwd|secret|token|api[ _-]?key|parola|şifre|sifre|parolası|şifresi|sifresi)\s*[:=]\s*' + $value
        '(?i)\b(?:parolası|şifresi|sifresi)\s+' + $value
        '(?i)\bAuthorization\s*:\s*(?:Bearer|Basic)\s+' + $value
        '(?i)\b[a-z][a-z0-9+.-]*://[^\s:/@]+:(?<value>[^\s/@]+)@'
        '(?i)\bWIFI:[^\r\n]*?;P:(?<value>[^;\r\n]+);'
    )
    $secrets = foreach ($field in $fields) {
        foreach ($pattern in $patterns) {
            foreach ($match in [regex]::Matches([string]$Record.$field, $pattern)) {
                $secret = $match.Groups['value'].Value.Trim([char]34, [char]39)
                if (-not [string]::IsNullOrWhiteSpace($secret) -and $secret -notmatch '^(?:\[gizlendi\]|\*+|\$env:[\w]+|\$\{[\w]+\}|<[^>]*>)$') { $secret }
            }
        }
    }
    $changed = $false
    $unique = @($secrets | Sort-Object -Unique -CaseSensitive | Sort-Object Length -Descending)
    if ($unique.Count -eq 0) { return $false }
    $alternatives = '\[gizlendi\]|' + (($unique | ForEach-Object { [regex]::Escape($_) }) -join '|')
    foreach ($field in $fields) {
        $before = [string]$Record.$field
        $after = [regex]::Replace($before, $alternatives, '[gizlendi]')
        if ($after -cne $before) {
            $Record.$field = $after
            $changed = $true
        }
    }
    return $changed
}


function Initialize-LocalDeveloperProfile([string]$SourceRoot, [string]$TargetRoot) {
    $relative = '.devin/developer.local.json'
    $source = Join-Path $SourceRoot $relative
    $target = Join-Path $TargetRoot $relative
    if (-not (Test-Path -LiteralPath $source -PathType Leaf) -or (Test-Path -LiteralPath $target)) { return }

    $directory = Split-Path -Parent $target
    if ((Test-Path -LiteralPath $directory) -and
        ((Get-Item -LiteralPath $directory -Force).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw 'Yerel geliştirici profili yönlendirilmiş klasöre yazılamaz.'
    }

    if (Get-Command git -ErrorAction SilentlyContinue) {
        $insideRepo = $false
        try { $insideRepo = (& git -C $TargetRoot rev-parse --is-inside-work-tree 2>$null) -eq 'true' }
        catch {}
        if ($insideRepo) {
            & git -C $TargetRoot check-ignore --quiet -- $relative
            if ($LASTEXITCODE -ne 0) { throw "Yerel geliştirici profili Git dışında olmalı: $relative" }
        }
    }

    New-Item -ItemType Directory -Path $directory -Force | Out-Null
    $reference = [ordered]@{ schema = 1; profilePath = $source }
    Write-AtomicProjectText $target (($reference | ConvertTo-Json) + [Environment]::NewLine)
}

function Get-ProjectProfile([string]$TargetRoot) {
    $empty = [PSCustomObject][ordered]@{
        primaryStack   = 'generic'
        stacks         = @()
        projectKind    = 'generic'
        isMonorepo     = $false
        topDirs        = @()
        verifyCommands = @()
        hasMkDocs      = $false
        manifests      = @()
    }
    if ([string]::IsNullOrWhiteSpace($TargetRoot) -or -not (Test-Path -LiteralPath $TargetRoot -PathType Container)) {
        return $empty
    }
    $resolvedRoot = (Resolve-Path -LiteralPath $TargetRoot).Path
    $skipDirs = @(
        '.git', 'node_modules', 'target', 'dist', 'site', '.venv', 'venv', '__pycache__',
        'bin', 'obj', '.zwork', '.qoder', 'worktrees', 'samples', '.agents', 'scripts',
        'teams', 'docs', 'templates', 'skills', 'designer', '.githooks', '.answers'
    )

    $topDirs = @(
        Get-ChildItem -LiteralPath $resolvedRoot -Directory -ErrorAction SilentlyContinue |
            Where-Object { ($_.Name -notin $skipDirs) -and (-not $_.Name.StartsWith('.')) } |
            Sort-Object Name |
            Select-Object -First 10 |
            ForEach-Object { $_.Name }
    )

    # Iterative depth 0..3 directory walk
    $scanDirs = @([PSCustomObject]@{ FullPath = $resolvedRoot; RelPath = ''; Depth = 0 })
    $queue = New-Object System.Collections.Generic.Queue[object]
    $queue.Enqueue($scanDirs[0])
    while ($queue.Count -gt 0) {
        $cur = $queue.Dequeue()
        if ($cur.Depth -ge 3) { continue }
        foreach ($sub in @(Get-ChildItem -LiteralPath $cur.FullPath -Directory -ErrorAction SilentlyContinue)) {
            if ($sub.Name -in $skipDirs -or $sub.Name.StartsWith('.')) { continue }
            $rel = if ($cur.RelPath) { "$($cur.RelPath)/$($sub.Name)" } else { $sub.Name }
            $item = [PSCustomObject]@{ FullPath = $sub.FullName; RelPath = $rel; Depth = ($cur.Depth + 1) }
            $scanDirs += $item
            $queue.Enqueue($item)
        }
    }

    $stackOrder = @('rust', 'delphi', 'ts', 'py', 'go', 'dotnet')
    $foundStacks = New-Object System.Collections.Generic.HashSet[string]([StringComparer]::OrdinalIgnoreCase)
    $rootStacks = New-Object System.Collections.Generic.HashSet[string]([StringComparer]::OrdinalIgnoreCase)
    $manifests = New-Object System.Collections.Generic.List[string]

    $cargoPaths = New-Object System.Collections.Generic.List[string]
    $pkgPaths = New-Object System.Collections.Generic.List[string]
    $pyPaths = New-Object System.Collections.Generic.List[string]
    $delphiPaths = New-Object System.Collections.Generic.List[string]
    $goPaths = New-Object System.Collections.Generic.List[string]
    $dotnetPaths = New-Object System.Collections.Generic.List[string]

    $hasTauri = $false
    $hasWebFiles = $false
    $hasInfraFiles = $false
    $hasMcpSignal = (Split-Path -Leaf $resolvedRoot) -cmatch '(?i)mcp'
    if (Test-Path -LiteralPath (Join-Path $resolvedRoot 'mcp')) { $hasMcpSignal = $true }
    $hasMkDocs = Test-Path -LiteralPath (Join-Path $resolvedRoot 'mkdocs.yml') -PathType Leaf

    foreach ($d in $scanDirs) {
        $dirLeaf = Split-Path -Leaf $d.FullPath
        if ($dirLeaf -eq 'src-tauri') { $hasTauri = $true }
        if ($dirLeaf -in @('webui', 'frontend')) { $hasWebFiles = $true }
        if ($dirLeaf -in @('backups', 'nas-recovery', 'ansible', 'terraform')) { $hasInfraFiles = $true }

        foreach ($f in @(Get-ChildItem -LiteralPath $d.FullPath -File -ErrorAction SilentlyContinue)) {
            $fn = $f.Name
            $relF = if ($d.RelPath) { "$($d.RelPath)/$fn" } else { $fn }
            if ($fn -eq 'Cargo.toml') {
                [void]$foundStacks.Add('rust'); if ($d.Depth -eq 0) { [void]$rootStacks.Add('rust') }
                [void]$cargoPaths.Add($relF); [void]$manifests.Add($relF)
            }
            elseif ($fn -cmatch '\.(groupproj|dproj|dpr)$') {
                [void]$foundStacks.Add('delphi'); if ($d.Depth -eq 0) { [void]$rootStacks.Add('delphi') }
                [void]$delphiPaths.Add($relF); [void]$manifests.Add($relF)
            }
            elseif ($fn -eq 'package.json') {
                [void]$foundStacks.Add('ts'); if ($d.Depth -eq 0) { [void]$rootStacks.Add('ts') }
                [void]$pkgPaths.Add($relF); [void]$manifests.Add($relF)
            }
            elseif ($fn -in @('pyproject.toml', 'requirements.txt', 'setup.py')) {
                [void]$foundStacks.Add('py'); if ($d.Depth -eq 0) { [void]$rootStacks.Add('py') }
                [void]$pyPaths.Add($relF); [void]$manifests.Add($relF)
            }
            elseif ($fn -eq 'go.mod') {
                [void]$foundStacks.Add('go'); if ($d.Depth -eq 0) { [void]$rootStacks.Add('go') }
                [void]$goPaths.Add($relF); [void]$manifests.Add($relF)
            }
            elseif ($fn -cmatch '\.(sln|csproj)$') {
                [void]$foundStacks.Add('dotnet'); if ($d.Depth -eq 0) { [void]$rootStacks.Add('dotnet') }
                [void]$dotnetPaths.Add($relF); [void]$manifests.Add($relF)
            }
            elseif ($fn -eq 'tauri.conf.json') { $hasTauri = $true }
            elseif ($fn -cmatch '^(next\.config\.|vite\.config\.)' -or ($d.Depth -eq 0 -and $fn -eq 'index.html')) { $hasWebFiles = $true }
            elseif ($fn -in @('docker-compose.yml', 'docker-compose.yaml') -or ($fn -cmatch '^OPNsense.*\.md$')) { $hasInfraFiles = $true }
        }
    }

    $stacks = @($stackOrder | Where-Object { $foundStacks.Contains($_) })
    $primaryStack = 'generic'
    foreach ($st in $stackOrder) {
        if ($rootStacks.Contains($st)) { $primaryStack = $st; break }
    }
    if ($primaryStack -eq 'generic' -and $stacks.Count -gt 0) {
        $primaryStack = $stacks[0]
    }

    # Check Cargo workspace & MCP signals in root manifests
    $hasCargoWorkspace = $false
    if ($cargoPaths.Contains('Cargo.toml')) {
        try {
            $cargoTxt = [System.IO.File]::ReadAllText((Join-Path $resolvedRoot 'Cargo.toml'), [System.Text.Encoding]::UTF8)
            if ($cargoTxt -cmatch '\[workspace\]') { $hasCargoWorkspace = $true }
            if ($cargoTxt -cmatch '(?i)(rmcp|modelcontextprotocol|\bmcp\b)') { $hasMcpSignal = $true }
        } catch {}
    }
    if ($pkgPaths.Contains('package.json')) {
        try {
            $pkgTxt = [System.IO.File]::ReadAllText((Join-Path $resolvedRoot 'package.json'), [System.Text.Encoding]::UTF8)
            if ($pkgTxt -cmatch '(?i)(modelcontextprotocol|\bmcp\b)') { $hasMcpSignal = $true }
        } catch {}
    }
    if ($pyPaths.Contains('pyproject.toml')) {
        try {
            $pyTxt = [System.IO.File]::ReadAllText((Join-Path $resolvedRoot 'pyproject.toml'), [System.Text.Encoding]::UTF8)
            if ($pyTxt -cmatch '(?i)(fastmcp|\bmcp\b)') { $hasMcpSignal = $true }
        } catch {}
    }

    $subManifestDirs = @($manifests | Where-Object { $_ -like '*/*' } | ForEach-Object { Split-Path -Parent $_ } | Select-Object -Unique)
    $isMonorepo = ($stacks.Count -ge 2) -or $hasCargoWorkspace -or ($subManifestDirs.Count -ge 2)

    $projectKind = 'generic'
    if ($hasTauri) { $projectKind = 'desktop-tauri' }
    elseif ('delphi' -in $stacks) { $projectKind = 'desktop-delphi' }
    elseif ($hasMcpSignal) { $projectKind = 'mcp-server' }
    elseif ($isMonorepo) { $projectKind = 'monorepo' }
    elseif ($hasWebFiles) { $projectKind = 'web-app' }
    elseif ($stacks.Count -eq 0 -and $hasInfraFiles) { $projectKind = 'ops-infra' }
    elseif ($stacks.Count -gt 0) { $projectKind = 'service-cli' }

    # Derive real verify commands
    $cmdList = New-Object System.Collections.Generic.List[string]
    function Add-VerifyCmd([string]$c) {
        if (-not [string]::IsNullOrWhiteSpace($c) -and -not $cmdList.Contains($c)) { [void]$cmdList.Add($c) }
    }

    if ($cargoPaths.Contains('Cargo.toml')) {
        Add-VerifyCmd 'cargo test'
        Add-VerifyCmd 'cargo clippy --all-targets -- -D warnings'
        Add-VerifyCmd 'cargo fmt --check'
    } elseif ($cargoPaths.Count -gt 0) {
        foreach ($cp in ($cargoPaths | Select-Object -First 2)) {
            Add-VerifyCmd ("cargo test --manifest-path $cp")
        }
    }

    if ($pkgPaths.Count -gt 0) {
        $targetPkg = if ($pkgPaths.Contains('package.json')) { 'package.json' } else { $pkgPaths[0] }
        $pkgDir = Split-Path -Parent $targetPkg
        $prefixArg = if ($pkgDir) { "--prefix $($pkgDir -replace '\\','/') " } else { '' }
        try {
            $pkgObj = [System.IO.File]::ReadAllText((Join-Path $resolvedRoot ($targetPkg -replace '/', [IO.Path]::DirectorySeparatorChar)), [System.Text.Encoding]::UTF8) | ConvertFrom-Json
            if ($pkgObj -and $pkgObj.scripts) {
                $scriptProps = @($pkgObj.scripts.PSObject.Properties)
                $sNames = @($scriptProps | ForEach-Object { $_.Name })
                if ('check' -in $sNames) { Add-VerifyCmd ("npm ${prefixArg}run check") }
                if ('test' -in $sNames) {
                    $tVal = [string]($scriptProps | Where-Object { $_.Name -eq 'test' } | Select-Object -First 1).Value
                    if ($tVal -notmatch 'no test specified') { Add-VerifyCmd ("npm ${prefixArg}test") }
                }
                if ('build' -in $sNames) { Add-VerifyCmd ("npm ${prefixArg}run build") }
                if ('lint' -in $sNames) { Add-VerifyCmd ("npm ${prefixArg}run lint") }
            }
        } catch {}
    }

    if ($pyPaths.Count -gt 0) {
        $pyContent = ''
        if ($pyPaths.Contains('pyproject.toml')) {
            try { $pyContent = [System.IO.File]::ReadAllText((Join-Path $resolvedRoot 'pyproject.toml'), [System.Text.Encoding]::UTF8) } catch {}
        }
        if ((Test-Path -LiteralPath (Join-Path $resolvedRoot 'tests')) -or ($pyContent -cmatch '(?i)pytest')) {
            Add-VerifyCmd 'pytest'
        }
        if (($pyContent -cmatch '(?i)ruff') -or ($primaryStack -eq 'py')) {
            Add-VerifyCmd 'ruff check .'
        }
    }

    if ($delphiPaths.Count -gt 0) {
        $firstDelphi = @($delphiPaths | Where-Object { $_ -cmatch '\.groupproj$' } | Select-Object -First 1)
        if ($firstDelphi.Count -eq 0) { $firstDelphi = @($delphiPaths | Select-Object -First 1) }
        Add-VerifyCmd ("# Delphi build: " + $firstDelphi[0])
    }

    if ($goPaths.Count -gt 0) {
        Add-VerifyCmd 'go test ./...'
        Add-VerifyCmd 'go vet ./...'
    }

    if ($dotnetPaths.Count -gt 0) {
        Add-VerifyCmd 'dotnet test'
        Add-VerifyCmd 'dotnet build'
    }

    if ($hasMkDocs) {
        Add-VerifyCmd '.\scripts\docs-site.ps1 -Action Build'
    }

    return [PSCustomObject][ordered]@{
        primaryStack   = $primaryStack
        stacks         = @($stacks)
        projectKind    = $projectKind
        isMonorepo     = [bool]$isMonorepo
        topDirs        = @($topDirs)
        verifyCommands = @($cmdList)
        hasMkDocs      = [bool]$hasMkDocs
        manifests      = @($manifests)
    }
}
