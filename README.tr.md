<p align="center">
  <img src="assets/logo.svg" alt="Keel" width="160">
</p>

<h1 align="center">Keel</h1>

<p align="center">
  <b>Yapay zekâ ajanlarıyla yürüyen projeler için hazır çalışma düzeni.</b><br>
  Ajan kaldığı yeri bilir, adım atlamaz, işi kanıtıyla bitirir; karar sende kalır.
</p>

<p align="center">
  <a href="README.md">English</a> ·
  <b>Türkçe</b> ·
  <a href="LICENSE">MIT</a> ·
  Node.js ≥ 18
</p>

---

## Keel nedir?

Keel, makineye bir kez kurulan ve projeleri dışarıdan yöneten bir **CLI harness ve çalışma çerçevesi**: kurallar, şablonlar, kontrol listeleri, Domain Pack'ler ve bunları uygulatan komutlar. Claude Code, Codex, Kiro, Devin, Cursor, Antigravity gibi hangi ajanı kullanırsan kullan, hepsi aynı düzeni ve `~/.keel/workspaces/<id>/` altındaki ortak hafızayı okur; proje bir ajandan diğerine geçince iş baştan anlatılmaz.

Sen ne istediğini söylersin. Keel ajana nerede kaldığını, ne yapması gerektiğini ve neyin eksik olduğunu gösterir; test, belge ya da onay eksikse kaydı (veya Git'siz `vcs: none` alanlarda teslimi) durdurur.

Motor bilgisayarda tek yerde (`keel-kit`) durur, süreç hafızası `~/.keel/` altında saklanır, ürün repoları temiz kalır. Eski kopyalı (`lite`/`full`) projeler geriye dönük çalışmaya devam eder. Keel'in kendisi de aynı kurallarla geliştirilir.

## Neden var?

Yapay zekâ ajanları hızlı kod yazar ama unutur, atlar ve "bitti" demeyi sever. Keel bunları önlemek için var:

| Yaşanan sorun | Keel ne yapar? |
|---|---|
| Yeni sohbet, dün ne yapıldığını bilmez | Durumu ve sıradaki işi projede saklar, başlarken gösterir |
| Ajan isteği yanlış anlar, sonradan fark edilir | Ne istediğini ve ne anladığını baştan yazdırır |
| Test koşmadan "bitti" der | Başarılı test sonucu yoksa kodu kaydettirmez |
| Kod değişir, belge eski kalır | Yeni özelliği belgesi olmadan geçirmez |
| Sormadan sürüm çıkarır | Sürüm için senin onayını ister |
| Her projede düzen baştan kurulur | Aynı düzeni tek komutla kurar ve günceller |

## Keel'e iki açıdan bak

Keel'i anlamak için iki soru yeter. Cevapları birbirini tamamlar:

| Açı | Soru | Cevap |
|---|---|---|
| [Hiyerarşik topoloji](#topoloji) | Ne nerede durur, kim kime bağlıdır? | Keel → bilgisayar → proje → oturum → iş |
| [İşlem akışı](#akis) | Bir istek nasıl işe, iş nasıl sürüme dönüşür? | Açılış → plan → yapım → commit → kapanış → sürüm |

Topoloji düzenin **yerini**, akış o yerde olan **hareketi** gösterir. İkisinin birleştiği tablo [aşağıda](#kesisim).

<a id="topoloji"></a>

## 1. Hiyerarşik topoloji

![Keel bilgisayara kurulur, projelere kopyalanır; her projede oturumlar, her oturumda işler vardır](assets/topoloji.svg)

| Basamak | Ne taşır | Üstüyle bağı |
|---|---|---|
| **1.&nbsp;Motor (`engineRoot`)** | Kurulu `keel-kit` CLI, kurallar, şablonlar, şemalar, çekirdek skill'ler, yerleşik `packs/ops-generic/` ve MCP sunucusu | Salt-okunur; `npm install -g keel-kit` (veya `npm run release:local`) ile yenilenir |
| **2.&nbsp;Süreç deposu (`stateRoot`)** | `~/.keel/registry.json`, `settings.json`, özel `packs/` ve izole `workspaces/<id>/` (`queue`, `instructions`, `lessons`, `sessions`, `chats`, `deliveries`) | Motor güncellense de silinmez; `keel export` / `import` ile taşınır |
| **3.&nbsp;Proje (`projectRoot`)** | `thin` (varsayılan): yalnız `keel.json`, kısa `AGENTS.md`, `CONTEXT.md` ve `docs/`. `attached` (sıfır-iz): hiçbir Keel dosyası yok | `keel attach` ile bağlanır (eski `lite`/`full` hâlâ çalışır) |
| **4.&nbsp;Oturum** | Ajanın kilitlediği dosyalar; paralelde ayrı git worktree + dal ve posta kutusu (`mail.jsonl`) | `stateRoot/.agents/sessions.json` içinde durur, `develop`'a birleşir |
| **5.&nbsp;İş** | Yazılı istek (`T-YYYYMMDD-NN`), sıradaki iş (`Q-NNN`, paralel `claim`/`assign`) ve bağlı commit/teslim | Her commit (`vcs: git`) ya da teslim (`vcs: none`) bir kayda bağlanır |

**Üç kök birbirinden ayrılır** (ayrıntı: [Harness Runtime](docs/harness-runtime.md) (EN)):

| Kök | Varsayılan yer | Keel güncellenince ne olur |
|---|---|---|
| `engineRoot` | Global npm `keel-kit` paketi | Tek hamlede yenilenir; hedef repolarda diff çıkmaz |
| `stateRoot` | `~/.keel/workspaces/<id>/` (`KEEL_STATE_DIR`) | Dokunulmaz; tüm geçmiş, kuyruk, oturum ve özel pack'ler kalır |
| `projectRoot` | Ürün reposu ya da işletme klasörü | Dokunulmaz; yalnız `keel.json`, kısa `AGENTS.md`, `CONTEXT.md` (`thin`) veya sıfır dosya (`attached`) |

**Yön kuralları:**

- **Kural yukarıdan aşağı iner.** Ortak kusur bir kez Keel kaynağında düzeltilir, global paket yenilenir ve bağlı her proje anında güncel sürümden çalışır.
- **Karar aşağıdan yukarı kazanır.** Senin mesajın her dosyanın üstündedir; dosyalar arasında çalışılan klasöre en yakın `AGENTS.md` geçerlidir.
- **Çekirdek sektörden bağımsızdır.** Yazılım (`vcs: git`) ve yazılım dışı işletme/operasyon (`vcs: none`) aynı motoru dış Domain Pack'lerle (`keel pack`) kullanır.
- **Yedek taşınabilirdir.** Komple makine (`keel export --all`) ya da tek proje (`keel export <klasör>`) yedeği `keel import` ile yeni PC'ye geri yüklenir.

<a id="akis"></a>

## 2. İşlem akışı

![Açılıştan sürüme altı adım; her adımda senin, ajanın ve Keel'in yaptığı iş](assets/islem-akisi.svg)

| Adım | Ne olur | Komut |
|---|---|---|
| **1.&nbsp;Açılış** | Ajan durumu, yarım kalan işi, çekirdek/pack skill'lerini ve eksikleri okur | `keel open --task "<istek>"` |
| **2.&nbsp;Plan** | İstek ve anlaşılan yazılır; iş sıraya girer (paralelde `claim`/`assign`) | `keel instruction add` · `queue add` · `queue start\|claim\|assign` |
| **3.&nbsp;Yapım** | Kod, test ve belge birlikte değişir; test kanıtı `stateRoot`'a yazılır | `keel step run -- <test>` |
| **4.&nbsp;Commit / Teslim** | Kapılar `.git/hooks/` köprüsünden (`vcs: git`) ya da teslim kontrolünden (`vcs: none`) geçer | `keel checkpoint` · `keel deliver` |
| **5.&nbsp;Kapanış** | İstek kapanır, durum ve devir notu yazılır, açıksa sohbet dökümü işlenir | `keel close` |
| **6.&nbsp;Sürüm** | Numara önerilir; onayınla `master`'a birleşir ve etiketlenir | `keel release` · `sprint close <NNN>` |

Commit adımından geçmeyen iş yapıma döner. Küçük iş plan adımını gerekçeyle atlayabilir, ama en çok 100 kod satırında. İlk beş adım her iş için, sürüm adımı yalnız yayımlarken çalışır.

Üç şey hep senindir: geri alınamaz işlemler, internetteki depoya gönderim ve sürüm onayı.

<a id="kesisim"></a>

## İki açı nerede birleşir

Akışın her adımı topolojinin bir basamağında çalışır, orada kalıcı bir iz bırakır ve eksikse durur:

| Adım | Basamak | Bıraktığı iz | Eksikse ne durur |
|---|---|---|---|
| Açılış | Oturum | `stateRoot/.agentwork/adim.json` açılış izi | Son 24 saatte açılış yoksa commit |
| Plan | İş | `stateRoot/.agents/instructions.md`, `queue.md` | Yazılı isteğe bağlanmayan commit |
| Yapım | İş | Test sonucu (`stateRoot`), değişen belge | Testi ya da belgesi eksik commit |
| Commit / Teslim | Proje | `T-…` / `Q-…` bağlı commit (`vcs: git`) veya `deliveries.md` (`vcs: none`) | Gizli anahtar, ajan kimliği ya da sürüm dalında günlük iş |
| Kapanış | Oturum → proje | `CONTEXT.md`, `docs/handoff.md`, sohbet özeti | Açık isteği olan kapanış; güvensiz push |
| Sürüm | Proje | Onay kaydı, etiket, `stateRoot/.agents/archive/<sürüm>/` | Onayı, testi ya da gereken incelemesi olmayan sürüm |
| Güncelleme | Motor → makine | Global `keel-kit` paket sürümü | Normal harness güncellemesinde repoda diff gerekmez |

Bu yüzden yeni bir sohbet ya da başka bir ajan kaldığı yeri bulur: bilgi sohbette değil, basamağındaki dosyadadır.

Keel bir ajan ya da yapay zekâ modeli değildir; kullandığın aracın yanında duran dosya ve komutlardır. Ajanın seni doğru anladığını ya da testin yeterli olduğunu ölçemez. Sınırlar ve kapıların tam listesi: [Working guide](docs/working-guide.md) (EN).

<a id="karar-matrisi"></a>

## Karar matrisi

Üçüncü bakış açısı: "durum → karar → komut". Ajanın ne yapacağı sorusunu tek tabloda cevaplar:

| Durum | Karar | Komut / skill |
|---|---|---|
| Doğrulama kırmızı (`verify` FAIL) | Önce kök neden, sonra düzeltme; semptomu susturma | `audit-triage` |
| Kod/kontrat değişti, adım bitti | Test kanıtı ve belge aynı commit'te | `step run -- <test>` → `checkpoint` |
| Araya ayrı istek girdi | Aktif iş bitmeden geçilmez; sıraya yazılır | `queue add` → bitince `queue done` |
| Hata Keel kaynaklı, projede görünüyor | Keel'i kökünde düzelt, projeye taşıma ile geçir | `sync` / `upgrade <proje>` |
| Mod, dal, paket, yetenek seçimi | Seçimi kimin verdiğiyle kaydet | `step approve <ad> --by user` |
| Geri alınamaz işlem ya da kapsam değişikliği | Tek soru sor, onay al | kullanıcı |
| Bilgi emin değil | Uydurma; `[?]` ile işaretle | `CONTEXT.md` açık sorular |
| Oturum ya da iş bitiyor | Devir dosyaları, sohbet özeti, kapsam bırakma | `close` zinciri |
| Sürüm isteniyor | Numarayı ajan önerir, kullanıcı onaylar | `release` |
| Aynı ihtiyaç ikinci kez geldi | Geçici betik değil kalıcı araç | `toolbox new` |
| Başka ajanla paralel çalışma | Kapsam kilidi almadan yazma | `session start --scope` |

## Nasıl görünür?

Ajan işe başlarken durumu ve sıradaki adımı okur. Görüntüler bir deneme projesinin gerçek çıktısıdır, bazı satırlar çıkarıldı:

![Açılış raporu](assets/ornek-acilis.svg)

Belge eksikse commit durur ve ne yapılacağı yazılır:

![Belgesi eksik commit duruyor](assets/ornek-kapi.svg)

## Hızlı başlangıç

```bash
# 1) Keel CLI'yi makineye global kur (Node 18+, PowerShell gerekmez)
npm install -g github:cihadkocasahan/keel

# 2) Varsayılanları bir kez yapılandır (etkileşimli veya bayraklarla; isteğe bağlı --chat-hooks)
keel setup

# 3) Projeyi bağla (varsayılan thin, sıfır-iz için --mode attached)
cd /proje/yolu
keel attach
keel open --task "ilk iş"

# Git gerektirmeyen işletme / operasyon klasörü:
keel attach /isletme/yolu --pack ops-generic
```

Mevcut eski `lite`/`full` projeyi kayıpsız geçirmek için:

```bash
keel attach /eski/proje --migrate --dry-run
keel attach /eski/proje --migrate
```

Detaylar: [Kurulum](#bilgisayara-kurulum) · [Harness Runtime](docs/harness-runtime.md) (EN) · [Komutlar](#komutlar)

## İhtiyaca göre komut

| İhtiyaç | Komut |
|---|---|
| Yeni proje aç | `keel.mjs init "<Ad>" --path <klasör> --stack <stack> --git` |
| Eski projeyi hizala | `keel.mjs align <klasör> --dry-run` → `--apply` |
| Keel güncellemesini projelere taşı | `keel.mjs upgrade <proje> --dry-run` → uygula · `keel.mjs sync --external <proje>` |
| Yeni skill / ekip üret | `keel.mjs new-skill "<Ad>"` · `keel.mjs new-team "<Ad>"` |
| Yeni doküman şablonu tasarla | `keel.mjs new-template designer/briefs/<paket>.json` |
| Yeni alt-Keel doğur | `keel.mjs new-keel "<Ad>"` |
| Makine denetimi | `keel.mjs verify` → **0 FAIL** olmadan iş bitmez |
| Oturumu aç / kapat | `keel.mjs open --task "<istek>"` · `keel.mjs close` |
| İsteği ve anlaşılanı kaydet | `keel.mjs instruction add` · `correct` · `done` |
| Hangi adım ya da seçim atlandı | `keel.mjs step list` · `step check` |
| Testi kanıt bırakarak koş, kapılı commit at | `keel.mjs step run -- <test>` · `keel.mjs checkpoint` |
| Skill, plugin, MCP, ekip, hook, izin, eval gibi ihtiyaçlara karar ver; ihtiyaç değişince yeniden sor | `keel.mjs capability list` · `decide` · `add` |
| Kararları ve iş sırasını tut | `keel.mjs decision` · `queue` · `adr` |
| Sohbetin özetini ve dökümünü sakla; sohbet hook'u açıksa Claude Code, Codex ve Devin dökümü kendiliğinden yazar | `keel.mjs chat save --name <konu>` |
| Burası Keel mi ürün mü, hangi durumda, ne zaman yükseltildi | `keel.mjs identity` |
| Hatadan çıkan dersi çözümüyle yaz | `keel.mjs lesson add` · `lesson check` |
| Testleri yerel Linux konteynerinde dene (Docker isteğe bağlı) | `keel.mjs linux -- "<test>"` |
| Doğru skill seçiliyor mu, MCP sunucusu cevap veriyor mu, dış skill güvenli görünüyor mu | `keel.mjs capability try skill` · `try mcp` · `scan <klasör>` |
| Hangi hazır araç işe yarar (isteğe bağlı, Keel kurmaz) | `keel.mjs capability tool` |
| Ajanın başlarken okuduğu metin ne kadar, sınırı aştı mı | `keel.mjs load` |
| Yayımlanmamış işi, önerilen sürümü ve eksik şartları gör | `keel.mjs release` |
| Aynı anda birden çok ajan | `keel.mjs session start` (kapsam kilidi, ayrı çalışma ağacı) |

## Akışı tamamlayan kurallar

Kapılar yeni projelerde açık gelir. Yukarıdaki akışın yanında şunlar da çalışır:

- Düzeltilen istek ve geri alınan değişiklik ders defterine girer; aynı hatayı bir daha yapmamak için çözümüyle yazılır.
- Yeni Keel sürümü çıkınca açılış raporu tek satır haber verir; güncellemeye sen karar verirsin (`KEEL_SURUM_KONTROL=0` kapatır).
- Sürüm çıkınca kapanan istek ve işler sürüm klasörüne arşivlenir; açık işler tek yerde kalır.
- Komut çalışınca ilgili skill'in kısa kontrol listesi bir kez görünür; ajan doğru kuralı aramak zorunda kalmaz.
- Mod, dal stratejisi ve paket gibi seçimler kimin verdiğiyle kayıtlıdır; eksik seçimle sürüm çıkmaz.
- Herkese açık işaretlenen depoya başka proje adı, gerçek e-posta ve yerel yol girmez.
- İçerik denetimleri (`verify` link, placeholder, i18n) `.gitignore` ve `.agents/verify.ignore` desenlerini atlar; vendored klasörler gürültü üretmez.
- Her projeye giden çekirdek skill'ler: `ortam-kurulum` (`env.mjs`), `sistem-analiz` (`analyze.mjs`) ve `is-degerlendirmesi` (iş öncesi danışman bloğu).

Kurulumda `--no-sdlc` kapıları kapatır.

## Dokümantasyon

- [Harness Runtime](docs/harness-runtime.md) (EN) — 4 katmanlı topoloji (`engineRoot`/`stateRoot`/`projectRoot`), `thin`/`attached`, `--migrate`, Domain Pack, `setup`/`export`/`import`, paralel kuyruk
- [Working Guide](docs/working-guide.md) (EN) — oturum açılışından kapanışına akış, kapılar, arşiv, ders defteri, sohbet kaydı
- [How to Update Docs](docs/how-to-update.md) (EN) — `doc-check --strict` ve MkDocs sitesi
- [Project Team & Acceptance](docs/project-workflow.md) (EN) — ekip ataması ve kabul döngüsü
- [MCP Sunucusu](mcp/README.md) — 15 stdio aracı (`keel_open`, `keel_queue`, `keel_workspaces`, `keel_workspace_info`, `keel_verify`, …) ve MCP `2026-07-28` / `2024-11-05` desteği
- [Mimari Karar Kayıtları (ADR)](docs/adr/README.md) — tüm ADR dizini ([ADR 0053](docs/adr/0053-harness-runtime.md) dahil)

## Keel deposunun klasörleri

Topolojinin en üst basamağı, yani bu depo:

```
AGENTS.md            ajan sözleşmesi — her ajanın ilk okuduğu dosya
CONTEXT.md           canlı durum — açılışta oku, kapanışta yaz
.agents/             kurallar (verify TSV), personalar, iş akışı, şemalar, kuyruk
templates/           anchor'lı markdown şablonları (PRD, spec, mimari…)
packs/               yerleşik Domain Pack'ler (ops-generic/, vcs: none)
skills/              yetenekler (SKILL.md) — çekirdek, harness-architect + stack paketleri
teams/               ekipler (TEAM.md + members/)
payload/             eski kopyalı yük: payload.json + lite/*.tpl
scripts/             keel.mjs + lib/ — tüm komutların tek girişi
designer/            şablon tasarım katmanı (briefs/) + üretim hattı
docs/adr/            Keel'in kendi karar kayıtları
modes/               proje türleri: önerilen paket, rol, kapı ve sorular
mcp/                 Keel komutlarını sunan MCP sunucusu
research/            tasarım araştırmaları
migrations/          sürüm göçleri · tests/ — Keel testleri (node --test)
assets/              logo ve statik varlıklar
```

Bir projenin kökünde `agent.config.json` (künye) durur: hangi Keel, hangi sürüm, hangi şablonlarla üretildi — böylece `upgrade` neyin değişebileceğini bilir, projenin kendi dokümanlarına dokunmaz.

## Keel'i büyütmek

Doküman, skill ve proje elle kopyalanmaz; Keel üretir. Şablondaki zorunlu bölüm boş kalırsa `keel.mjs verify` bunu yakalar.

1. **Kütüphane** — "şu iş için skill/ekip lazım" → `new-skill`, `new-team`, `new-skills`
2. **Tasarım** — "yeni doküman tipi lazım" → brif JSON → şablon + şema (`new-template`)
3. **Fabrika** — "bu makineyi çoğalt" → `new-keel` (Keel'in kopyası kendi şablonunu/projesini üretir)
4. **Proje** — "şu alanda proje aç" → `init` / `align` + `ask → fill → verify` doküman hattı
5. **Tazeleme** — Keel kökünde düzelt, `upgrade`/`sync` ile tüm projelere taşı

## Doküman üretim zinciri

```
.agents/schemas/X.json ──ask──▶ .answers/X.json ──fill──▶ docs/X.md
        (sorular)              (cevaplar)           (anchor'lı çıktı)
```

Cevaplar `.answers/` altında saklanır; aynı soruları tekrar sormadan `fill` yeniden çalıştırılabilir. Doğrulama `keel.mjs verify` ile: şema–şablon paritesi, zorunlu anchor'lar, terminoloji, encoding.

## Neden bu yapı?

Tek bir resmî evrensel şablon yok; oturmuş katmanlar var ve Keel onları birleştirir:

| Katman | Referans | Karşılığı |
|---|---|---|
| Ajan giriş sözleşmesi | [AGENTS.md](https://agents.md/) | `AGENTS.md` + `templates/project-agents.md` |
| Yaşayan durum | de-facto pratik | `CONTEXT.md`, `docs/handoff.md`, `CHANGELOG.md` |
| Süreç iskeleti | [GitHub Spec Kit](https://github.com/github/spec-kit) | `.agents/workflows/lifecycle.md` |
| Standart/persona enjeksiyonu | Agent OS, BMAD | `.agents/personas/`, `.agents/rules/` |
| Şablon + soru-cevap | BMAD elicit | `.agents/schemas/` + `keel.mjs ask/fill` |
| Yetenek paketleme | [Agent Skills](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) | `skills/`, `teams/*/members/` |
| Karar kaydı | ADR | `docs/adr/` |

## Bilgisayara kurulum

Keel bir kez kurulur; ajan araçları ve projeler Keel'i nerede olursan ol bulur (`KEEL_HOME` → `~/.keel` → kaynak klasör sırası). Node 18+, ek bağımlılık yok.

```bash
node scripts/keel.mjs install --claude --codex   # araç seç (veya --all, --dry-run)
node scripts/keel.mjs install --list             # kurulu araçlar
node scripts/keel.mjs uninstall                  # geri al
```

### Harness / CLI kipi (`thin`, `attached`, Domain Pack ve yedekleme — ADR 0053)

Keel'i makineye global kur (kaynak depodan bağımsız) ve bir kez yapılandır:

```bash
# 1) GitHub'dan global kurulum (veya yerel klondan npm run release:local)
npm install -g github:cihadkocasahan/keel
# Daha sonra tek komutla güncelle:
keel update
# (veya: keel update --tag vX.Y.Z · keel update --branch develop · keel update --local)

# 2) Yapılandırma (etkileşimli sorular veya parametrelerle)
keel setup
keel setup --default-mode thin --lang auto --committer-name "Ad Soyad" --committer-email "ad@ornek.com"
# Windows + npm kurulumu: setup kısıtlı PowerShell betik iznini algılar
# (keel.ps1 shim'i çalışmaz) ve RemoteSigned önerir ya da doğrudan uygular:
keel setup --ps-policy remote-signed
```

İhtiyacına göre çalışma alanını bağla:

```bash
keel attach <proje>                                  # thin (varsayılan: keel.json + kısa AGENTS.md + CONTEXT.md projede)
keel attach <proje> --mode attached                  # sıfır-iz (hedef depoya tek dosya bile yazılmaz)
keel attach <isletme> --pack ops-generic             # yazılım dışı işletme / operasyon klasörü (vcs: none, Git gerekmez)
keel pack init "<Ad>" --domain <alan> --vcs none     # sektöre / işletmeye özel dış Domain Pack üret
keel attach <eski-proje> --migrate --dry-run         # eski lite/full projeden kayıpsız geçiş önizlemesi
keel workspaces                                      # makinedeki tüm bağlı workspace'leri listele
keel upgrade --all --dry-run                         # Keel güncellenince bağlı projelerin önizlemesi; sonra --dry-run olmadan
keel upgrade <proje> --fix-links                      # attached: taşınan CONTEXT.md'ye giden kırık bağlantıyı düz metne çevirir
```

Format veya yeni PC için komple ya da proje bazlı yedekleme:

```bash
keel export --all --out ./keel-yedek                 # tüm workspaces, özel pack'ler, registry ve ayarlar
keel export <proje> --out ./proje-yedek              # yalnız tek projenin hafızası
keel setup --from-backup ./keel-yedek --non-interactive
keel import ./proje-yedek --project <yeni-yol>       # yeni PC'de farklı klasör yoluna bağlayarak geri yükle
```

Süreç kayıtları (`queue`, `instructions`, `lessons`, `sessions`, `chats`, `graph`, `deliveries`) `~/.keel/workspaces/<id>/` altında tutulur. Ayrıntılı 4 katmanlı topoloji, iş akışları ve özellik eşlemesi: [Harness Runtime](docs/harness-runtime.md) (EN).

Kaydedilenler: yapılandırma (`%APPDATA%\keel\config.json` / `~/.config/keel/config.json`), `KEEL_HOME` ortam değişkeni, araçların kullanıcı skill klasörüne `project-bootstrap` + `keel-kurulum`, `~/.local/bin` altına `keel` ve `Keel` komutu (Windows'ta PowerShell, cmd ve Git Bash'te çalışır; klasör PATH'te değilse kurulum söyler).

**Hangi araç nasıl yapılandırılır:**

| Katman | Kim yapar | Kapsam |
| --- | --- | --- |
| Ortak kurallar | Keel (`AGENTS.md`) | `AGENTS.md` okuyan her araç; ek kurulum istemez |
| Global skill | `install` | Claude Code, Codex, Kiro, Antigravity ve ortak `~/.agents/skills` klasörü (Cursor, Zed, Copilot, Gemini CLI de okur) |
| Araca özel ayar | Oturumu açan ajan | `.agents/adapters/<araç>.md`; hazır: Claude Code, Codex, Kiro, Antigravity, Devin. Başka araç `_template.md` şablonundan kendi dosyasını yazar |

Node 18 altındaysa Keel çalışmaz. Kapıları açık projede Node bulunamazsa commit durur.

## Komutlar

```bash
node scripts/keel.mjs help                 # komut listesi (ayrıntı: help <komut>)
node scripts/keel.mjs verify --strict      # tam denetim
node scripts/keel.mjs packs                # stack paketleri
npm test                                   # Keel testleri (--test-concurrency=4, tests/isolate.mjs)
node scripts/keel.mjs linux -- npm test    # yerel Ubuntu Docker üzerinde tam 404 test
```

Komutlar tek dilde, Node'dadır; PowerShell gerekmez (`*.ps1` dosyaları yalnız Windows sarmalayıcısı).

## Notlar

- **Dil:** kullanıcıya görünen metinler Türkçe, kod/komut/commit İngilizce (R4).
- **Path bağımsızlığı:** tüm yollar göreli; Keel klasörünün adı/yeri değişse çalışmaya devam eder.
- **Lisans:** [MIT](LICENSE)

---

<p align="center"><sub>Türkçe: bu dosya · English: <a href="README.en.md">README.en.md</a></sub></p>
