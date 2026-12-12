# project-workflow.ps1 - Inspect project roles and verify delivery evidence.
# Ekip ve kapı profilini yazmak Node'un işidir: node scripts/kit.mjs init (lite) veya workflow-init (full).
[CmdletBinding()]
param(
    [ValidateSet('Inspect', 'Verify')][string]$Mode = 'Inspect',
    [string]$Path = '.',
    [ValidateSet('generic', 'rust', 'ts', 'py', 'delphi', 'go', 'dotnet')][string]$Stack = 'generic',
    [ValidateSet('Review', 'Release')][string]$Stage,
    [string]$Revision,
    [string]$Evidence,
    [string]$Candidate,
    [string[]]$Area
)

$ErrorActionPreference = 'Stop'
$libPath = Join-Path $PSScriptRoot '_lib.ps1'
if (Test-Path -LiteralPath $libPath) { . $libPath }
$root = (Resolve-Path -LiteralPath $Path).Path

function Get-ProjectPath([string]$Relative) {
    if ([string]::IsNullOrWhiteSpace($Relative) -or [IO.Path]::IsPathRooted($Relative)) {
        throw "Proje icinde goreli yol bekleniyor: $Relative"
    }
    $full = [IO.Path]::GetFullPath((Join-Path $root $Relative))
    $prefix = $root.TrimEnd([char]92, [char]47) + [IO.Path]::DirectorySeparatorChar
    $comparison = if ([IO.Path]::DirectorySeparatorChar -eq [char]92) {
        [StringComparison]::OrdinalIgnoreCase
    } else {
        [StringComparison]::Ordinal
    }
    if (!$full.StartsWith($prefix, $comparison)) { throw "Proje disi yol: $Relative" }
    $current = $full
    while (!$current.Equals($root, $comparison)) {
        $item = Get-Item -LiteralPath $current -Force -ErrorAction SilentlyContinue
        if ($item -and ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
            throw "Baglanti uzerinden proje yolu kullanilamaz: $Relative"
        }
        $current = [IO.Path]::GetDirectoryName($current)
    }
    return $full
}

function Read-ProjectJson([string]$Relative) {
    return (Get-Content -LiteralPath (Get-ProjectPath $Relative) -Raw -Encoding UTF8 | ConvertFrom-Json)
}

$profilePath = '.agents/project-workflow.json'
$teamPath = 'teams/project-delivery/TEAM.md'
$hasProfile = Test-Path -LiteralPath (Get-ProjectPath $profilePath) -PathType Leaf

if ($hasProfile) {
    $profile = Read-ProjectJson $profilePath
} else {
    $projProfile = if (Get-Command Get-ProjectProfile -ErrorAction SilentlyContinue) { Get-ProjectProfile -TargetRoot $root } else { $null }
    $areas = [ordered]@{}
    foreach ($entry in @(
        @{ Area = 'platform'; Paths = @('src/service.rs', 'os/linux', 'os/freebsd', 'systemd') },
        @{ Area = 'release'; Paths = @('setup.iss', 'setup-no-password.iss', 'scripts/publish-agent.ps1', 'Dockerfile', 'docker-compose.yml', 'docker-compose.yaml', 'installer') },
        @{ Area = 'communications'; Paths = @('hub', 'proto', 'fileserver', 'mcp') },
        @{ Area = 'interface'; Paths = @('webui', 'frontend', 'src-tauri', 'DESIGN.md', 'app/crates/gui', 'platform/desktop/src-tauri') },
        @{ Area = 'recovery'; Paths = @('backups', 'nas-recovery') }
    )) {
        $found = @($entry.Paths | Where-Object { Test-Path -LiteralPath (Join-Path $root $_) })
        if ($found.Count) { $areas[$entry.Area] = $found }
    }
    $roles = @('coordination', 'implementation', 'review')
    $gates = @(
        [ordered]@{ id = 'scope'; stages = @('Review', 'Release'); area = 'core'; independent = $false },
        [ordered]@{ id = 'verification'; stages = @('Review', 'Release'); area = 'core'; independent = $false },
        [ordered]@{ id = 'independent-review'; stages = @('Review', 'Release'); area = 'core'; independent = $true },
        [ordered]@{ id = 'product-acceptance'; stages = @('Release'); area = 'core'; independent = $false }
    )
    foreach ($name in $areas.Keys) {
        $roles += $name
        $gates += [ordered]@{ id = "$name-acceptance"; stages = @('Release'); area = $name; independent = $false }
    }
    $profile = [ordered]@{
        schema      = 1
        stack       = $Stack
        projectKind = $(if ($projProfile) { $projProfile.projectKind } else { 'generic' })
        stacks      = @(if ($projProfile) { $projProfile.stacks })
        team        = $teamPath
        roles       = $roles
        signals     = $areas
        gates       = $gates
    }
}

switch ($Mode) {
    'Inspect' {
        if (!$hasProfile) { Write-Host "[onizleme] $profilePath" }
        $profile | ConvertTo-Json -Depth 8
    }
    'Verify' {
        if (!$hasProfile -or $profile.schema -ne 1 -or !(@($profile.gates).Count)) {
            throw 'Gecerli proje profili bulunamadi.'
        }
        if (!(Test-Path -LiteralPath (Get-ProjectPath $profile.team) -PathType Leaf)) {
            throw 'Proje ekip sozlesmesi bulunamadi.'
        }
        if (!$Stage -or !$Evidence -or $Revision -cnotmatch '\A(?:[0-9a-f]{40}|[0-9a-f]{64})\z') {
            throw 'Verify icin -Stage, tam Git -Revision ve proje ici -Evidence gerekli.'
        }
        if (!$Area -and $profile.signals) {
            $Area = @($profile.signals.PSObject.Properties.Name)
        }
        foreach ($name in $Area) {
            if ($name -ne 'core' -and $name -notin @($profile.signals.PSObject.Properties.Name)) {
                throw "Bilinmeyen kapsam: $name"
            }
        }
        $record = Read-ProjectJson $Evidence
        if ($record.revision -cne $Revision) { throw 'Kanit incelenen revizyona ait degil.' }
        if ($Candidate) {
            $candidatePath = Get-ProjectPath $Candidate
            $hash = (Get-FileHash -LiteralPath $candidatePath -Algorithm SHA256).Hash
            if ($record.candidateSha256 -ne $hash) { throw 'Kanit aday dosyanin SHA-256 degerine ait degil.' }
        }
        $required = @($profile.gates | Where-Object { $Stage -in $_.stages -and ($_.area -eq 'core' -or $_.area -in $Area) })
        if (!$required.Count) { throw "Zorunlu $Stage adimi tanimlanmamis." }
        $seen = @{}
        foreach ($gate in $required) {
            if ($gate.id -notmatch '^[a-z][a-z0-9-]*$' -or $seen.ContainsKey($gate.id)) { throw 'Gecersiz veya yinelenen kapı kimligi.' }
            $seen[$gate.id] = $true
            $proof = @($record.results | Where-Object { $_.id -eq $gate.id })
            if ($proof.Count -ne 1 -or $proof[0].status -cne 'passed') {
                throw "Kabul kapisi gecmedi: $($gate.id) (tek passed kaydi gerekli)"
            }
            $artifact = Get-ProjectPath $proof[0].artifact
            $item = Get-Item -LiteralPath $artifact -ErrorAction SilentlyContinue
            if (!$item -or $item.PSIsContainer -or $item.Length -eq 0) { throw "Kanit dosyasi eksik/bos: $($gate.id)" }
            if ($gate.independent -and (!$record.implementer -or !$proof[0].reviewer -or $record.implementer -eq $proof[0].reviewer)) {
                throw "Farkli uygulayici ve inceleyen kaydi gerekli: $($gate.id)"
            }
            Write-Host "[gecti] $($gate.id)"
        }
    }
}

