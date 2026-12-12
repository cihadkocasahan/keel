# init-project.ps1 — Evrensel iskeleti o projeye özel doldurur (lite veya full profil).
# Kullanım:
#   .\scripts\init-project.ps1 -Name "Sipariş Servisi" -Path D:\projects\siparis-servisi -Profile lite -Stack rust -InitGit
#   .\scripts\init-project.ps1 -Name "Sipariş Servisi" -Profile full -NonInteractive
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$Name,

    [string]$Path,

    [string]$Answers,

    [ValidateSet('full', 'lite')]
    [string]$Profile = 'full',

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

    # Lite audit.rules (yalnız yoksa yaz)
    $liteRules = @'
# audit.rules (lite profil) - scripts/verify.ps1 tarafindan uygulanir
R01	FAIL	file-exists	AGENTS.md		Ajan giris sozlesmesi (AGENTS.md) yok.
R02	FAIL	file-exists	CONTEXT.md		Canli durum dosyasi (CONTEXT.md) yok.
R03	FAIL	file-exists	.agents/workflows/lifecycle.md		Is akisi dosyasi yok.
R04	FAIL	file-exists	.agents/rules/terminology.md		Terim sozlugu yok.
R05	FAIL	heading-exists	AGENTS.md	## 2. Değişmez kurallar	AGENTS.md icinde degismez kurallar bolumu yok.
R06	FAIL	heading-exists	AGENTS.md	## 3. Komutlar	AGENTS.md icinde komutlar bolumu yok.
R07	FAIL	heading-exists	AGENTS.md	## 6. Bitirme kriteri	AGENTS.md icinde bitirme kriteri bolumu yok.
R08	FAIL	placeholders	.		Uretilen dokumanda cozulmemis placeholder kaldi.
R09	FAIL	links	.		Kirik goreli markdown linki var.
R11	WARN	heading-exists	CONTEXT.md	Son güncelleme:	CONTEXT.md icinde tazelik damgasi yok.
R15	WARN	manifest	.		Kimlik karti (agent.config.json) yok veya tutarsiz.
R22	FAIL	file-exists	INDEX.md		Makine uretimi dizin yok; scripts/index.ps1 calistir.
R25	FAIL	ref-integrity	.		Referans butunlugu bozuk: manifest ciktisi veya git hook hedefi eksik.
R30	FAIL	file-exists	.agents/claims.md		Paralel oturum sahiplenme dosyasi (.agents/claims.md) yok.
R31	FAIL	file-exists	.agents/adapters/README.md		Evrensel agent adaptor dizini (.agents/adapters/README.md) yok.
R26	WARN	max-lines	CONTEXT.md	60	tarihceyi docs/handoffs/ altina tasi.
R27	WARN	max-lines	AGENTS.md	160	detayi skill veya ADR'ye bol.
R32	FAIL	generated-integrity	AGENTS.md,CONTEXT.md,CHANGELOG.md		Uretilen dosyada kacis bozulmasi (kontrol karakteri / acilmamis degisken); init-project ile yeniden uret.
R33	FAIL	path-refs	AGENTS.md,CONTEXT.md,docs/handoff.md,.agents/workflows,.agents/adapters,.agents/rules,skills,teams	.agents/sessions.json,.agents/logs/,.agents/kit-alignment.json,.agents/kit.lock.json,.agents/skills,.claude/skills,.kiro/skills,docs/handoffs/,tools/,.agents/project-workflow.json,research/,specs/	Ajanin okudugu metin var olmayan yola yonlendiriyor; yolu duzelt veya metni kaldir.
'@
    [void](Ensure-FileText -TargetFile (Join-Path $Path '.agents/rules/audit.rules') -Text $liteRules)

    $verifyCmds = if ($projProfile.verifyCommands.Count -gt 0) {
        ($projProfile.verifyCommands -join "`r`n")
    } else {
        switch ($Stack) {
            'rust'   { "cargo test`r`ncargo clippy --all-targets -- -D warnings`r`ncargo fmt --check" }
            'ts'     { "npm test`r`nnpm run build" }
            'py'     { "pytest`r`nruff check ." }
            'delphi' { "# Delphi proje dosyasi (.groupproj / .dproj) ile build ve DUnitX calistir" }
            'go'     { "go test ./...`r`ngo vet ./..." }
            'dotnet' { "dotnet test`r`ndotnet build" }
            default  { "# Projenin build / test komutlarini buraya ekle" }
        }
    }

    # Skill adları sözleşmeye yazılmaz: makineye özgüdür, başka makinede/bulutta yoktur.
    # Seçim çalışma anında kit.mjs open ile, diskte gerçekten bulunan SKILL.md dosyalarından yapılır.
    $stackDisplay = if ($projProfile.stacks.Count -gt 1) { "$Stack ($($projProfile.stacks -join ', '))" } else { $Stack }
    $topDirsLine = if ($projProfile.topDirs.Count -gt 0) { "`r`n- **Üst Dizinler:** " + ($projProfile.topDirs -join ', ') } else { '' }
    $kindContextNote = if ($projProfile.topDirs.Count -gt 0) { " (tür: ``$($projProfile.projectKind)``, dizinler: $($projProfile.topDirs -join ', '))" } else { " (tür: ``$($projProfile.projectKind)``)" }

    $today = (Get-Date).ToString('yyyy-MM-dd')

    $agentsTxt = @"
# AGENTS.md — $Name

Bu dosya bu projeye giren **her AI ajanın** ilk okuduğu sözleşmedir.

## 1. Oturum Açılışı (Session Openup)

İşe başlamadan ve devir alırken [.agents/workflows/orchestration.md](.agents/workflows/orchestration.md) kurallarını uygula.

1. ``AGENTS.md`` ve ``CONTEXT.md`` dosyalarını oku.
2. **İlk komut:** ``node scripts/kit.mjs open --task "<kullanıcının isteği>"``. Çıktıdaki ``Stack / Skill / Ekip / Mod / Eksik`` satırını ilk cevabına **aynen** koy; ``Skill: yok`` diyorsa skill uydurma (``skills/README.md``). ``Denetim`` BAŞARISIZ ise yeni işe başlamadan onu düzelt.
3. Çıktıdaki ``Platform`` satırının gösterdiği adaptörü oku; platform belirlenmediyse ``.agents/adapters/README.md`` tablosundan kendininkini seç (yoksa ``_template.md`` ile ekle — kopya talimat dosyası üretme).
4. Eksik bilgiyi uydurma: ``[?]`` ile işaretle ve ``CONTEXT.md`` → Açık sorular'a yaz. Alt ajan aracın yoksa seri ilerle ve bunu raporda yaz.
5. Bitirmeden önce ``node scripts/kit.mjs verify`` (``scripts\verify.ps1`` ile aynı denetim). Node yoksa ölçemediğini risk olarak yaz; "doğrulandı" deme.
6. Paralel çalışma veya devir varsa ``scripts/session.ps1 -Action List`` ve ``git status --short`` ile kapsamı kontrol et (ayrıntı: orkestrasyon §2).

## 2. Değişmez kurallar

- **Single Source of Truth:** Çalışma kökü yalnız bu proje klasörüdür.
- **Branch + Commit:** ``develop`` = günlük iş; ``master`` = milestone kapanınca merge + tag (``main`` dalı kullanılmaz).
- **Sır Yazma:** Token, parola, API anahtarı, ``.creds``/``.env`` içeriği asla commitlenmez ve dokümana/loga yazılmaz.
- **Paralel Koordinasyon:** Başlamadan ``scripts\session.ps1 -Action Start -Agent "<ad>" -Scope "<kapsam>"`` çalıştır; bitince ``-Action End`` ile kapat.
- **Kendi Kendini Genişletme:** Runtime'ına özel ihtiyacın varsa ``.agents/adapters/<runtime>.md`` oluştur ve ``.agents/adapters/README.md`` tablosuna işle.
- **Orkestrasyon (Ekip / Subagent / Loop):** ``.agents/workflows/orchestration.md`` ve ``teams/project-delivery/TEAM.md`` zorunludur: 2+ bağımsız modülde subagent/swarm (derinlik max 2), ``Review``/``Release`` için bağımsız inceleyici (``implementer != reviewer``), hata durumunda 2 tekrar kilidili doğrulama döngüsü uygula; milestone kapanışında ``scripts\checkpoint.ps1 -All -Milestone "<ad>" -Message "<özet>"`` ile otomatik handoff arşivle.
- **Kullanıcı Profili ve İsterler:** ``.agents/user-profile.md`` içindeki tarz ve öncelikleri (``P0``/``P1``) işe başlarken oku; yeni bir tercih veya ister geldiğinde güncelle (sohbet bölünse de kaybolmasın).
- **Doğrulamasız Bitiş Yok:** ``scripts\verify.ps1`` FAIL vermeden ve ``scripts\doc-check.ps1`` ile kod-doküman senkronu kontrol edilmeden iş "bitti" sayılmaz. Hedefte dokümantasyon düzeni mutlaka seçilir (varsayılan standart: ``mkdocs`` → ``scripts\docs-site.ps1 -Action Init``; özel düzen varsa ``AGENTS.md``'ye yazılır). Kod/kontrat değişince ilgili ``docs/*.md`` sayfası güncellenir (``mkdocs.yml`` varsa ``scripts\docs-site.ps1 -Action Build``). Dokümana yalnız diskte var olan yollar ve ölçülmüş çıktılar yazılır.
- **Kesintisiz Bitir, Kısa Yaz:** Teknik adımlarda onay isteme veya işi yarım bırakıp sorma; uçtan uca bitir, doğrula ve sonucu kısa raporla (uzun anlatımla context şişirme). Yalnız geri alınamaz yıkıcı işlem, kapsam değişikliği veya iş kararı varsa tek soru sor.
- **Odak Kilidi (Daldan Dala Atlama Yok):** Aktif iş bitip doğrulanmadan farklı konuda yeni istek gelirse elindekini yarım bırakma; yeni isteği ``.agents/user-profile.md`` → ``Bekleyen Kuyruk`` altına öncelik sırasıyla (``P0``/``P1``/``P2``) not et, mevcut işi bitirip sonra kuyruktan devam et (kullanıcı açıkça "elindekini durdur" demedikçe).

## 3. Komutlar

``````powershell
# Açılış raporu + denetim (tek bağımlılık: Node; PowerShell gerekmez)
node scripts/kit.mjs open --task "<istek>"
node scripts/kit.mjs verify
node scripts/kit.mjs status   # kit dosyalarında sapma (kilit: .agents/kit.lock.json)

# Oturum açılış özeti (ayrıntılı, PowerShell)
powershell -ExecutionPolicy Bypass -File scripts\sync-context.ps1 -Mode Open

# Dizin + bütünlük/doğruluk denetimi
powershell -ExecutionPolicy Bypass -File scripts\index.ps1
powershell -ExecutionPolicy Bypass -File scripts\verify.ps1

# Oturum kapanış kontrolü
powershell -ExecutionPolicy Bypass -File scripts\sync-context.ps1

# Stack doğrulaması ($Stack)
$verifyCmds
``````

## 4. Proje Bölümü & Skill Referansları

- **Stack:** ``$stackDisplay``
- **Tür:** ``$($projProfile.projectKind)``$topDirsLine
- **Kaynak Kit:** ``agent-env-setup`` (```$env:AGENT_KIT_DIR\scripts\sync-kit.ps1 -External .`` ile güncellenir)
- **Skill seçimi:** ``node scripts/kit.mjs open`` proje (``skills/``) ve makinedeki global skill dizinlerini tarar, işe uyanı raporlar. Listede olmayan skill'i varsayma; uyan yoksa ``Skill: yok`` yaz (ayrıntı: ``skills/README.md``).
- Proje özelinde tekrarlayan işler için ``skills/<skill>/SKILL.md`` ekle; platform dizinlerine köprü: ``node scripts/link-skills.mjs``.
- ``.agents/project-workflow.json`` içindeki ekip ve doğrulama adımlarını işe başlamadan oku.

## 6. Bitirme kriteri

- [ ] İlgili test/derleme/lint komutları yeşil.
- [ ] ``CONTEXT.md``, ``CHANGELOG.md`` ve gerekiyorsa ``docs/handoff.md`` güncel.
- [ ] ``scripts\verify.ps1`` → ``0 FAIL``.
- [ ] Oturum kimliğiyle devir kaydı yazıldı ve kapsam serbest bırakıldı.
"@
    [void](Ensure-FileText -TargetFile (Join-Path $Path 'AGENTS.md') -Text $agentsTxt -Overwrite:$Force)

    $contextTxt = @"
# CONTEXT — $Name

> Son güncelleme: $today · Profil: lite · Stack: $Stack

## Şu an neredeyiz

- **Aktif iş:** Proje iskeleti ve agent harness (``lite``) kuruldu$kindContextNote; ilk geliştirme dilimi tanımlanacak.
- **Hazır olan:** ``AGENTS.md``, ``.agents/claims.md``, ``.agents/adapters/``, ``.githooks/pre-commit``, ``scripts/verify.ps1``.
- **Sıradaki adım:** İlk özelliği/hedefi belirle ve ``CONTEXT.md`` içine işle.

## Açık sorular

- (yok) — bilmediğini uydurma; ``[?]`` ile işaretle ve buraya ekle.

## Referanslar

- Kurallar: [AGENTS.md](AGENTS.md)
- Son devir: [docs/handoff.md](docs/handoff.md)
- Kararlar: [docs/adr/README.md](docs/adr/README.md)
"@
    [void](Ensure-FileText -TargetFile (Join-Path $Path 'CONTEXT.md') -Text $contextTxt -Overwrite:$Force)

    $changelogTxt = @"
# CHANGELOG — $Name

## [Unreleased]

- İlk ``lite`` agentic harness kurulumu (``agent-env-setup``).
"@
    [void](Ensure-FileText -TargetFile (Join-Path $Path 'CHANGELOG.md') -Text $changelogTxt -Overwrite:$Force)

    $handoffTxt = @"
# Handoff — $Name

- **Tarih:** $today
- **Durum:** Başlangıç (``lite`` profil kuruldu).
- **Sonraki adım:** ``scripts\sync-context.ps1 -Mode Open`` ile başla ve ilk dilimi ``CONTEXT.md`` içinde netleştir.
"@
    [void](Ensure-FileText -TargetFile (Join-Path $Path 'docs/handoff.md') -Text $handoffTxt -Overwrite:$Force)
    [void](Ensure-FileText -TargetFile (Join-Path $Path 'docs/adr/README.md') -Text "# Mimari Karar Kayıtları (ADR)`r`n`r`nKilitli kararlar bu klasörde numaralı olarak tutulur.`r`n" -Overwrite:$Force)
    [void](Ensure-FileText -TargetFile (Join-Path $Path '.agents/logs/README.md') -Text "# Rol Bazlı Agent Logları`r`n`r`nKısa kronolojik çalışma kayıtları bu dizine eklenir.`r`n" -Overwrite:$Force)

    if ($Stack -eq 'rust') {
        [void](Ensure-FileText -TargetFile (Join-Path $Path 'clippy.toml') -Text "# Testlerde unwrap serbest, production kodunda uyari`r`nallow-unwrap-in-tests = true`r`n")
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
