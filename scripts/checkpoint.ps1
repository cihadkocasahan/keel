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
    [switch]$AcknowledgeCritical,

    # Doküman kapısını gerekçeyle geç (gerekçe commit gövdesine yazılır)
    [string]$NoDocs = ''
)

# Uygulama: node scripts/keel.mjs checkpoint (scripts/lib/checkpoint.mjs). Bu betik yalnız argümanları aktarır.
$arguments = @('checkpoint', "--message=$Message")
$options = [ordered]@{
    Project = 'project'; FilesFrom = 'files-from'; SessionId = 'session-id'; Milestone = 'milestone'; Evidence = 'evidence'; NoDocs = 'no-docs'
}
foreach ($key in $options.Keys) {
    if ($PSBoundParameters.ContainsKey($key) -and -not [string]::IsNullOrEmpty([string]$PSBoundParameters[$key])) {
        $arguments += "--$($options[$key])=$($PSBoundParameters[$key])"
    }
}
# Dosya listesi JSON dizisi olarak gider: virgüllü tek argüman Node tarafında yakalanır.
if ($Files) { $arguments += '--files-json=' + (ConvertTo-Json -InputObject @($Files) -Compress) }
$flags = [ordered]@{
    DryRun = 'dry-run'; All = 'all'; SkipGates = 'skip-gates'; NoHandoff = 'no-handoff'
    IncludeProjectCode = 'include-project-code'; AcknowledgeCritical = 'acknowledge-critical'
}
foreach ($key in $flags.Keys) { if ((Get-Variable -Name $key -ValueOnly)) { $arguments += "--$($flags[$key])" } }

$node = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $node) {
    Write-Host '[ENGEL] Bu araç Node.js ister (ADR 0015). Node 18 veya üstünü kurun.' -ForegroundColor Red
    exit 2
}
$cli = Join-Path $PSScriptRoot 'keel.mjs'

# Göreli yollar PowerShell'in bulunduğu klasöre göre çözülsün.
[Environment]::CurrentDirectory = (Get-Location -PSProvider FileSystem).ProviderPath
# Tek ASCII argüman: yollar, tırnaklar ve Türkçe karakterler Windows PowerShell 5.1'de bozulmaz.
$payload = ConvertTo-Json -InputObject @($arguments) -Compress
$encoded = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($payload))
& $node.Source $cli "--powershell-args=$encoded"
exit $LASTEXITCODE
