# init-project.ps1 — Evrensel iskeleti o projeye özel doldurur (lite veya full profil).
# Kullanım:
#   .\scripts\init-project.ps1 -Name "Sipariş Servisi" -Path D:\projects\siparis-servisi -Profile lite -Stack rust -InitGit
#   .\scripts\init-project.ps1 -Name "Sipariş Servisi" -Profile full -NonInteractive
# Varsayılan profil lite. Yeni lite proje Node varsa node scripts/kit.mjs init ile kurulur (ADR 0015/0016);
# mevcut proje (agent.config.json var), -RecordAlignment ve -Legacy PowerShell yolunda kalır.
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$Name,

    [string]$Path,

    [string]$Answers,

    [ValidateSet('full', 'lite')]
    [string]$Profile = 'lite',

    [ValidateSet('auto', 'generic', 'rust', 'ts', 'py', 'delphi', 'go', 'dotnet')]
    [string]$Stack = 'auto',

    [switch]$InitGit,

    [switch]$NonInteractive,

    [switch]$Force,

    [switch]$WithDocs,
    [switch]$RecordAlignment,

    # Node'a devretmeden PowerShell uygulamasıyla kur (tests/init-parity.ps1 karşılaştırması için).
    [switch]$Legacy
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '_lib.ps1')

$root = Split-Path -Parent $PSScriptRoot
$slug = ConvertTo-Slug $Name
if ([string]::IsNullOrWhiteSpace($slug)) { throw "Proje adı boş olamaz: '$Name'" }

# Bu script kit kökünden çalışır.
$rootCard = Join-Path $root 'agent.config.json'
if (Test-Path -LiteralPath $rootCard) {
    $rootMeta = $null
    try { $rootMeta = [System.IO.File]::ReadAllText($rootCard, [System.Text.Encoding]::UTF8) | ConvertFrom-Json } catch { $rootMeta = $null }
    if ($rootMeta -and ([string]$rootMeta.kind -eq 'project')) {
        Write-Host ('init-project kit kökünden çalışır; bu klasör bir proje: ' + $root) -ForegroundColor Red
        Write-Host '  Proje tazelemesi için kit kökünde: .\scripts\sync-kit.ps1 -Only <proje>' -ForegroundColor Red
        exit 2
    }
}

# Hedef yol belirleme:
# - lite profilde varsayılan = kit dışı klasör ((Split-Path -Parent $root)\<slug>)
# - full profilde geriye uyumluluk için projects\<slug>
$defaultExternal = Join-Path (Split-Path -Parent $root) $slug
if (-not $Path) {
    if ($Profile -eq 'lite') {
        if (-not $NonInteractive) {
            $ansPath = Read-Host "Hedef proje klasörü (kit dışı önerilir) [$defaultExternal]"
            if ([string]::IsNullOrWhiteSpace($ansPath)) { $Path = $defaultExternal }
            else { $Path = Resolve-AbsPath $root $ansPath.Trim() }
        }
        else {
            $Path = $defaultExternal
        }
    }
    else {
        $Path = Join-Path $root ('projects/' + $slug)
        if (-not $NonInteractive) {
            Write-Host ('[NOT] -Path verilmediği için kit içi projects/ altına kuruluyor. Bağımsız proje için -Path "' + $defaultExternal + '" kullanın.') -ForegroundColor Yellow
        }
    }
}
else {
    $Path = Resolve-AbsPath $root $Path
}

# Yeni lite proje: tek uygulama Node'da (kit.mjs init aynı yük listesini ve şablonları okur).
if ($Profile -eq 'lite' -and -not $Legacy -and -not $RecordAlignment -and
    -not (Test-Path -LiteralPath (Join-Path $Path 'agent.config.json'))) {
    $nodeCmd = Get-Command node -ErrorAction SilentlyContinue
    if ($nodeCmd) {
        $nodeArgs = @((Join-Path $PSScriptRoot 'kit.mjs'), 'init', $Name, '--path', $Path, '--stack', $Stack)
        if ($InitGit) { $nodeArgs += '--git' }
        if ($Force) { $nodeArgs += '--force' }
        if ($WithDocs) { $nodeArgs += '--docs' }
        & $nodeCmd.Source @nodeArgs
        exit $LASTEXITCODE
    }
    Write-Host '[NOT] node yok; lite proje PowerShell uygulamasıyla kuruluyor.' -ForegroundColor Yellow
}

$projProfile = Get-ProjectProfile -TargetRoot $Path
if ($Stack -eq 'auto') {
    $Stack = $projProfile.primaryStack
}

Write-Host ('[proje]  ' + $Path) -ForegroundColor DarkGray
Write-Host ('[profil] ' + $Profile + ' · stack=' + $Stack + ' · tur=' + $projProfile.projectKind) -ForegroundColor DarkGray

$alignmentBefore = $null
if ($RecordAlignment -or (Test-Path -LiteralPath (Join-Path $Path 'agent.config.json'))) {
    $alignmentBefore = Get-KitAlignmentBaseline $root $Path $Profile
}

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Ensure-FileText([string]$TargetFile, [string]$Text, [switch]$Overwrite) {
    if ((-not (Test-Path -LiteralPath $TargetFile)) -or $Overwrite) {
        $parentDir = Split-Path -Parent $TargetFile
        if (-not (Test-Path -LiteralPath $parentDir)) { New-Item -ItemType Directory -Path $parentDir -Force | Out-Null }
        [System.IO.File]::WriteAllText($TargetFile, $Text, $utf8NoBom)
        return $true
    }
    return $false
}

function Ensure-GitHooks([string]$TargetRoot, [switch]$DoInit) {
    $gitDir = Join-Path $TargetRoot '.git'
    if ($DoInit -and (-not (Test-Path -LiteralPath $gitDir))) {
        & git -C $TargetRoot init -b master -q 2>$null
        Write-Host '[git]    git init -b master yapildi' -ForegroundColor DarkGray
    }
    if (Test-Path -LiteralPath $gitDir) {
        $customHooks = & git -C $TargetRoot config --get core.hooksPath 2>$null
        if ($LASTEXITCODE -eq 0 -and ![string]::IsNullOrWhiteSpace($customHooks)) {
            Write-Host '[git]    mevcut core.hooksPath korundu' -ForegroundColor DarkGray
            return
        }
        & git -C $TargetRoot config core.hooksPath .githooks 2>$null
        Write-Host '[git]    core.hooksPath = .githooks ayarlandı' -ForegroundColor DarkGray
    }
}

if ($Profile -eq 'lite') {
    if (-not (Test-Path -LiteralPath $Path)) {
        New-Item -ItemType Directory -Path $Path -Force | Out-Null
    }

    foreach ($dir in @('.agents', '.agents/rules', '.agents/workflows', '.agents/adapters', '.agents/logs', 'skills', '.githooks', 'scripts', 'docs', 'docs/adr')) {
        $p = Join-Path $Path $dir
        if (-not (Test-Path -LiteralPath $p)) { New-Item -ItemType Directory -Path $p -Force | Out-Null }
    }

    # Hafif kit dosyalarını kopyala (mevcut kodu/dokümanı ezmez)
    foreach ($lf in (Get-LiteKitFiles)) {
        $src = Join-Path $root $lf
        $dst = Join-Path $Path $lf
        if (Test-Path -LiteralPath $src) { Copy-LiteKitFile $src $dst }
    }

    # Adaptör dizini ve claims yalnız yoksa kopyalanır (mevcut proje kayıtları korunur)
    $seedFiles = Get-LiteSeedFiles
    foreach ($seedTarget in $seedFiles.Keys) {
        $src = Join-Path $root $seedFiles[$seedTarget]
        $dst = Join-Path $Path $seedTarget
        if ((Test-Path -LiteralPath $src) -and (-not (Test-Path -LiteralPath $dst))) {
            Copy-Item -LiteralPath $src -Destination $dst -Force
        }
    }

    # Metinler tek kaynaktan: scripts/lib/lite/*.tpl (node scripts/kit.mjs init aynı şablonları okur).
    $verifyCmds = if ($projProfile.verifyCommands.Count -gt 0) {
        ($projProfile.verifyCommands -join "`n")
    } else {
        switch ($Stack) {
            'rust'   { "cargo test`ncargo clippy --all-targets -- -D warnings`ncargo fmt --check" }
            'ts'     { "npm test`nnpm run build" }
            'py'     { "pytest`nruff check ." }
            'delphi' { '# Delphi proje dosyasi (.groupproj / .dproj) ile build ve DUnitX calistir' }
            'go'     { "go test ./...`ngo vet ./..." }
            'dotnet' { "dotnet test`ndotnet build" }
            default  { '# Projenin build / test komutlarini buraya ekle' }
        }
    }

    # Skill adları sözleşmeye yazılmaz: makineye özgüdür, başka makinede/bulutta yoksa ajan uydurur.
    # Seçim çalışma anında kit.mjs open ile, diskte gerçekten bulunan SKILL.md dosyalarından yapılır.
    $kind = [string]$projProfile.projectKind
    $tplVars = @{
        NAME          = $Name
        TODAY         = (Get-Date).ToString('yyyy-MM-dd')
        STACK         = $Stack
        STACK_DISPLAY = $(if ($projProfile.stacks.Count -gt 1) { $Stack + ' (' + ($projProfile.stacks -join ', ') + ')' } else { $Stack })
        KIND          = $kind
        TOP_DIRS_LINE = $(if ($projProfile.topDirs.Count -gt 0) { "`n- **Üst Dizinler:** " + ($projProfile.topDirs -join ', ') } else { '' })
        KIND_NOTE     = $(if ($projProfile.topDirs.Count -gt 0) { ' (tür: `' + $kind + '`, dizinler: ' + ($projProfile.topDirs -join ', ') + ')' } else { ' (tür: `' + $kind + '`)' })
        VERIFY_CMDS   = $verifyCmds
    }
    [void](Ensure-FileText -TargetFile (Join-Path $Path '.agents/rules/audit.rules') -Text (Get-LiteTemplate 'audit.rules.tpl' $tplVars))
    foreach ($pair in @(
        @('AGENTS.md', 'AGENTS.md.tpl'), @('CONTEXT.md', 'CONTEXT.md.tpl'), @('CHANGELOG.md', 'CHANGELOG.md.tpl'),
        @('docs/handoff.md', 'handoff.md.tpl'), @('docs/adr/README.md', 'adr-README.md.tpl'), @('.agents/logs/README.md', 'logs-README.md.tpl')
    )) {
        [void](Ensure-FileText -TargetFile (Join-Path $Path $pair[0]) -Text (Get-LiteTemplate $pair[1] $tplVars) -Overwrite:$Force)
    }
    if ($Stack -eq 'rust') {
        [void](Ensure-FileText -TargetFile (Join-Path $Path 'clippy.toml') -Text (Get-LiteTemplate 'clippy.toml.tpl' $tplVars))
    }

    Initialize-ProjectCoordination $Path $root
    & (Join-Path $Path 'scripts/project-workflow.ps1') -Mode Initialize -Path $Path -Stack $Stack
    if ($WithDocs -or $projProfile.hasMkDocs) {
        & (Join-Path $Path 'scripts/docs-site.ps1') -Action Init -Path $Path
        if ($LASTEXITCODE -ne 0) { throw "docs-site init basarisiz: $LASTEXITCODE" }
    }
    Ensure-GitHooks -TargetRoot $Path -DoInit:$InitGit

    Write-Manifest -Path (Join-Path $Path 'agent.config.json') -Kind 'project' -Name $Name `
        -Slug (Split-Path -Leaf $Path) -KitVersion (Get-KitVersion $Path) `
        -Templates @() -Outputs @('AGENTS.md', 'CONTEXT.md', 'CHANGELOG.md', 'docs/handoff.md') `
        -Action 'init' -Profile 'lite' -Stack $Stack -SourceKit $root
    Write-KitLock $root $Path

    Push-Location $Path
    try {
        & (Join-Path $Path 'scripts/index.ps1') | Out-Null
        if ($alignmentBefore) { Write-KitAlignmentNote $root $Path $alignmentBefore }
        & (Join-Path $Path 'scripts/verify.ps1') -Root $Path
        $code = $LASTEXITCODE
    }
    finally {
        Pop-Location
    }

    if ($InitGit -and ($code -eq 0) -and (Test-Path -LiteralPath (Join-Path $Path '.git'))) {
        $prevEap = $ErrorActionPreference
        $ErrorActionPreference = 'Continue'
        try {
            $hasHead = $null -ne (& git -C $Path rev-parse --verify --quiet HEAD 2>&1 | Where-Object { $_ -notmatch 'fatal:' })
            if ($LASTEXITCODE -ne 0) {
                & git -C $Path add -A 2>$null
                & git -C $Path -c user.name='agent-kit' -c user.email='agent@local' commit -q -m 'chore: bootstrap lite harness from agent-env-setup' 2>$null
                & git -C $Path checkout -b develop -q 2>$null
                Write-Host '[git]    master + develop dallari olusturuldu (aktif: develop)' -ForegroundColor DarkGray
            }
        }
        finally {
            $ErrorActionPreference = $prevEap
        }
    }

    Write-Host ''
    if ($code -eq 0) {
        Write-Host '=== Workspace Devir Talimati ===' -ForegroundColor Green
        Write-Host ('Proje dis klasorde hazir: ' + $Path) -ForegroundColor Cyan
        Write-Host ('1) IDE / Workspace icinde bu klasoru ac: ' + $Path)
        Write-Host '2) Yeni oturumda acilis ozetini calistir:'
        Write-Host '   powershell -ExecutionPolicy Bypass -File scripts\sync-context.ps1 -Mode Open'
        Write-Host '3) Ileride kit guncellenince bu projeyi tazelemek icin:'
        Write-Host ('   powershell -ExecutionPolicy Bypass -File "' + $root + '\scripts\sync-kit.ps1" -External "' + $Path + '"')
    }
    else {
        Write-Host 'Denetim FAIL verdi; yukaridaki bulgulari duzelt.' -ForegroundColor Yellow
    }
    exit $code
}

# ── FULL PROFIL (mevcut akış korunur) ────────────────────────────────────────
$kitOwned = Get-KitOwnedDirs
$projectOwned = @('AGENTS.md', 'CONTEXT.md', 'README.md', '.gitignore', 'docs')

$isNewProject = -not (Test-Path -LiteralPath $Path)
if ($isNewProject) {
    $parent = Split-Path -Parent $Path
    if (-not (Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
    & (Join-Path $PSScriptRoot 'new-project.ps1') -Name $Name -Destination $parent -Force:$Force -InitGit:$InitGit
    if (-not (Test-Path -LiteralPath $Path)) {
        $candidate = Join-Path $parent $slug
        if ((Test-Path -LiteralPath $candidate) -and ($candidate -ne $Path)) {
            Move-Item -LiteralPath $candidate -Destination $Path -Force
        }
        if (-not (Test-Path -LiteralPath $Path)) { throw "Proje klasörü oluşturulamadı: $Path" }
    }
}
else {
    foreach ($item in $kitOwned) {
        $src = Join-Path $root $item
        if (Test-Path -LiteralPath $src) {
            if ($item -eq '.agents') { Copy-KitDirectory $root $Path $item }
            else { Copy-Item -LiteralPath $src -Destination $Path -Recurse -Force }
            Write-Host ("[kit] " + $item + " tazelendi") -ForegroundColor DarkGray
        }
    }
    foreach ($item in $projectOwned) {
        $dst = Join-Path $Path $item
        if (-not (Test-Path -LiteralPath $dst)) {
            $src = Join-Path $root $item
            if (Test-Path -LiteralPath $src) {
                Copy-Item -LiteralPath $src -Destination $dst -Recurse -Force
                Write-Host ("[eklendi] " + $item) -ForegroundColor DarkGray
            }
        }
    }
    foreach ($dir in @('docs', 'docs/adr', 'docs/stories', 'specs', 'research')) {
        $p = Join-Path $Path $dir
        if (-not (Test-Path -LiteralPath $p)) { New-Item -ItemType Directory -Path $p -Force | Out-Null }
    }
    $upDstFull = Join-Path $Path '.agents/user-profile.md'
    $upTplFull = Join-Path $root '.agents/user-profile.template.md'
    if ((-not (Test-Path -LiteralPath $upDstFull)) -and (Test-Path -LiteralPath $upTplFull)) {
        Copy-Item -LiteralPath $upTplFull -Destination $upDstFull -Force
    }
}

if (-not (Test-Path -LiteralPath (Join-Path $Path 'PROJE.md'))) {
    Write-ProjectNote -Path $Path -Name $Name -Slug (Split-Path -Leaf $Path)
    Write-Host '[eklendi] PROJE.md' -ForegroundColor DarkGray
}

$linker = Join-Path $PSScriptRoot 'link-skills.ps1'
if (Test-Path -LiteralPath $linker) { & $linker -Project $Path | Out-Null }

if (-not $Answers) { $Answers = Join-Path $Path '.answers/project.json' }
else { $Answers = Resolve-AbsPath $root $Answers }

$initOutputs = @()
$initSchemaPath = Join-Path $Path '.agents/schemas/project.json'
if (Test-Path -LiteralPath $initSchemaPath) {
    $initSchema = [System.IO.File]::ReadAllText($initSchemaPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
    foreach ($o in @($initSchema.outputs)) {
        if ($o -and $o.output) { $initOutputs += [string]$o.output }
    }
}
$missingDocs = @()
if ($isNewProject) {
    $missingDocs = @($initOutputs)
}
else {
    foreach ($o in $initOutputs) {
        $dst = Join-Path $Path $o
        $src = Join-Path $root $o
        if (-not (Test-Path -LiteralPath $dst)) { $missingDocs += $o; continue }
        if ($o -eq 'CONTEXT.md' -and ([System.IO.File]::ReadAllText($dst, [System.Text.Encoding]::UTF8).Contains('İlk dolgu:'))) {
            $missingDocs += $o; continue
        }
        if (Test-Path -LiteralPath $src) {
            if ((Get-FileHash -LiteralPath $dst -Algorithm SHA256).Hash -eq (Get-FileHash -LiteralPath $src -Algorithm SHA256).Hash) {
                $missingDocs += $o
            }
        }
    }
}
$writeDocs = $true
if ($initOutputs.Count -gt 0 -and -not $Force -and $missingDocs.Count -eq 0) { $writeDocs = $false }

Write-Host ''
Write-Host ('init: ' + $Name) -ForegroundColor Cyan
Write-Host ('yol : ' + $Path) -ForegroundColor DarkGray

Push-Location $Path
try {
    if ($writeDocs) {
        if ($Force) {
            Write-Host '[force] proje dokümanları cevaplardan yeniden yazılacak' -ForegroundColor Yellow
        }
        elseif ($missingDocs.Count -gt 0 -and $missingDocs.Count -lt $initOutputs.Count) {
            Write-Host ('[üretilecek] ' + ($missingDocs -join ', ')) -ForegroundColor DarkGray
        }
        & (Join-Path $Path 'scripts/ask.ps1') -Schema project -Answers $Answers -NonInteractive:$NonInteractive
        if ($Force -or $missingDocs.Count -eq 0) {
            & (Join-Path $Path 'scripts/fill.ps1') -Schema project -Answers $Answers
        }
        else {
            & (Join-Path $Path 'scripts/fill.ps1') -Schema project -Answers $Answers -Only $missingDocs
        }
    }
    else {
        Write-Host '[korundu] AGENTS.md · CONTEXT.md · CHANGELOG.md · docs/handoff.md — üzerine yazılmadı (ezmek için -Force)' -ForegroundColor DarkGray
    }

    Initialize-ProjectCoordination $Path $root
    & (Join-Path $Path 'scripts/project-workflow.ps1') -Mode Initialize -Path $Path -Stack $Stack
    if ($WithDocs -or $projProfile.hasMkDocs) {
        & (Join-Path $Path 'scripts/docs-site.ps1') -Action Init -Path $Path
        if ($LASTEXITCODE -ne 0) { throw "docs-site init basarisiz: $LASTEXITCODE" }
    }
    Ensure-GitHooks -TargetRoot $Path -DoInit:$InitGit

    $projSchemaPath = Join-Path $Path '.agents/schemas/project.json'
    if (Test-Path -LiteralPath $projSchemaPath) {
        $projSchema = [System.IO.File]::ReadAllText($projSchemaPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
        $tplIds = @()
        $outs = @()
        foreach ($o in @($projSchema.outputs)) {
            if ($o) {
                $tplIds += [System.IO.Path]::GetFileNameWithoutExtension([string]$o.template)
                $outs += [string]$o.output
            }
        }
        Write-Manifest -Path (Join-Path $Path 'agent.config.json') -Kind 'project' -Name $Name `
            -Slug (Split-Path -Leaf $Path) -KitVersion (Get-KitVersion $Path) `
            -Templates $tplIds -Answers '.answers/project.json' -Outputs $outs -Action 'init' `
            -Profile 'full' -Stack $Stack -SourceKit $root
        Write-Host '[kart] agent.config.json yazıldı' -ForegroundColor DarkGray
    }
    Write-KitLock $root $Path

    Write-Host ''
    Write-Host 'Denetim:' -ForegroundColor Cyan
    & (Join-Path $Path 'scripts/index.ps1') | Out-Null
    if ($alignmentBefore) { Write-KitAlignmentNote $root $Path $alignmentBefore }
    & (Join-Path $Path 'scripts/verify.ps1')
    $code = $LASTEXITCODE
}
finally {
    Pop-Location
}

Write-Host ''
if ($code -eq 0) {
    Write-Host 'Proje hazır. Sonraki adım:' -ForegroundColor Green
    Write-Host ('  1) Workspace icinde bu klasoru ac: ' + $Path)
    Write-Host '  2) .\scripts\sync-context.ps1 -Mode Open'
    Write-Host '  3) .\scripts\ask.ps1 -Schema prd'
}
else {
    Write-Host 'Denetim FAIL verdi; CONTEXT.md → Açık sorular bölümüne bak.' -ForegroundColor Yellow
}
exit $code
