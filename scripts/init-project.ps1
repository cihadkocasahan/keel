# init-project.ps1 — Evrensel iskeleti o projeye özel doldurur (lite veya full profil).
# Kullanım:
#   .\scripts\init-project.ps1 -Name "Sipariş Servisi" -Path D:\projects\siparis-servisi -Profile lite -Stack rust -InitGit
#   .\scripts\init-project.ps1 -Name "Sipariş Servisi" -Profile full -NonInteractive
# Varsayılan profil lite. Lite kurulumun tek uygulaması Node'dadır: node scripts/kit.mjs init (ADR 0015/0016).
# Mevcut proje (agent.config.json var) veya -RecordAlignment, kit.mjs init --align ile kayıpsız hizalanır.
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
    [switch]$RecordAlignment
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

# Lite profil: tek uygulama Node'da (kit.mjs init aynı yük listesini ve şablonları okur).
if ($Profile -eq 'lite') {
    $nodeCmd = Get-Command node -ErrorAction SilentlyContinue
    if (-not $nodeCmd) {
        Write-Host '[ENGEL] Lite kurulum Node ister (ADR 0015: tek çalışma zamanı bağımlılığı). Node 18+ kurup tekrar çalıştırın.' -ForegroundColor Red
        exit 2
    }
    $nodeArgs = @((Join-Path $PSScriptRoot 'kit.mjs'), 'init', $Name, '--path', $Path, '--stack', $Stack)
    if ($InitGit) { $nodeArgs += '--git' }
    if ($Force) { $nodeArgs += '--force' }
    if ($WithDocs) { $nodeArgs += '--docs' }
    if ($RecordAlignment -or (Test-Path -LiteralPath (Join-Path $Path 'agent.config.json'))) { $nodeArgs += '--align' }
    & $nodeCmd.Source @nodeArgs
    exit $LASTEXITCODE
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
    & node (Join-Path $root 'scripts/kit.mjs') workflow-init --root $Path --stack $Stack
    if ($LASTEXITCODE -ne 0) { throw "workflow-init basarisiz: $LASTEXITCODE" }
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
