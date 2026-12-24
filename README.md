<p align="center">
  <img src="assets/logo.svg" alt="Keel" width="160">
</p>

<h1 align="center">Keel Kit</h1>

<p align="center">
  <b>Yapay zekâ ajanlarıyla yürüyen projeler için hazır çalışma düzeni.</b><br>
  Ajan kaldığı yeri bilir, adım atlamaz, işi kanıtıyla bitirir; karar sende kalır.
</p>

<p align="center">
  <a href="README.en.md">English</a> ·
  <a href="LICENSE">MIT</a> ·
  Node.js ≥ 18
</p>

---

## Keel nedir?

Keel, projenin içine kurulan bir **kit**: kurallar, şablonlar, kontrol listeleri ve bunları uygulatan komutlar. Claude Code, Codex, Kiro, Devin, Cursor gibi hangi ajanı kullanırsan kullan, hepsi aynı düzeni okur; proje bir ajandan diğerine geçince iş baştan anlatılmaz.

Sen ne istediğini söylersin. Keel ajana nerede kaldığını, ne yapması gerektiğini ve neyin eksik olduğunu gösterir; test, belge ya da onay eksikse kaydı durdurur.

Kurduğun her proje bu düzeni miras alır, kendi ihtiyacına uyarlar ve kit yenilendikçe tek komutla güncellenir. Keel'in kendisi de aynı kurallarla geliştirilir.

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
| [Hiyerarşik topoloji](#topoloji) | Ne nerede durur, kim kime bağlıdır? | Kit → bilgisayar → proje → oturum → iş |
| [İşlem akışı](#akis) | Bir istek nasıl işe, iş nasıl sürüme dönüşür? | Açılış → plan → yapım → commit → kapanış → sürüm |

Topoloji düzenin **yerini**, akış o yerde olan **hareketi** gösterir. İkisinin birleştiği tablo [aşağıda](#kesisim).

<a id="topoloji"></a>

## 1. Hiyerarşik topoloji

![Kit bilgisayara kurulur, projelere kopyalanır; her projede oturumlar, her oturumda işler vardır](assets/topoloji.svg)

| Basamak | Ne taşır | Üstüyle bağı |
|---|---|---|
| **1.&nbsp;Kit** | Kuralların, şablonların, skill'lerin ve komutların aslı | En üst: değişiklik önce burada yapılır |
| **2.&nbsp;Bilgisayar** | `keel` komutu, ajan araçlarının ortak skill'leri, commit kimliğin | `install` kitten kurar |
| **3.&nbsp;Proje** | Kitin kendi kopyası, projenin kodu, durumu ve kararları | `init` kurar, `upgrade` yeniler |
| **4.&nbsp;Oturum** | Bir ajanın üstlendiği dosyalar; paralel çalışırken ayrı dal ve klasör | Kaydı projede durur, işi `develop` gibi iş dalına döner |
| **5.&nbsp;İş** | Yazılı istek, sıradaki iş ve ona bağlı commit'ler | Her commit bir isteğe bağlanır |

**Projenin içinde üç sahip vardır.** Yükseltme bu ayrım sayesinde senin yazdığını ezmez:

| Sahip | Dosyalar | Yükseltmede ne olur |
|---|---|---|
| Kit | `.agents/bin/`, kit skill'leri, git hook'ları | Yenilenir; elle değiştirdiysen eski hâli arşive kalkar ve sana söylenir |
| Ortak | `AGENTS.md` içindeki kit bloğu | Yalnız blok yenilenir, çevresindeki metin kalır |
| Proje | Kod, `CONTEXT.md`, `docs/`, istek defteri, iş sırası | Dokunulmaz |

**Yön kuralları:**

- **Kural yukarıdan aşağı iner.** Ortak bir kusur projede değil kitte düzeltilir, sonra projelere taşınır.
- **Karar aşağıdan yukarı kazanır.** Senin mesajın her dosyanın üstündedir; dosyalar arasında çalışılan klasöre en yakın `AGENTS.md` geçerlidir.
- **Proje kendi başına ayakta durur.** Kitin kopyası içinde olduğu için kit klasörü olmadan da denetlenir ve commit atılır.
- **Kit kendini çoğaltabilir.** `new-kit` ile kendi projelerini üreten bir alt kit çıkar; Keel'in kendisi de aynı kurallarla geliştirilir.

<a id="akis"></a>

## 2. İşlem akışı

![Açılıştan sürüme altı adım; her adımda senin, ajanın ve Keel'in yaptığı iş](assets/islem-akisi.svg)

| Adım | Ne olur | Komut |
|---|---|---|
| **1.&nbsp;Açılış** | Ajan durumu, yarım kalan işi ve eksikleri okur | `keel session open --task "<istek>"` |
| **2.&nbsp;Plan** | Ne istediğin ve ne anlaşıldığı yazılır, iş sıraya girer | `kit.mjs talimat add` · `queue add` · `queue start` |
| **3.&nbsp;Yapım** | Kod, test ve belge birlikte değişir; test kanıt bırakarak koşar | `kit.mjs adim kos -- <test>` |
| **4.&nbsp;Commit** | Bütün kapılar bir kerede denetlenir, eksik varsa commit atılmaz | `kit.mjs checkpoint` |
| **5.&nbsp;Kapanış** | İstek kapatılır, durum ve devir notu yazılır, iş dalı yerel depoya gider | `kit.mjs kapat` |
| **6.&nbsp;Sürüm** | Numara önerilir; onayınla `master`'a birleşir ve etiketlenir | `kit.mjs surum` · `sprint close <NNN>` |

Commit adımından geçmeyen iş yapıma döner. Küçük iş plan adımını gerekçeyle atlayabilir, ama en çok 100 kod satırında. İlk beş adım her iş için, sürüm adımı yalnız yayımlarken çalışır.

Üç şey hep senindir: geri alınamaz işlemler, internetteki depoya gönderim ve sürüm onayı.

<a id="kesisim"></a>

## İki açı nerede birleşir

Akışın her adımı topolojinin bir basamağında çalışır, orada kalıcı bir iz bırakır ve eksikse durur:

| Adım | Basamak | Bıraktığı iz | Eksikse ne durur |
|---|---|---|---|
| Açılış | Oturum | Açılış kaydı | Son 24 saatte açılış yoksa commit |
| Plan | İş | `.agents/talimatlar.md`, `.agents/queue.md` | Yazılı isteğe bağlanmayan commit |
| Yapım | İş | Test sonucu, değişen belge | Testi ya da belgesi eksik commit |
| Commit | Proje | İsteğe ve işe bağlı commit, `CHANGELOG.md` | Gizli anahtar, ajan kimliği ya da sürüm dalında günlük iş içeren commit |
| Kapanış | Oturum → proje | `CONTEXT.md`, `docs/handoff.md`, sohbet özeti | Açık isteği olan kapanış; uzaktaki işi ezecek ya da gizli anahtar taşıyan push |
| Sürüm | Proje | Onay kaydı, etiket, `.agents/arsiv/<sürüm>/` | Onayı, testi ya da gereken incelemesi olmayan sürüm |
| Yükseltme | Kit → proje | `.agents/kit.lock.json`, eski dosyaların arşivi | Kaydedilmemiş değişikliğin üstüne yazacak yükseltme |

Bu yüzden yeni bir sohbet ya da başka bir ajan kaldığı yeri bulur: bilgi sohbette değil, basamağındaki dosyadadır.

Keel bir ajan ya da yapay zekâ modeli değildir; kullandığın aracın yanında duran dosya ve komutlardır. Ajanın seni doğru anladığını ya da testin yeterli olduğunu ölçemez. Sınırlar ve kapıların tam listesi: [Çalışma düzeni](docs/calisma-duzeni.md).

<a id="karar-matrisi"></a>

## Karar matrisi

Üçüncü bakış açısı: "durum → karar → komut". Ajanın ne yapacağı sorusunu tek tabloda cevaplar:

| Durum | Karar | Komut / skill |
|---|---|---|
| Doğrulama kırmızı (`verify` FAIL) | Önce kök neden, sonra düzeltme; semptomu susturma | `audit-triage` |
| Kod/kontrat değişti, adım bitti | Test kanıtı ve belge aynı commit'te | `adim kos -- <test>` → `checkpoint` |
| Araya ayrı istek girdi | Aktif iş bitmeden geçilmez; sıraya yazılır | `queue add` → bitince `queue done` |
| Hata kit kaynaklı, projede görünüyor | Kiti kökünde düzelt, projeye taşıma ile geçir | `sync` / `upgrade <proje>` |
| Mod, dal, paket, yetenek seçimi | Seçimi kimin verdiğiyle kaydet | `adim onayla <ad> --by user` |
| Geri alınamaz işlem ya da kapsam değişikliği | Tek soru sor, onay al | kullanıcı |
| Bilgi emin değil | Uydurma; `[?]` ile işaretle | `CONTEXT.md` açık sorular |
| Oturum ya da iş bitiyor | Devir dosyaları, sohbet özeti, kapsam bırakma | `kapat` zinciri |
| Sürüm isteniyor | Numarayı ajan önerir, kullanıcı onaylar | `surum` |
| Aynı ihtiyaç ikinci kez geldi | Geçici betik değil kalıcı araç | `toolbox new` |
| Başka ajanla paralel çalışma | Kapsam kilidi almadan yazma | `session start --scope` |

## Nasıl görünür?

Ajan işe başlarken durumu ve sıradaki adımı okur. Görüntüler bir deneme projesinin gerçek çıktısıdır, bazı satırlar çıkarıldı:

![Açılış raporu](assets/ornek-acilis.svg)

Belge eksikse commit durur ve ne yapılacağı yazılır:

![Belgesi eksik commit duruyor](assets/ornek-kapi.svg)

## Hızlı başlangıç

```bash
# 1) Kiti bilgisayara kur (bir kez; Node 18+, PowerShell gerekmez)
node scripts/kit.mjs install --claude --codex
#    yeni terminalde artık kısa komut da çalışır: keel session open

# 2) Yeni proje aç — hafif (lite) profil
node scripts/kit.mjs init "Sipariş Servisi" --path D:/projects/siparis-servisi --stack rust --git

# 3) Proje klasöründe açılış raporunu al
node .agents/bin/kit.mjs open --task "ilk iş"
```

Tek satır kurulum (Linux/macOS/Windows):

```bash
KEEL_KIT_REPO=<git-url> curl -fsSL <raw-url>/install.sh | sh -s -- --all
$env:KEEL_KIT_REPO="<git-url>"; irm <raw-url>/install.ps1 | iex
```

Detaylar: [Kurulum](#bilgisayara-kurulum) · [Komutlar](#komutlar)

## İhtiyaca göre komut

| İhtiyaç | Komut |
|---|---|
| Yeni proje aç | `kit.mjs init "<Ad>" --path <klasör> --stack <stack> --git` |
| Eski projeyi hizala | `kit.mjs align <klasör> --dry-run` → `--apply` |
| Kit güncellemesini projelere taşı | `kit.mjs upgrade <proje> --dry-run` → uygula · `kit.mjs sync --external <proje>` |
| Yeni skill / ekip üret | `kit.mjs new-skill "<Ad>"` · `kit.mjs new-team "<Ad>"` |
| Yeni doküman şablonu tasarla | `kit.mjs new-template designer/briefs/<paket>.json` |
| Yeni alt-kit doğur | `kit.mjs new-kit "<Ad>"` |
| Makine denetimi | `kit.mjs verify` → **0 FAIL** olmadan iş bitmez |
| Oturumu aç / kapat | `kit.mjs open --task "<istek>"` · `kit.mjs kapat` |
| İsteği ve anlaşılanı kaydet | `kit.mjs talimat add` · `duzelt` · `done` |
| Hangi adım ya da seçim atlandı | `kit.mjs adim list` · `adim check` |
| Testi kanıt bırakarak koş, kapılı commit at | `kit.mjs adim kos -- <test>` · `kit.mjs checkpoint` |
| Skill, plugin, MCP, ekip, hook, izin, eval gibi ihtiyaçlara karar ver; ihtiyaç değişince yeniden sor | `kit.mjs yetenek list` · `karar` · `ekle` |
| Kararları ve iş sırasını tut | `kit.mjs karar` · `queue` · `adr` |
| Sohbetin özetini ve dökümünü sakla; Claude Code ve Codex'te döküm kendiliğinden yazılır | `kit.mjs sohbet kaydet --ad <konu>` |
| Burası kit mi ürün mü, hangi durumda, ne zaman yükseltildi | `kit.mjs kimlik` |
| Hatadan çıkan dersi çözümüyle yaz | `kit.mjs ders add` · `ders check` |
| Testleri yerel Linux konteynerinde dene (Docker isteğe bağlı) | `kit.mjs linux -- "<test>"` |
| Doğru skill seçiliyor mu, MCP sunucusu cevap veriyor mu, dış skill güvenli görünüyor mu | `kit.mjs yetenek dene skill` · `dene mcp` · `tara <klasör>` |
| Hangi hazır araç işe yarar (isteğe bağlı, Keel kurmaz) | `kit.mjs yetenek arac` |
| Ajanın başlarken okuduğu metin ne kadar, sınırı aştı mı | `kit.mjs yuk` |
| Yayımlanmamış işi, önerilen sürümü ve eksik şartları gör | `kit.mjs surum` |
| Aynı anda birden çok ajan | `kit.mjs session start` (kapsam kilidi, ayrı çalışma ağacı) |

## Akışı tamamlayan kurallar

Kapılar yeni projelerde açık gelir. Yukarıdaki akışın yanında şunlar da çalışır:

- Düzeltilen istek ve geri alınan değişiklik ders defterine girer; aynı hatayı bir daha yapmamak için çözümüyle yazılır.
- Yeni Keel sürümü çıkınca açılış raporu tek satır haber verir; güncellemeye sen karar verirsin (`KEEL_SURUM_KONTROL=0` kapatır).
- Sürüm çıkınca kapanan istek ve işler sürüm klasörüne arşivlenir; açık işler tek yerde kalır.
- Komut çalışınca ilgili skill'in kısa kontrol listesi bir kez görünür; ajan doğru kuralı aramak zorunda kalmaz.
- Mod, dal stratejisi ve paket gibi seçimler kimin verdiğiyle kayıtlıdır; eksik seçimle sürüm çıkmaz.
- Herkese açık işaretlenen depoya başka proje adı, gerçek e-posta ve yerel yol girmez.

Kurulumda `--no-sdlc` kapıları kapatır. Ayrıntı ve kodun ölçemediği sınırlar: [Çalışma düzeni](docs/calisma-duzeni.md).

## Kit deposunun klasörleri

Topolojinin en üst basamağı, yani bu depo:

```
AGENTS.md            ajan sözleşmesi — her ajanın ilk okuduğu dosya
CONTEXT.md           canlı durum — açılışta oku, kapanışta yaz
.agents/             kurallar (verify TSV), personalar, iş akışı, şemalar, kuyruk
templates/           anchor'lı markdown şablonları (PRD, spec, mimari…)
skills/              yetenekler (SKILL.md) — base + stack paketleri
teams/               ekipler (TEAM.md + members/)
payload/             projeye giden yük: payload.json + lite/*.tpl
scripts/             kit.mjs + lib/ — tüm komutların tek girişi
designer/            şablon tasarım katmanı (briefs/) + üretim hattı
docs/adr/            kitin kendi karar kayıtları
modes/               proje türleri: önerilen paket, rol, kapı ve sorular
mcp/                 kit komutlarını sunan MCP sunucusu
research/            tasarım araştırmaları
migrations/          sürüm göçleri · tests/ — kit testleri (node --test)
assets/              logo ve statik varlıklar
```

Bir projenin kökünde `agent.config.json` (künye) durur: hangi kit, hangi sürüm, hangi şablonlarla üretildi — böylece `upgrade` neyin değişebileceğini bilir, projenin kendi dokümanlarına dokunmaz.

## Kiti büyütmek

Doküman, skill ve proje elle kopyalanmaz; kit üretir. Şablondaki zorunlu bölüm boş kalırsa `kit.mjs verify` bunu yakalar.

1. **Kütüphane** — "şu iş için skill/ekip lazım" → `new-skill`, `new-team`, `new-skills`
2. **Tasarım** — "yeni doküman tipi lazım" → brif JSON → şablon + şema (`new-template`)
3. **Fabrika** — "bu makineyi çoğalt" → `new-kit` (kitin kopyası kendi şablonunu/projesini üretir)
4. **Proje** — "şu alanda proje aç" → `init` / `align` + `ask → fill → verify` doküman hattı
5. **Tazeleme** — kit kökünde düzelt, `upgrade`/`sync` ile tüm projelere taşı

## Doküman üretim zinciri

```
.agents/schemas/X.json ──ask──▶ .answers/X.json ──fill──▶ docs/X.md
        (sorular)              (cevaplar)           (anchor'lı çıktı)
```

Cevaplar `.answers/` altında saklanır; aynı soruları tekrar sormadan `fill` yeniden çalıştırılabilir. Doğrulama `kit.mjs verify` ile: şema–şablon paritesi, zorunlu anchor'lar, terminoloji, encoding.

## Neden bu yapı?

Tek bir resmî evrensel şablon yok; oturmuş katmanlar var ve Keel onları birleştirir:

| Katman | Referans | Karşılığı |
|---|---|---|
| Ajan giriş sözleşmesi | [AGENTS.md](https://agents.md/) | `AGENTS.md` + `templates/project-agents.md` |
| Yaşayan durum | de-facto pratik | `CONTEXT.md`, `docs/handoff.md`, `CHANGELOG.md` |
| Süreç iskeleti | [GitHub Spec Kit](https://github.github.com/spec-kit) | `.agents/workflows/lifecycle.md` |
| Standart/persona enjeksiyonu | Agent OS, BMAD | `.agents/personas/`, `.agents/rules/` |
| Şablon + soru-cevap | BMAD elicit | `.agents/schemas/` + `kit.mjs ask/fill` |
| Yetenek paketleme | [Agent Skills](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) | `skills/`, `teams/*/members/` |
| Karar kaydı | ADR | `docs/adr/` |

## Bilgisayara kurulum

Kit bir kez kurulur; ajan araçları ve projeler kiti nerede olursan ol bulur (`KEEL_KIT_DIR` → `~/.keel` → kaynak klasör sırası). Node 18+, ek bağımlılık yok.

```bash
node scripts/kit.mjs install --claude --codex   # araç seç (veya --all, --dry-run)
node scripts/kit.mjs install --list             # kurulu araçlar
node scripts/kit.mjs uninstall                  # geri al
```

Kaydedilenler: yapılandırma (`%APPDATA%\keel\config.json` / `~/.config/keel/config.json`), `KEEL_KIT_DIR` ortam değişkeni, araçların kullanıcı skill klasörüne `project-bootstrap` + `kit-kurulum`, `~/.local/bin` altına `keel` ve `kit` komutu (Windows'ta PowerShell, cmd ve Git Bash'te çalışır; klasör PATH'te değilse kurulum söyler).

**Hangi araç nasıl yapılandırılır:**

| Katman | Kim yapar | Kapsam |
| --- | --- | --- |
| Ortak kurallar | Kit (`AGENTS.md`) | `AGENTS.md` okuyan her araç; ek kurulum istemez |
| Global skill | `install` | Claude Code, Codex, Kiro, Antigravity ve ortak `~/.agents/skills` klasörü (Cursor, Zed, Copilot, Gemini CLI de okur) |
| Araca özel ayar | Oturumu açan ajan | `.agents/adapters/<araç>.md`; hazır: Claude Code, Codex, Kiro, Antigravity, Devin. Başka araç `_template.md` şablonundan kendi dosyasını yazar |

Node 18 altındaysa kit çalışmaz. Kapıları açık projede Node bulunamazsa commit durur.

## Komutlar

```bash
node scripts/kit.mjs help                 # komut listesi (ayrıntı: help <komut>)
node scripts/kit.mjs verify --strict      # tam denetim
node scripts/kit.mjs packs                # stack paketleri
node --test "tests/*.test.mjs"            # kit testleri
```

Komutlar tek dilde, Node'dadır; PowerShell gerekmez (`*.ps1` dosyaları yalnız Windows sarmalayıcısı).

## Notlar

- **Dil:** kullanıcıya görünen metinler Türkçe, kod/komut/commit İngilizce (R4).
- **Path bağımsızlığı:** tüm yollar göreli; kit klasörünün adı/yeri değişse çalışmaya devam eder.
- **Lisans:** [MIT](LICENSE)

---

<p align="center"><sub>Türkçe: bu dosya · English: <a href="README.en.md">README.en.md</a></sub></p>
