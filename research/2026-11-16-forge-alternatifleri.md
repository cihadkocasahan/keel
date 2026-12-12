# Forge Alternatifleri — Şablon ve Ajan Kiti Taraması

- **Tarih:** 2026-11-16
- **Kapsam:** GitLab, Codeberg/Forgejo, Gitea, Gitee, GitVerse, Bitbucket, SourceHut
- **Soru:** (a) "Şablondan yeni repo" mekanizması var mı, nasıl çalışıyor? (b) Ajan kiti / `AGENTS.md` / spec-driven şablon barındıran somut depolar var mı? (c) Bu kiti oraya taşımanın maliyeti ne (PowerShell bağımlılığı, CI farkı)?
- **Yöntem:** Önce resmî doküman, sonra kaynak depo/ürün sayfası; topluluk kaynağı yalnızca birinci elden doğrulandığında kullanıldı. Tüm web kaynaklarına 2026-11-16'da erişildi.
- **Yerel bağlam:** Kit 13 PowerShell dosyası çalıştırıyor (`scripts/*.ps1`), hedef PS 5.1. `AGENTS.md:191-193` PS 5.1'in `tr-TR` regex ve BOM'suz `.ps1` tuzaklarını kaydediyor; `verify.ps1` UTF-8 okumayı `[System.IO.File]::ReadAllText` ile yapıyor (`scripts/verify.ps1:1-25`). Bu, Linux CI'a taşırken test edilmesi gereken tek somut bağımlılık.

## 1. Özet

1. **GitLab, şablon ve ajan tarafında en olgun platform; ancak ikisi de ücretli katmanda.** Grup ve instance özel şablonları `Premium/Ultimate`; `AGENTS.md` tüketen GitLab Duo Agent Platform da `Premium/Ultimate`. Free planda yalnızca hazır (built-in) şablonlar var. Buna karşılık GitLab.com'un barındırdığı Windows runner **Free planda ve beta** olarak açık; varsayılan shell PowerShell. Bu, PS 5.1 kiti için en düşük CI sürtünmesi.
2. **Gitea, Forgejo/Codeberg, GitVerse ve Gitee (kurumsal) yerleşik "şablondan repo" sunuyor.** Gitea `.gitea/template` ile değişken genişletiyor; GitVerse `.gitverse/workflows/` ile GitHub Actions uyumlu; Codeberg/Forgejo'da "Use this template" arayüzde var.
3. **Codeberg, ajan kiti için birincil yuva olarak riskli.** Codeberg üyeliği, "LLM ajanlarının özerk biçimde oluşturduğu projeler" ve "LLM ekosistemine ağır bağlı projeler"i artık hoş karşılamama yönünde karar aldı; bu, ajan kiti barındırmayı doğrudan ilgilendiriyor.
4. **Bitbucket ve SourceHut'ta yerleşik şablon yok.** Bitbucket'ın Rovo Dev ajanı `AGENTS.md`yi proje hafızası olarak okuyor, ama ajan hattı Linux konteyneri (`glibc 2.17`); Windows ancak self-hosted runner ile mümkün. SourceHut build imajları yalnız Linux/BSD.
5. **`AGENTS.md` standardı yaygın (60k+ proje, Linux Foundation), ama platformların yerleşik ajan dosyası aynı değil.** GitLab ve Bitbucket `AGENTS.md`; GitVerse `GIGACODE.md`; Gitea/Forgejo'da yerleşik ajan yok, MCP sunucusu var. Bu yüzden "tek dosya, her forge" varsayımı yalnız dosya barındırma için doğru; tüketim için değil.

## 2. Ana karşılaştırma tablosu

### 2.1 Şablondan yeni repo mekanizması

| Platform | Yerleşik şablon? | Nasıl çalışır / sınır | Kanıt |
|---|---|---|---|
| **GitLab** | Var: built-in + grup/instance özel | Grup ayarlarında bir alt grup "Custom project templates" olarak seçilir; o alt gruptaki projeler şablon listesine girer. Instance düzeyi yalnız self-managed/Dedicated ve admin işi. Özel şablonlar `Premium, Ultimate`. Kopyalama, proje export/import kapsamıyla aynı: branch/tag, issue/MR, label, CI/CD yapılandırması. | [GitLab Docs — Custom project templates for groups](https://docs.gitlab.com/user/group/custom_project_templates) — "Tier: Premium, Ultimate"; [GitLab Docs — Project templates for your instance](https://docs.gitlab.com/administration/project_templates) — "Tier: Premium, Ultimate", "Offering: GitLab Self-Managed, GitLab Dedicated" |
| **Codeberg / Forgejo** | Var (Forgejo şablon reposu) | Depo ayarlarında şablon işaretlenir; "Use this template" ile yeni depo açılır. Forgejo'da `.forgejo/template` dosyasındaki glob'lara göre değişken genişletmesi yapılır (CVE-2026-89094 bu mekanizmayı tarif ediyor). Codeberg'in kendi kullanıcı rehberinde ayrı "repository templates" sayfası yok; özellik arayüzde ve depo README'lerinde doğrulanıyor. | [Codeberg — şablon depo README'si](https://codeberg.org/stf_format/stf_blender_extension_repository) — "Template repository ... Press the `Use this template` button at the top"; [Tenable — CVE-2026-89094](https://www.tenable.com/cve/CVE-2026-89094) — "template expansion on files in .forgejo/template"; [Forgejo User Guide (16.0.5)](https://forgejo.org/docs/latest/user/) — TOC'de şablon sayfası yok |
| **Gitea** | Var (1.11+) | Depo "template" işaretlenir; yeni depo oluştururken şablon seçilir. `.gitea/template` içindeki glob'larla eşleşen dosyalarda `$REPO_NAME`, `$REPO_OWNER`, `$YEAR` gibi değişkenler genişletilir; `[expand]` / `[exclude]` bölümleri var. | [Gitea Docs — Template Repository](https://docs.gitea.com/usage/repository/template-repositories) — "Since Gitea 1.11, you can create template repositories"; değişken tablosu aynı sayfada |
| **Gitee** | Var (kurumsal) | Kurumsal çalışma alanında depo "管理 → 功能设置 → 模板仓库" ile işaretlenir; yeni depo açarken "使用模板仓库" seçilir. Sayfa `help.gitee.com/enterprise` altında; kişisel/Community akışında belgelenmiş değil. | [Gitee Help — 如何使用仓库模板？](https://help.gitee.com/enterprise/code-manage/%E6%9D%83%E9%99%90%E4%B8%8E%E8%AE%BE%E7%BD%AE/%E5%A6%82%E4%BD%95%E4%BD%BF%E7%94%A8%E4%BB%93%E5%BA%93%E6%A8%A1%E6%9D%BF) — "模板仓库支持企业成员可以将现有仓库设为模板" |
| **GitVerse** | Var | Depo ayarları → "Репозиторий" sekmesinde "Сделать репозиторий шаблоном" işaretlenir; depo diğer kullanıcılara şablon olarak görünür. | [GitVerse Docs — Создание репозитория-шаблона](https://gitverse.ru/docs/collaborative/repositories/guides/repository-workflow/create-repository-template) — "Отметьте чекбокс Сделать репозиторий шаблоном" |
| **Bitbucket** | Yok (yerleşik) | "Create repository" akışı yalnız proje, ad, görünürlük ve README seçimi sunar; şablon seçimi yok. Marketplace'teki "Repository Templates for Bitbucket" uygulaması **Bitbucket Server/Data Center** için; Cloud kapsamı dışında. | [Atlassian — Create a repository](https://support.atlassian.com/bitbucket-cloud/docs/create-a-repository/) — adımlarda şablon yok; [Marketplace — Repository Templates for Bitbucket](https://marketplace.atlassian.com/apps/1213038/repository-templates-for-bitbucket) — "works with Bitbucket Server 8.9.0 - 10.0.2, Bitbucket Data Center 8.9.0 - 10.3.2" |
| **SourceHut** | Yok | `git.sr.ht` dokümanı yeni depo, klonlama, patchset ve README/license akışlarını anlatır; şablon reposu mekanizması geçmez. Yeni proje için depo boş açılır, içerik `git push` ile gelir. | [man.sr.ht — git.sr.ht](https://man.sr.ht/git.sr.ht) — dokümanda "template" başlığı yok; [builds.sr.ht compatibility](https://man.sr.ht/builds.sr.ht/compatibility.md) |

### 2.2 Somut depolar, ajan yapılandırması ve Windows CI

| Platform | Somut depo (ajan kiti / spec-driven) | Yerleşik ajan yapılandırması | Windows CI | Kit için maliyet (değerlendirme) |
|---|---|---|---|---|
| **GitLab** | [gitlab.com/gitlab-org/search-team/artifacts](https://gitlab.com/gitlab-org/search-team/artifacts) — spec-driven; README "Read `specs/TEMPLATE.md` and `AGENTS.md`" diyor. [gitlab.com/ska-telescope/ska-ai-skills](https://gitlab.com/ska-telescope/ska-ai-skills) — `SKILL.md` tabanlı ajan skill kütüphanesi + `AGENTS.md`. | GitLab Duo `AGENTS.md`yi destekliyor: kullanıcı, proje ve alt dizin düzeyi; yeni konuşmalarda okunuyor. **Tier: Premium, Ultimate.** | GitLab.com hosted Windows runner: **Free, Premium, Ultimate**, **beta**; `saas-windows-medium-amd64`; varsayılan shell PowerShell; Windows 2022. | **Düşük-orta.** Hosting ve içerik değişmez; CI'ı PS 5.1 ile olduğu gibi çalıştırma şansı en yüksek. Özel şablon ve Duo/AGENTS.md için Premium gerekir. |
| **Codeberg / Forgejo** | [codeberg.org/goern/forgejo-mcp](https://codeberg.org/goern/forgejo-mcp) — kökte `AGENTS.md`. [codeberg.org/stf_format/stf_blender_extension_repository](https://codeberg.org/stf_format/stf_blender_extension_repository) — "Use this template" ile açılan şablon depo. | Yerleşik ajan yok; `AGENTS.md` yalnız metin. Forgejo için topluluk MCP sunucusu var. | Codeberg'in Woodpecker CI'ı **yalnız `linux/amd64`**; Forgejo Actions "limited ... open alpha". Barındırılan Windows yok. | **Yüksek.** Şablon iyi; ama PS 5.1 CI için kendi Windows runner'ı gerekir ve Codeberg'in yeni LLM politikası ajan kiti için risk. |
| **Gitea** | [gitea.com/gitea/gitea-mcp](https://gitea.com/gitea/gitea-mcp) — kökte `AGENTS.md` ([dosya](https://gitea.com/gitea/gitea-mcp/src/branch/main/AGENTS.md)). [gitea.com/gitea/go-sdk](https://gitea.com/gitea/go-sdk) — `AGENTS.md` kullanan resmî SDK. | Yerleşik ajan yok; resmî **Gitea MCP Server** var (40+ araç). | Gitea Runner Windows'u destekliyor: "Linux, macOS or Windows, or FreeBSD"; host modunda `pwsh`/`powershell`. Windows'ta Docker action'ları desteklenmiyor. | **Orta.** Kendi sunucunuzda template + Windows runner ile PS 5.1 korunur; barındırılan CI yok. |
| **Gitee** | [gitee.com/songtielei/OpenSpec](https://gitee.com/songtielei/OpenSpec) — spec-driven; `AGENTS.md` hand-off. [gitee.com/ai-large-model-tool/full-stack-skills-main](https://gitee.com/ai-large-model-tool/full-stack-skills-main) — kökte `AGENTS.md`. | Gitee'ye özgü yerleşik ajan yapılandırması doğrulanamadı; depolar `AGENTS.md` taşıyor. | Gitee Go var; dokümanda Windows runner geçmiyor. | **Yüksek / belirsiz.** Şablon kurumsal; CI ve ajan tüketimi için ek doğrulama gerekir. |
| **GitVerse** | [gitverse.ru/fielddev/repo_template](https://gitverse.ru/fielddev/repo_template) — organizasyon şablonu; `AGENTS.md` ve `docs/templates/` içeriyor. [gitverse.ru/kindman/sds-eng-skills](https://gitverse.ru/kindman/sds-eng-skills) — `SKILL.md` + `AGENTS.md`. [gitverse.ru/GudWin82/vibe-coding-protocols](https://gitverse.ru/GudWin82/vibe-coding-protocols) — `templates/AGENTS.md`. | GigaCode ajanı **`GIGACODE.md`** okuyor; `AGENTS.md` değil. Rules, Skills, MCP, subagent desteği var. | `.gitverse/workflows/`; GitHub Actions uyumlu; cloud/local/org runner; `act_runner`. Windows cloud runner doğrulanamadı. | **Orta.** Şablon ve CI iyi; ajan için `GIGACODE.md` kopyası gerekir. |
| **Bitbucket** | Kamuya açık somut `AGENTS.md` deposu bulunamadı. Rovo Dev dokümanı `AGENTS.md`yi proje hafızası olarak tarif ediyor. | Rovo Dev: proje hafızası `AGENTS.md` + `AGENTS.local.md`; Agentic Pipelines `rovo-config.yaml` / `.rovodev/config.yaml` ile yapılandırılıyor. | Windows **self-hosted** runner: PowerShell 5.0+, ücretsiz build dakikası; ajan hattı Linux `glibc 2.17`. | **Orta-yüksek.** Şablon yok; Windows runner kurulabilir; ajan hattı Linux olduğu için kitin PS 5.1 kısmı ayrı adımda kalır. |
| **SourceHut** | Kamuya açık somut `AGENTS.md` deposu bulunamadı. | Yerleşik ajan yok; yalnız Git/e-posta/patch akışı. | `builds.sr.ht` imajları Linux/BSD (Alpine, Arch, Debian, Fedora, FreeBSD, Guix, NetBSD, NixOS, OpenBSD, Rocky, Ubuntu); Windows yok. | **Yüksek.** Şablon yok, Windows CI yok; PS 5.1'i olduğu gibi çalıştırmak mümkün değil. |

## 3. Platform bulguları

### 3.1 GitLab

**(a) Şablon mekanizması.** GitLab'ın iki katmanı var:

- **Grup düzeyi:** Grup ayarlarında bir alt grup "Custom project templates" olarak seçilir; o alt gruptaki projeler, grup üyeleri yeni proje açarken şablon listesinde görünür. İç içe alt gruplardaki projeler listeye girmez. Kopyalama, proje export/import kapsamıyla aynıdır: branch'ler, commit'ler, tag'ler, issue/MR'lar, label'lar, milestone'lar, snippet'ler, release'ler ve CI/CD yapılandırması. Bu özellik **Premium, Ultimate** ([docs](https://docs.gitlab.com/user/group/custom_project_templates)).
- **Instance düzeyi:** Yalnız **Self-Managed** ve **Dedicated**; admin bir grubu şablon kaynağı olarak seçer. Built-in şablonlar varsayılan olarak tüm kullanıcılara açık, admin kapatabilir ([docs](https://docs.gitlab.com/administration/project_templates)).

Bu, GitLab.com'da ücretsiz bir kullanıcının **kendi özel şablonunu** grup/instance düzeyinde yayınlayamayacağı anlamına gelir; yalnız GitLab'ın hazır şablonları (Ruby, GitLab Pages vb.) Free planda kullanılabilir. [(docs)](https://docs.gitlab.com/user/group/custom_project_templates)

**(b) Somut depolar.** İki güçlü örnek:

- `gitlab.com/gitlab-org/search-team/artifacts`: GitLab'ın kendi Global Search ekibinin spec-driven deposu. README, "Every behaviour change ... starts with an approved and merged spec merge request" diyor ve katkıcıya "Read `specs/TEMPLATE.md` and `AGENTS.md` before writing anything" talimatını veriyor ([README](https://gitlab.com/gitlab-org/search-team/artifacts/-/blob/main/README.md)). Bu, `AGENTS.md` + spec şablonunun GitLab içinde gerçekten kullanıldığını gösteriyor.
- `gitlab.com/ska-telescope/ska-ai-skills`: SKAO'nun ajan skill kütüphanesi; her skill `SKILL.md` (name + description frontmatter) ve opsiyonel `reference.md` taşıyor; kökte `AGENTS.md` var ([repo](https://gitlab.com/ska-telescope/ska-ai-skills), [AGENTS.md](https://gitlab.com/ska-telescope/ska-ai-skills/-/blob/main/AGENTS.md)). Bu depo, bizim kitin `skills/` + `AGENTS.md` yapısına en yakın kamuya açık GitLab örneği.

**(c) Taşıma maliyeti.** İçerik açısından sıfır: GitLab düz Git deposu ve Markdown kabul ediyor; `AGENTS.md`, `skills/`, `templates/` aynen durur. Şablon tarafında maliyet var: özel şablon için Premium/Ultimate gerekir; Free planda "New project from template" yalnız built-in şablonları gösterir. CI tarafında GitLab avantajlı: GitLab.com hosted Windows runner **Free planda beta** ve varsayılan shell PowerShell ([docs](https://docs.gitlab.com/ci/runners/hosted_runners/windows)). Bu, `verify.ps1`i PS 5.1 ile olduğu gibi çalıştırma ihtimalini en yüksek kılan seçenek. Yine de runner'ın Windows 2022 imajında Windows PowerShell 5.1 mi yoksa PowerShell 7 mi geldiği ayrıca test edilmeli; doküman yalnız "PowerShell" diyor.

**Ajan tarafı.** GitLab Duo `AGENTS.md` specification'ını destekliyor; kullanıcı, proje ve alt dizin düzeyinde dosya kullanılabiliyor; yeni konuşmalar ve flow'lar dosyayı okuyor. Ön koşullar arasında Agent Platform ve VS Code 6.60+/JetBrains 3.26+/Duo CLI 8.47+ var. Dokümanın en başında **Tier: Premium, Ultimate** yazıyor ([docs](https://docs.gitlab.com/user/duo_agent_platform/customize/agents_md)). Yani `AGENTS.md` dosyasını Free repoya koymak mümkün, ama GitLab Duo'nun onu tüketmesi ücretli katman gerektiriyor.

### 3.2 Codeberg / Forgejo

**(a) Şablon mekanizması.** Codeberg, Forgejo üzerinde çalışıyor; Forgejo'da şablon deposu özelliği var. Codeberg'deki bir şablon deponun README'si aynen şöyle diyor: "Template repository to create and publish ... on any Forgejo instance"; "Press the `Use this template` button at the top"; "Check `Git content (Default branch)` and press `Create repository`" ([README](https://codeberg.org/stf_format/stf_blender_extension_repository)). Forgejo'nun `.forgejo/template` dosyasındaki glob'larla değişken genişlettiği, 2026-09 yayınlı CVE-2026-89094 kaydında geçiyor: "template expansion on files in .forgejo/template is mishandled" ([Tenable](https://www.tenable.com/cve/CVE-2026-89094)). Bu, özelliğin yalnız arayüzde değil motor tarafında da var olduğunu kanıtlıyor.

**Belge boşluğu.** Forgejo 16.0.5 kullanıcı rehberinin TOC'sinde "Repository templates" başlığı yok; "Repository" altında yalnız blame, branch protection, issue/PR templates, merge message templates, language detection, README badges, tags/releases ve webhooks var ([Forgejo User Guide](https://forgejo.org/docs/latest/user/)). Bu, özelliğin resmî kullanıcı dokümanında eksik olduğunu gösterir; "özellik yok" anlamına gelmez. Bu yüzden Codeberg/Forgejo için resmî doküman yerine arayüz + CVE + depo README'si kanıt olarak kullanıldı.

**(b) Somut depolar.**

- `codeberg.org/stf_format/stf_blender_extension_repository`: "Template repository" olarak tanımlanmış, "Use this template" akışını tarif eden gerçek bir şablon depo ([repo](https://codeberg.org/stf_format/stf_blender_extension_repository)).
- `codeberg.org/goern/forgejo-mcp`: Forgejo için MCP sunucusu; kökte `AGENTS.md` var ([repo](https://codeberg.org/goern/forgejo-mcp)). Bu depo ayrıca Codeberg'in yeni LLM politikası nedeniyle `git.b4mad.industries`e taşınmış; Codeberg'de yalnız read-only mirror kalmış. Bu, politika riskinin somut örneği.

**(c) Taşıma maliyeti.** Şablon tarafı iyi: depo "template" işaretlenir, yeni depo tek tıkla açılır. CI tarafı zayıf: Codeberg'in Woodpecker CI'ı **yalnız `linux/amd64`** hedefliyor; doküman "linux/amd64 is the sole build target" diyor ([Codeberg CI docs](https://docs.codeberg.org/ci)). Forgejo Actions ise "limited ... open alpha" olarak barındırılıyor; barındırılan Windows yok. Bu nedenle PS 5.1 kiti Codeberg'de barındırılan CI'da çalışmaz; ya `pwsh` 7'ye port ya da kendi Windows runner'ınız gerekir. Forgejo Runner'ın Windows ikilisi resmî releases sayfasında görünmüyor (0 release, 27 tag) ([releases](https://codeberg.org/forgejo/runner/releases)); bu yüzden Windows runner için resmî ikili doğrulanamadı.

**Politika riski.** Codeberg üyeliği iki öneriyi kabul etti; blog yazısı, "LLM ajanlarının özerk biçimde oluşturduğu projeler" ve "LLM ekosistemine ağır bağlı projeler"in artık hoş karşılanmayabileceğini söylüyor. Ayrıca "LLM-generated content is being restricted" uyarısı sitede görünüyor ([Codeberg blog](https://blog.codeberg.org/protecting-our-floss-commons-from-llms.html)). Bu, insan tarafından bakımı yapılan bir ajan kitini otomatik olarak yasaklamaz; ama Codeberg'i birincil yuva yapmayı riskli kılar.

### 3.3 Gitea

**(a) Şablon mekanizması.** Gitea 1.11'den beri şablon deposu destekliyor. Depo "template" işaretlenir; yeni depo oluştururken şablon seçilir. `.gitea/template` dosyasındaki glob'larla eşleşen dosyalarda değişkenler genişletilir: `YEAR`, `MONTH`, `REPO_NAME`, `TEMPLATE_NAME`, `REPO_DESCRIPTION`, `REPO_OWNER`, `REPO_LINK`, `REPO_HTTPS_URL`, `REPO_SSH_URL` vb. `PASCAL`, `SNAKE`, `KEBAB`, `CAMEL`, `LOWER`, `UPPER`, `TITLE` dönüştürücüleri var ([docs](https://docs.gitea.com/usage/repository/template-repositories)). Bu, bizim `{{ANS:...}}` placeholder'larımızla çakışmaz; `fill.ps1` zaten klon sonrası çalışıyor. Şablon yalnız dosyaları kopyalar; değişken genişletmesi istenirse `.gitea/template` ile ayrıca açılır.

**(b) Somut depolar.** `gitea.com/gitea/gitea-mcp` resmî Gitea MCP sunucusu; kökte `AGENTS.md` var ve bu dosya geliştirme komutlarını, mimariyi ve araç kategorilerini anlatıyor ([repo](https://gitea.com/gitea/gitea-mcp), [AGENTS.md](https://gitea.com/gitea/gitea-mcp/src/branch/main/AGENTS.md)). `gitea.com/gitea/go-sdk` ve `gitea.com/gitea/cli` de `AGENTS.md` taşıyor (arama sonuçları ve depo dosya listeleri). Bu, Gitea'nın kendi org'unda `AGENTS.md` standardını kullandığını gösteriyor.

**(c) Taşıma maliyeti.** Gitea kendi sunucunuzda çalışıyorsa en esnek seçenek: template repo + Gitea Actions + Windows runner. Gitea Runner "Linux, macOS or Windows, or FreeBSD" üzerinde çalışıyor; host modunda Windows'ta `pwsh` veya `powershell` kullanılabiliyor; ancak Windows host'larda Docker action'ları desteklenmiyor ([Gitea Runner](https://gitea.com/gitea/runner)). Bu, `verify.ps1` gibi saf PowerShell adımları için yeterli; Docker gerektiren adımlar için değil. Barındırılan Gitea.com'un CI runner'ı doğrulanamadı; bu yüzden kurumsal kullanımda kendi runner'ınızı varsayın.

**Ajan tarafı.** Gitea'nın yerleşik bir AI ajanı yok; resmî MCP sunucusu (`gitea-mcp`) ile dış ajanlar (Claude Code, VS Code, Cursor vb.) Gitea'ya bağlanıyor ([repo](https://gitea.com/gitea/gitea-mcp)). Yani `AGENTS.md` dosyası depoda durur, ama Gitea'nın kendisi onu okumaz; okuyan istemci ajanıdır.

### 3.4 Gitee

**(a) Şablon mekanizması.** Gitee'nin kurumsal yardım sayfası "模板仓库" (şablon deposu) özelliğini tarif ediyor: kurumsal üye mevcut bir depoyu şablon olarak işaretleyebiliyor; diğer üyeler bu şablondan aynı kodla yeni depo açabiliyor. Akış: depo → 管理 → 功能设置 → 模板仓库; yeni depo → 使用模板仓库 → şablon seç ([Gitee Help](https://help.gitee.com/enterprise/code-manage/%E6%9D%83%E9%99%90%E4%B8%8E%E8%AE%BE%E7%BD%AE/%E5%A6%82%E4%BD%95%E4%BD%BF%E7%94%A8%E4%BB%93%E5%BA%93%E6%A8%A1%E6%9D%BF)). Sayfa `enterprise` altında; kişisel/Community akışında aynı özellik belgelenmemiş. Bu yüzden "Gitee'de şablon var" derken kurumsal bağlamı belirtmek gerekir.

**(b) Somut depolar.** `gitee.com/songtielei/OpenSpec`: OpenSpec'in Gitee aynası; spec-driven akış (`proposal.md`, `specs/`, `design.md`, `tasks.md`) ve `openspec init` sonrası "managed AGENTS.md hand-off" içeriyor ([repo](https://gitee.com/songtielei/OpenSpec)). `gitee.com/ai-large-model-tool/full-stack-skills-main`: kökte `AGENTS.md` taşıyan bir skill koleksiyonu ([repo](https://gitee.com/ai-large-model-tool/full-stack-skills-main), [AGENTS.md](https://gitee.com/ai-large-model-tool/full-stack-skills-main/blob/master/AGENTS.md)). Bu iki depo, Gitee'de `AGENTS.md` ve spec-driven içeriğin barındığını gösteriyor; ancak ikisi de şablon deposu olarak işaretlenmiş değil.

**(c) Taşıma maliyeti.** Şablon özelliği kurumsal hesapla sınırlı; kişisel hesapta aynı akış doğrulanamadı. CI tarafında Gitee Go var; pipeline'lar stage/task/plugin modeliyle YAML'a yazılıyor ve Gitee Go dosyayı depoya otomatik commit ediyor ([Gitee Go quick start](https://help.gitee.com/gitee-go/quick-start)). Dokümanda Windows runner geçmiyor; bu yüzden PS 5.1'in barındırılan Gitee Go'da çalışacağı doğrulanamadı. Çin pazarı hedefi yoksa Gitee'yi birincil alternatif yapmak için yeterli kanıt yok.

### 3.5 GitVerse

**(a) Şablon mekanizması.** Depo ayarlarında "Сделать репозиторий шаблоном" (depoyu şablon yap) işaretlenir; depo diğer kullanıcılara şablon olarak açılır ([GitVerse Docs](https://gitverse.ru/docs/collaborative/repositories/guides/repository-workflow/create-repository-template)). Bu, Gitea/GitLab'daki "template repo" ile aynı fikir; ayrı bir alt grup veya instance ayarı yok.

**(b) Somut depolar.**

- `gitverse.ru/fielddev/repo_template`: organizasyon şablonu; README'de `backlog/`, `docs/templates/`, `architecture/`, `issues/_template.md`, `.github/workflows/` gibi bölümler var; "публичный шаблон для создания новых репо" olarak tanımlanmış ([repo](https://gitverse.ru/fielddev/repo_template)). Bu, GitVerse'ta gerçek bir şablon depo örneği.
- `gitverse.ru/kindman/sds-eng-skills`: `SKILL.md` manifestli ajan skill koleksiyonu; `AGENTS.md` / `.cursorrules` eşdeğeri ile UI görevlerinde yükleniyor ([repo](https://gitverse.ru/kindman/sds-eng-skills)).
- `gitverse.ru/GudWin82/vibe-coding-protocols`: `templates/AGENTS.md` ve artifact sürümleme dokümanları içeren vibe-coding protokolü ([docs](https://gitverse.ru/GudWin82/vibe-coding-protocols/content/main/docs/artifact-versioning.md)).

**(c) Taşıma maliyeti.** CI tarafı GitHub Actions'a yakın: workflow'lar `.gitverse/workflows/` altında YAML; jobs/steps/actions modeli var; cloud, local ve organizational runner'lar destekleniyor; `act_runner` kullanılıyor; FAQ "syntax ... generally compatible with GitHub Actions" diyor ([GitVerse CI intro](https://gitverse.ru/docs/cicd/introduction), [FAQ](https://gitverse.ru/docs/cicd/faq)). Bu, `.github/workflows/` dosyalarını büyük ölçüde taşınabilir kılar. Windows cloud runner olup olmadığı dokümanda net değil; bu yüzden PS 5.1 için ya Windows self-hosted `act_runner` ya da `pwsh` 7 portu gerekir.

**Ajan tarafı.** GitVerse'ın GigaCode ajanı `GIGACODE.md` okuyor: "GIGACODE.md — это файл конфигурации и инструкций для AI-агентов, работающих с проектом"; ajan görevden önce dosyayı otomatik arıyor ([GitVerse Docs](https://gitverse.ru/docs/ai/ai-assistant-gigacode/basic-terms/gigacode)). Bu, `AGENTS.md` ile aynı işlevi görüyor ama farklı ad; kiti GitVerse'a taşırken `AGENTS.md`yi `GIGACODE.md` olarak kopyalamak veya sembolik/duplicate tutmak gerekir. GigaCode'ın Rules, Skills, MCP ve subagent desteği var (doküman TOC'si).

### 3.6 Bitbucket

**(a) Şablon mekanizması.** Bitbucket Cloud'da yerleşik "şablondan yeni repo" yok. "Create a repository" dokümanı yalnız proje, repo adı, görünürlük ve "Include a README?" adımlarını listeliyor ([Atlassian](https://support.atlassian.com/bitbucket-cloud/docs/create-a-repository/)). Marketplace'teki "Repository Templates for Bitbucket" uygulaması yalnız **Bitbucket Server/Data Center** için; Cloud'da çalışmıyor ([Marketplace](https://marketplace.atlassian.com/apps/1213038/repository-templates-for-bitbucket)). Yani Bitbucket Cloud'da yerleşik yol yok; pratikte `git clone` + manuel yeniden adlandırma gerekir. Marketplace'te Cloud uyumlu bir uygulama olup olmadığı doğrulanamadı.

**(b) Somut depolar.** Kamuya açık, `AGENTS.md` taşıyan bir Bitbucket deposu aramada bulunamadı (`site:bitbucket.org "AGENTS.md"` ve varyantları sonuç vermedi). Bu, "Bitbucket'ta hiç yok" demek değil; yalnız kamuya açık örnek bulunamadı. Buna karşılık Atlassian'ın kendi Rovo Dev dokümanı `AGENTS.md`yi proje hafızası olarak tanımlıyor: "Project memory is stored in `AGENTS.md` and `AGENTS.local.md` in your workspace directories" ([Atlassian Rovo](https://support.atlassian.com/rovo/docs/use-memory-in-rovo-dev-cli)). Bu, Bitbucket'ın ajan tarafında standardı desteklediğini gösteriyor.

**(c) Taşıma maliyeti.** İki ayrı hat var:

- **Depo/CI:** Bitbucket Pipelines `bitbucket-pipelines.yml` kullanıyor; Windows runner **self-hosted** ve PowerShell 5.0+ gerektiriyor; build dakikaları ücretsiz ([Atlassian](https://support.atlassian.com/bitbucket-cloud/docs/set-up-runners-for-windows/)). Bu, PS 5.1 kiti için çalışabilir bir yol; ama runner'ı siz kurup bakımını yapmalısınız.
- **Ajan:** Bitbucket Agentic Pipelines, Rovo Dev'i konteynerde çalıştırıyor; Rovo Dev CLI "minimum `glibc 2.17`" istiyor ve Linux tabanlı imajlar öneriliyor ([Atlassian](https://support.atlassian.com/bitbucket-cloud/docs/rovo-dev-advanced-agentic-configuration/)). Yani ajan hattı Linux; PowerShell 5.1 orada doğrudan çalışmaz. `AGENTS.md` destekli Rovo Dev'i kullanmak isterseniz kitin ajan tarafını Linux/PowerShell 7 uyumlu hale getirmek veya `verify.ps1`i ayrı Windows runner adımına taşımak gerekir.

### 3.7 SourceHut

**(a) Şablon mekanizması.** `git.sr.ht` dokümanında şablon reposu mekanizması yok; yeni depo `git.sr.ht` üzerinden oluşturulur, içerik `git push` ile gelir. Doküman daha çok patchset, e-posta incelemesi, README/LICENSE ve push options üzerine ([man.sr.ht](https://man.sr.ht/git.sr.ht)). Bu, "şablon yok" demek için yeterli bir birinci elden kanıt; ayrıca `builds.sr.ht` tarafında da şablon reposu kavramı geçmiyor.

**(b) Somut depolar.** Kamuya açık, `AGENTS.md` taşıyan bir SourceHut deposu aramada bulunamadı. SourceHut'un kendi dokümanı ajan/LLM yapılandırmasından söz etmiyor; bu yüzden "yerleşik ajan desteği yok" diyoruz.

**(c) Taşıma maliyeti.** `builds.sr.ht` build imajları yalnız Linux/BSD dağıtımları: Alpine, Arch, Debian, Fedora, FreeBSD, Guix, NetBSD, NixOS, OpenBSD, Rocky, Ubuntu ([compatibility matrix](https://man.sr.ht/builds.sr.ht/compatibility.md)). Windows imajı yok. Bu nedenle PS 5.1 kiti SourceHut'ta olduğu gibi çalışmaz; `pwsh` 7 portu veya kendi Windows runner'ınız gerekir. Şablon da olmadığı için yeni proje açma tamamen manuel.

## 4. `AGENTS.md` standardı ve ajan desteği

### 4.1 Standart ne kadar yaygın?

`AGENTS.md` sitesi, formatı "A simple, open format for guiding coding agents" olarak tanımlıyor ve "used by over 60k open-source projects" diyor. Dosya düz Markdown; zorunlu alan yok; en yakın `AGENTS.md` dosyası kazanıyor. Site, standardın Agentic AI Foundation (Linux Foundation) tarafından yönetildiğini ve OpenAI Codex, Amp, Jules, Cursor, Factory gibi araçlarla birlikte geliştiğini söylüyor ([agents.md](https://agents.md/)). Bu, standartun forge'dan bağımsız olduğunu gösteriyor: dosya herhangi bir Git deposunda durabilir.

### 4.2 Platformların tüketimi

| Platform | `AGENTS.md` tüketimi | Ayrıntı |
|---|---|---|
| **GitLab** | Evet, ama ücretli | GitLab Duo user/project/subdirectory düzeyinde `AGENTS.md` okuyor; **Premium, Ultimate** ([docs](https://docs.gitlab.com/user/duo_agent_platform/customize/agents_md)). |
| **Bitbucket** | Evet (Rovo Dev) | Proje hafızası `AGENTS.md` + `AGENTS.local.md`; Agentic Pipelines ayrıca `rovo-config.yaml` / `.rovodev/config.yaml` kullanıyor ([Rovo memory](https://support.atlassian.com/rovo/docs/use-memory-in-rovo-dev-cli), [agentic config](https://support.atlassian.com/bitbucket-cloud/docs/rovo-dev-advanced-agentic-configuration/)). |
| **GitVerse** | Hayır; `GIGACODE.md` | GigaCode `GIGACODE.md` arıyor; `AGENTS.md` değil ([docs](https://gitverse.ru/docs/ai/ai-assistant-gigacode/basic-terms/gigacode)). |
| **Gitea** | Yerleşik ajan yok | `AGENTS.md` depoda durur; resmî MCP sunucusu dış ajanları bağlar ([gitea-mcp](https://gitea.com/gitea/gitea-mcp)). |
| **Codeberg / Forgejo** | Yerleşik ajan yok | `AGENTS.md` depoda durur; Forgejo için topluluk MCP sunucusu var ([forgejo-mcp](https://codeberg.org/goern/forgejo-mcp)). |
| **Gitee** | Yerleşik ajan doğrulanamadı | Depolar `AGENTS.md` taşıyor; platformun kendi ajan tüketimi doğrulanamadı ([OpenSpec](https://gitee.com/songtielei/OpenSpec)). |
| **SourceHut** | Yok | Dokümanda ajan/LLM yapılandırması geçmiyor ([man.sr.ht](https://man.sr.ht/git.sr.ht)). |

**Sonuç:** `AGENTS.md` "her forge'da aynı çalışan" bir standart değil; **dosya formatı** taşınabilir, **tüketim** platformun ajan ürününe bağlı. Bizim kitin `AGENTS.md` + `skills/` yapısı GitLab ve Bitbucket'ta anlamlı; GitVerse'ta `GIGACODE.md` kopyası gerekir; Gitea/Forgejo'da yalnız MCP üzerinden dış ajan okur.

## 5. Kiti taşıma maliyeti

### 5.1 PowerShell bağımlılığı

Kit 13 `.ps1` dosyası çalıştırıyor: `ask`, `fill`, `verify`, `new-project`, `init-project`, `new-template`, `new-kit`, `new-skill`, `new-skills`, `extend-skill`, `new-team`, `sync-kit`, `_lib`. `verify.ps1` markdown taramasını `[System.IO.File]::ReadAllText(..., UTF8)` ile yapıyor; yol ayırıcılarını `_lib.ps1` içinde `-replace '\\','/'` ile normalize ediyor. Bu kodun çoğu PowerShell 7'de Linux'ta çalışabilir; ancak test edilmedi. `AGENTS.md:191-193` PS 5.1'e özgü üç tuzağı kaydediyor: `tr-TR` altında `-match`/`-cmatch` farkı, harf duyarsız değişken adları ve BOM'suz `.ps1` dosyasının ANSI okunması. Bu tuzaklar Linux `pwsh` 7'de büyük ölçüde ortadan kalkar; yani Linux CI'a geçiş "kod değişmez" değil, "`pwsh` 7 ile bir kez uçtan uca çalıştır, çıkan farkları düzelt" işidir.

**En düşük maliyetli CI:** GitLab.com hosted Windows runner. Windows 2022 imajı, PowerShell varsayılan shell, Free plan, beta ([docs](https://docs.gitlab.com/ci/runners/hosted_runners/windows)). Burada `verify.ps1`i olduğu gibi çalıştırma şansı en yüksek; yine de imajdaki PowerShell sürümünü (`powershell.exe` mi `pwsh.exe` mi) ilk iş doğrulayın.

### 5.2 CI farkları

| Platform | CI yapılandırması | Barındırılan Windows | Kendi Windows runner'ı | PS 5.1'i olduğu gibi çalıştırma |
|---|---|---|---|---|
| **GitLab** | `.gitlab-ci.yml` | **Evet** (beta, Free+) | Evet | **Yüksek** (PowerShell varsayılan) |
| **Bitbucket** | `bitbucket-pipelines.yml` | Hayır (ajan Linux) | **Evet** (PS 5.0+) | **Orta** (runner kurulumu sizde) |
| **Codeberg** | Woodpecker / Forgejo Actions | Hayır (`linux/amd64`) | Doğrulanamadı | **Düşük** |
| **Gitea** | Gitea Actions | Doğrulanamadı | **Evet** (host modu, `pwsh`/`powershell`) | **Orta-yüksek** (Docker action'ları yok) |
| **Gitee** | Gitee Go | Doğrulanamadı | Doğrulanamadı | **Düşük / belirsiz** |
| **GitVerse** | `.gitverse/workflows/` | Doğrulanamadı | Evet (`act_runner`) | **Orta** (GitHub Actions uyumlu) |
| **SourceHut** | build manifest | Hayır | Hayır (Linux/BSD imajları) | **Düşük** |

### 5.3 Şablon ve ajan dosyası maliyeti

- **Şablon:** GitLab'da özel şablon için Premium/Ultimate; Gitea/Forgejo/GitVerse/Gitee(kurumsal) yerleşik; Bitbucket/SourceHut'ta yok. Bizim kit için şablon yalnız "dosyaları kopyala" işi; `fill.ps1` klon sonrası çalıştığı için Gitea'nın `$REPO_NAME` gibi değişkenlerine ihtiyaç yok. Bu yüzden şablon taşıma maliyeti düşük; asıl maliyet CI ve ajan dosyası.
- **Ajan dosyası:** GitLab/Bitbucket `AGENTS.md`; GitVerse `GIGACODE.md`; Gitea/Forgejo yerleşik ajan yok. GitVerse için `AGENTS.md`yi `GIGACODE.md` olarak kopyalamak veya iki dosyayı senkron tutmak gerekir; bu, R2/R6 gereği `verify.ps1`'e yeni bir kural eklemeyi gerektirir.
- **Politika:** Codeberg, LLM/ajan projelerini sınırlayan bir yöne gidiyor; ajan kiti için birincil yuva yapılmamalı ([blog](https://blog.codeberg.org/protecting-our-floss-commons-from-llms.html)).

## 6. Tavsiye

**Birincil alternatif GitLab.com olmalı:** düz Git deposu + `AGENTS.md` + `skills/` aynen taşınır; hosted Windows runner (beta, Free) sayesinde `verify.ps1` PS 5.1 ile en az değişiklikle çalışır. **Kalıcı ve ücretsiz şablon/ajan kiti için** kendi Gitea/Forgejo örneğinizde template repo + Windows runner kurun; Codeberg'i ajan kiti için birincil yuva yapmayın. Bitbucket yalnız Atlassian ekosisteminde anlamlı; SourceHut PS 5.1 için uygun değil.

Tek cümle: **Kiti önce GitLab.com'da ayna + Windows runner ile doğrula; ücretsiz kalıcı şablon istiyorsan kendi Gitea/Forgejo sunucuna template repo + Windows runner kur, Codeberg'i ajan kiti için birincil yapma.**

## 7. Doğrulanamayanlar ve açık sorular

- **Gitee Go Windows runner:** Gitee Go dokümanında Windows runner geçmiyor; barındırılan CI'ın PS 5.1 çalıştırdığı doğrulanamadı. Öneri: Gitee Go "构建环境" sayfasını ve plugin listesini incele.
- **GitVerse cloud runner Windows:** `.gitverse/workflows/` ve `act_runner` var; cloud runner'ın Windows imajı olup olmadığı dokümanda net değil. Öneri: GitVerse "Облачные раннеры" sayfasını oku.
- **Forgejo Runner Windows ikilisi:** Resmî releases sayfası 0 release/27 tag gösteriyor; Windows ikilisi doğrulanamadı. Öneri: Forgejo runner kaynak deposunun build matrix'ine bak.
- **Bitbucket'ta kamuya açık `AGENTS.md` deposu:** Arama sonuç vermedi; örnek yok. Öneri: Bitbucket kod araması veya bilinen Atlassian depolarının kök dosya listesini kontrol et.
- **GitLab Free'de `AGENTS.md` tüketimi:** Doküman Premium/Ultimate diyor; Free projede Duo Chat'in dosyayı okuyup okumadığı test edilmeli.
- **Codeberg ToS yorumu:** Blog, "LLM ekosistemine ağır bağlı projeler"in hoş karşılanmayabileceğini söylüyor; bunun insan bakımlı bir ajan kitine nasıl uygulanacağı hukuki/operasyonel bir yorum. Öneri: Codeberg ToS değişikliğini ve moderasyon örneklerini oku.
- **`verify.ps1`in GitLab Windows 2022'de PS 5.1 ile çalışması:** Doküman "PowerShell" diyor, sürüm belirtmiyor. Öneri: ilk pipeline'da `$PSVersionTable` ve `Get-Command powershell,pwsh` çıktısını al.

## 8. Kaynaklar

| Kaynak | URL | Ne için |
|---|---|---|
| GitLab — Custom project templates for groups | https://docs.gitlab.com/user/group/custom_project_templates | Grup şablonları, Premium/Ultimate, kopyalama kapsamı |
| GitLab — Project templates for your instance | https://docs.gitlab.com/administration/project_templates | Instance şablonları, Self-Managed/Dedicated |
| GitLab — AGENTS.md customization files | https://docs.gitlab.com/user/duo_agent_platform/customize/agents_md | Duo'nun AGENTS.md tüketimi, Premium/Ultimate |
| GitLab — Hosted runners on Windows | https://docs.gitlab.com/ci/runners/hosted_runners/windows | Free/beta Windows runner, PowerShell shell |
| GitLab — search-team/artifacts | https://gitlab.com/gitlab-org/search-team/artifacts/-/blob/main/README.md | Spec-driven + AGENTS.md örneği |
| GitLab — ska-ai-skills | https://gitlab.com/ska-telescope/ska-ai-skills | SKILL.md + AGENTS.md örneği |
| Codeberg — şablon depo README'si | https://codeberg.org/stf_format/stf_blender_extension_repository | "Use this template" akışı |
| Codeberg — forgejo-mcp | https://codeberg.org/goern/forgejo-mcp | AGENTS.md taşıyan depo, LLM politikası örneği |
| Codeberg — LLM politikası | https://blog.codeberg.org/protecting-our-floss-commons-from-llms.html | Ajan/LLM projelerine yaklaşım |
| Codeberg — CI docs | https://docs.codeberg.org/ci | Woodpecker linux/amd64, Forgejo Actions alpha |
| Forgejo — User Guide | https://forgejo.org/docs/latest/user/ | Şablon sayfasının TOC'de olmaması |
| Forgejo — Runner configuration | https://forgejo.org/docs/latest/admin/actions/configuration/ | docker/lxc/host label'ları |
| Forgejo — runner releases | https://codeberg.org/forgejo/runner/releases | Windows ikilisi doğrulaması |
| Tenable — CVE-2026-89094 | https://www.tenable.com/cve/CVE-2026-89094 | `.forgejo/template` değişken genişletmesi |
| Gitea — Template Repository | https://docs.gitea.com/usage/repository/template-repositories | 1.11+, `.gitea/template`, değişkenler |
| Gitea — Runner | https://gitea.com/gitea/runner | Windows host modu, PowerShell |
| Gitea — gitea-mcp | https://gitea.com/gitea/gitea-mcp | Resmî MCP, AGENTS.md |
| Gitea — gitea-mcp AGENTS.md | https://gitea.com/gitea/gitea-mcp/src/branch/main/AGENTS.md | AGENTS.md içeriği |
| Gitee — 如何使用仓库模板？ | https://help.gitee.com/enterprise/code-manage/%E6%9D%83%E9%99%90%E4%B8%8E%E8%AE%BE%E7%BD%AE/%E5%A6%82%E4%BD%95%E4%BD%BF%E7%94%A8%E4%BB%93%E5%BA%93%E6%A8%A1%E6%9D%BF | Kurumsal şablon deposu |
| Gitee — Gitee Go quick start | https://help.gitee.com/gitee-go/quick-start | Pipeline/stage/task/plugin modeli |
| Gitee — OpenSpec | https://gitee.com/songtielei/OpenSpec | Spec-driven + AGENTS.md örneği |
| Gitee — full-stack-skills | https://gitee.com/ai-large-model-tool/full-stack-skills-main | AGENTS.md örneği |
| GitVerse — şablon repo | https://gitverse.ru/docs/collaborative/repositories/guides/repository-workflow/create-repository-template | "Сделать репозиторий шаблоном" |
| GitVerse — CI/CD intro | https://gitverse.ru/docs/cicd/introduction | `.gitverse/workflows/`, runner'lar |
| GitVerse — CI/CD FAQ | https://gitverse.ru/docs/cicd/faq | GitHub Actions uyumu, `act_runner` |
| GitVerse — GigaCode / GIGACODE.md | https://gitverse.ru/docs/ai/ai-assistant-gigacode/basic-terms/gigacode | `GIGACODE.md` standardı |
| GitVerse — fielddev/repo_template | https://gitverse.ru/fielddev/repo_template | Şablon depo örneği |
| GitVerse — kindman/sds-eng-skills | https://gitverse.ru/kindman/sds-eng-skills | SKILL.md + AGENTS.md örneği |
| GitVerse — vibe-coding-protocols | https://gitverse.ru/GudWin82/vibe-coding-protocols | `templates/AGENTS.md` örneği |
| Bitbucket — Create a repository | https://support.atlassian.com/bitbucket-cloud/docs/create-a-repository/ | Şablon seçeneğinin olmaması |
| Bitbucket — Repository Templates (Marketplace) | https://marketplace.atlassian.com/apps/1213038/repository-templates-for-bitbucket | Yalnız Server/Data Center |
| Bitbucket — Windows runners | https://support.atlassian.com/bitbucket-cloud/docs/set-up-runners-for-windows/ | Self-hosted Windows, PS 5.0+ |
| Bitbucket — Rovo Dev agentic config | https://support.atlassian.com/bitbucket-cloud/docs/rovo-dev-advanced-agentic-configuration/ | `.rovodev/`, glibc 2.17 |
| Rovo — Memory in Rovo Dev CLI | https://support.atlassian.com/rovo/docs/use-memory-in-rovo-dev-cli | `AGENTS.md` proje hafızası |
| SourceHut — git.sr.ht | https://man.sr.ht/git.sr.ht | Şablon mekanizması yok |
| SourceHut — build images | https://man.sr.ht/builds.sr.ht/compatibility.md | Linux/BSD imajları, Windows yok |
| AGENTS.md | https://agents.md/ | 60k+ proje, LF, format kuralları |
| Yerel — AGENTS.md §8 | `AGENTS.md:191-193` | PS 5.1 tr-TR/BOM tuzakları |
| Yerel — verify.ps1 | `scripts/verify.ps1:1-25` | UTF-8 okuma, kök çözümleme |
| Yerel — _lib.ps1 | `scripts/_lib.ps1:40-45` | Yol ayırıcı normalizasyonu |
