# Üretim motorları taraması — 2026-11-16

**Soru:** "Şema (sorular) → şablon → anchor'lı doküman → makine denetimi" hattının olgun alternatifleri var mı; hangi fikir ödünç alınmalı?
**Kapsam:** copier, cookiecutter (+cruft), Backstage software templates, Yeoman, projen, adr-tools, log4brains, Diátaxis, mdschema; ek olarak anchor benzeri primitifler (terraform-docs inject, markdownlint MD043).
**Yöntem:** Her araç için birinci elden resmî doküman/README okundu (URL'ler §7). Sürüm/olgunluk bilgisi paket sayfasından alındı. Doğrulanamayan şeyler §6'da ayrı durur.
**Erişim tarihi:** 2026-11-16.

---

## 1. Referans: bizim hat (yerel kanıt)

| Katman | Yer | Ne yapıyor |
|---|---|---|
| Şema = soru listesi | `.agents/schemas/prd.json` | `questions[]`: `id`, `type`, `required`, `default` |
| Soru-cevap | `scripts/ask.ps1` | Cevapları `.answers/<id>.json`'a yazar |
| Doldurma | `scripts/fill.ps1:36` (`Set-TemplateBlock`) | `<!-- @id:KEY -->…<!-- @end -->` gövdesini değiştirir, işareti korur |
| Inline yer tutucu | `templates/prd.md:2` (`{{ANS:PROJECT_NAME}}`), blok anchor `templates/prd.md:9` | İki ayrı doldurma yolu |
| Denetim | `scripts/verify.ps1:75` (anchors), `:87` (placeholders), `:131` (parity) | Kural tablosu: `.agents/rules/audit.rules` (R08 placeholder, R09 kırık link, R10 anchor, R14 parite) |
| Güncelleme | `scripts/sync-keel.ps1:134`, `:155-160` | Keel klasörlerini **kopyala-ez**; kopyaya özel dosya silinmez, yalnız raporlanır |

**Kendi hatımızdaki boşluk (dürüst kayıt):** `@required:true` bloğun gövdesinin boş olması ayrı bir kural olarak denetlenmiyor. Boşluk yalnızca `(doldurulacak` metni kalırsa yakalanıyor (`scripts/fill.ps1:200` sayaç + uyarı; `scripts/verify.ps1:87` placeholder taraması). Cevap `""` olarak gelirse blok sessizce boş kalır.
**İkinci boşluk:** `sync-keel` sürüm farkını raporluyor ama "kopya geride" durumu CI'da **FAIL** üretmiyor (yalnız `verify.ps1` manifest kuralında WARN).

---

## 2. Karşılaştırma tablosu

| Araç | URL | Mekanizma | Bizimle örtüşme | Bizde olmayan | Olgunluk |
|---|---|---|---|---|---|
| **copier** | https://copier.readthedocs.io/en/stable/ | `copier.yml` soruları + Jinja; cevaplar `.copier-answers.yml`'de saklanır; `copier update` eski sürümden yeniden üretip diff alır, sonra yeni şablonu uygular; çakışmada `--conflict rej\|inline`; `check-update` (güncelleme varsa **exit 2**); `recopy` = sert sıfırlama | Şema=soru, şablon→proje, cevap dosyası, çoklu dosya üretimi | **Şablon güncellemesi (diff + çakışma politikası)**, sürüm tespiti, göç (`_migrations`) | 9.17.0 · PyPI "Production/Stable" · MIT · Python ≥3.10 |
| **cookiecutter** | https://cookiecutter.readthedocs.io/en/stable/overview.html | `cookiecutter.json` (her değişkenin varsayılanı) + klasör iskeleti + pre/post-gen hook; `replay` ile aynı cevaplarla yeniden üretim | Soru-cevap + iskelet + hook (üretim sonrası iş) | Güncelleme komutu yok; `required` kavramı yok; denetim yok | 2.7.1 (4 Mar 2026) · BSD |
| **cruft** | https://cruft.github.io/cruft/ | cookiecutter üstüne `.cruft.json`; `cruft check` (geride ise **exit 1**, CI'a uygun), `update` (uygulamadan **önce gözden geçirtir**), `diff --exit-code`, `skip` glob listesi, `link` (mevcut projeyi şablona bağla) | "Kopyaya özel dosyaya dokunma" = bizim `AGENTS.md`/`CONTEXT.md` istisnamız; sürüm kaydı = `agent.config.json` | Şablon diff'ini uygulama, drift'i CI kapısına çevirme | 2.16.0 (25 Ara 2024) |
| **Backstage scaffolder** | https://backstage.io/docs/features/software-templates/writing-templates/ | YAML `Template` (v1beta3); `parameters` = JSON Schema, `required` listesi; `fetch:template` + `${{ }}`; `publish:github`, `catalog:register`; formda **review step** | Zorunlu alan doğrulaması, çok adımlı soru formu, üretim + kayıt | Doküman anchor'ı, içerik denetimi, şablon güncellemesi (sayfada yok) | Resmî doküman; scaffolder API `v1beta3` |
| **Yeoman** | https://yeoman.io/authoring/ · https://yeoman.github.io/environment/Conflicter.html | Node generator + `.yo-rc.json`; dosyalar mem-fs üzerinden **Conflicter**'dan geçer: çakışmada diff göster / skip / force; `dryRun` seçeneği | Soru-cevap, iskelet, yazmadan önce deneme | Şema, zorunlu bölüm, üretim sonrası denetim | Resmî doküman + API sayfası (sürüm doğrulanmadı) |
| **projen** | https://projen.io/ | Projeyi **kod olarak** tanımlar, yapılandırma dosyalarını sentezler; soru-cevap yok | Tek kaynaktan tekrar üretim fikri | Q&A, doküman üretimi, denetim | projen.io (aws/projen); yıldız doğrulanmadı |
| **adr-tools** | https://github.com/npryce/adr-tools | `adr init`, `adr new`, numaralandırma, `-s` ile supersede, toc üretimi | Şablondan doküman üretimi, dosya adı kuralı | Soru-cevap, zorunlu bölüm denetimi, güncelleme | 5.7k yıldız, 159 commit (sayfa) |
| **log4brains** | https://github.com/thomvaill/log4brains | ADR'ler markdown + `log4brains init/new`; statik site, arama, timeline; MADR şablonu; çok paket desteği | ADR üretimi, şablon seçimi | **Bilinçli olarak yok:** "No enforced markdown structure: you are free to write however you want" | Apache-2.0, npm + Docker imajı |
| **Diátaxis** | https://diataxis.fr/ | Dört kadran: tutorial / how-to / reference / explanation; içerik ve bilgi mimarisi çerçevesi | Doküman tipi taksonomisi (hangi doküman ne için) | Üretim, şema, denetim — çerçeve, araç değil | Yaygın benimsenmiş çerçeve |
| **mdschema** | https://github.com/jackchuka/mdschema | `.mdschema.yml` ile **zorunlu bölüm ağacı** (`optional: false` varsayılan), `required_text`, `code_blocks`, tablo/liste, link ve frontmatter kuralları; `check` + `generate` (şemadan şablon) + `derive` (dokümandan şema) | Şemadan zorunlu yapı + **makine denetimi** + şablondan iskelet üretimi | Soru-cevap/cevap dosyası, `@id` blok doldurma, şablon↔şema paritesi, güncelleme | v0.9.1 (Action ref) · MIT · genç proje |
| **terraform-docs (inject)** | https://terraform-docs.io/user-guide/configuration/output/ | `<!-- BEGIN_TF_DOCS -->` / `<!-- END_TF_DOCS -->` işaretleri arasına üretir; `inject` (kısmi) / `replace` (tam); işaretler **zorunlu** | Anchor'ın en yakın analoğu: işaretli bloğu koru, içini makineyle doldur | `required` semantiği, soru-cevap, işaret sonrası denetim | v0.12.0'dan beri |
| **markdownlint MD043** | https://github.com/DavidAnson/markdownlint/blob/main/doc/md043.md | "Required heading structure": dosya için başlık dizisi dayatır; `*`, `+`, `?` jokerleri | Zorunlu bölüm denetimi (başlık düzeyinde) | İçerik doldurma, blok anchor, şema bağı | 5.4k yıldız |

**Not — "projenator":** `projenator.com` bir proje takip/brif SaaS'ı ("digital companion that guides you through every stage"), şablon motoru değil (https://projenator.com/en/blog/projenator-my-future-project-generator-and-tracker). Bu yüzden o aile yerine **projen** kapsandı.

---

## 3. Özel soru: anchor (`@id`) + zorunlu blok + makine denetimi birlikte var mı?

**Cevap: Bileşim olarak yok; primitifler ayrı ayrı var.** Taradığım sette üçünü *tek hatta* bağlayan araç bulunamadı.

Kanıt, parça parça:

1. **İşaretli blok + makine doldurma var:** terraform-docs, `BEGIN/END_TF_DOCS` yorum çiftini zorunlu tutup arasını üretiyor (`output.template` varsayılanı; "all of which are mandatory"). Yani "işareti koru, içini doldur" fikri endüstride mevcut. Ama işaretin `@required` gibi bir anlamı yok, doldurulan içerik kullanıcı cevabı değil, araç çıktısı.
2. **Zorunlu bölüm + makine denetimi var:** markdownlint MD043 başlık yapısını dayatıyor; mdschema bunu bir adım ileri taşıyıp bölüm ağacı + `required_text` + link/frontmatter kurallarını `check` ile denetliyor, `generate` ile şablon iskeleti üretiyor.
3. **Şema → zorunlu bölüm → denetim zinciri var (en yakın araç):** mdschema. Eksikleri tam olarak bizim üç ayırt edici noktamız:
   - **cevap toplama yok** (soru listesi/answers dosyası yok; şema *yapı* tanımlar, *içerik* sormaz),
   - **`@id` blok doldurma yok** (şablondan üretir, serbest metin şablonun içine cevap basmaz),
   - **şablon↔şema paritesi yok** (şema tek kaynak; şablon şemadan türetilir, tersi denetlenmez — bizde `verify.ps1:131` R14 tam bunu yapıyor).
4. **Karşıt pozisyon da belgeli:** log4brains "No enforced markdown structure" diyerek yapı dayatmayı bilinçli reddediyor; adr-tools de yalnız dosya/numara üretiyor, bölüm denetlemiyor.

**Sonuç (kanıt sınırıyla):** "Şema = soru listesi" + "şablon = serbest metin, `@id` blokları ve `@static`/`@required` nitelikleri" + "üretim sonrası anchor/placeholder/link/parite denetimi" **bileşimi** taradığım araçlarda yok; bu bizim özgün parçamız. Ancak bu bir *negatif iddia*dır: "hiçbir yerde yok" kanıtlanamaz, yalnızca "bu 12 kaynakta yok" denebilir. Ayrıca özgünlük **mekanizmalarda değil, bileşimde**: işaretli blok, zorunlu bölüm ve denetim ayrı ayrı kanıtlanmış fikirler.

---

## 4. Ödünç alınacaklar (öncelik sırası)

### 4.1 Birinci sıra — copier'in `update` modeli (en büyük kazanç)
Bizde `sync-keel` **kopyala-ez** (`scripts/sync-keel.ps1:155-160`); proje Keel dosyasını elle düzelttiyse değişiklik sessizce kaybolur, çünkü "kopyada olup kökte olmayan" korunuyor ama **kökte değişen dosyanın projedeki yerel farkı korunmuyor**.
copier'in akışı: eski cevaplarla **yeniden üret** → mevcut projeyle **diff al** → yeni şablonu uygula → diff'i geri uygula; çakışmada `--conflict rej` (`.rej` dosyaları) veya `--conflict inline` (git benzeri işaretler).
**Bizde nereye oturur:** `.answers/<id>.json` zaten cevap kaydı olarak var; eksik olan (a) üretilen çıktının hangi Keel sürümüyle üretildiğinin dosya bazında kaydı, (b) üç yönlü diff, (c) çakışma politikası. `sync-keel -DryRun` bu akışın iskeleti sayılabilir.
**Maliyet/risk:** PowerShell 5.1'de `git merge-file` çağırmak en pratik yol (git zaten var sayılıyor); yoksa saf PS ile diff yazmak kırılgan.

### 4.2 İkinci sıra — cruft'un `check` + `diff --exit-code` disiplini
`cruft check` geride kalmış projede **exit 1** veriyor, CI'a giriyor; `cruft diff --exit-code` yerel sapmayı yakalıyor; `skip` listesi dosya bazında "güncelleme dışı" tutuyor.
**Bizde nereye oturur:** `verify.ps1` manifest kuralı sürüm farkını yalnız **WARN** veriyor; `-Strict` ile FAIL'e çevrilebilir. Ayrıca `sync-keel.ps1 -DryRun` şu an fark varsa da `exit 0` dönüyor — CI kapısı olarak kullanılamıyor. Bu tek satırlık politika değişikliği en düşük maliyetli iyileştirme.
**Bizde karşılığı olan ama eksik olan:** cruft'un `skip` listesi = bizim "AGENTS.md/CONTEXT.md taşınmaz" kuralı; ama bizde bu kural **kod içinde sabit** (`scripts/sync-keel.ps1:30`), bildirime dayalı değil.

### 4.3 Üçüncü sıra — mdschema'nın `derive` ve AST tabanlı `check`'i
`mdschema derive README.md` mevcut dokümandan şema çıkarıyor; `check` string eşleme yerine AST kullanıyor.
**Bizde nereye oturur:** (a) Keel'i sonradan benimseyen projelerde mevcut dokümandan şema taslağı üretmek = göç yolu; (b) `verify.ps1` şu an regex/`Contains` ile çalışıyor (`verify.ps1:75` anchors, `:87` placeholders, `:131` parity), kod span'i temizleme hilesi (`scripts/verify.ps1:99`, `:159`) AST'nin yokluğundan. Bu bizim "bildiğimiz tuzak" maddesinin de kökü.

### 4.4 Küçük ama ucuz — Yeoman Conflicter'ın dosya başına menüsü
`dryRun`, `force`, `bail`, `ignoreWhitespace` seçenekleri ve çakışmada **dosya bazında diff/skip/force** (`Conflicter.checkForCollision` → `identical/create/skip/force`).
**Bizde nereye oturur:** `sync-keel -DryRun` çıktısı şu an sayı veriyor ("yeni/güncel/aynı"); dosya adı + diff göstermiyor. Dry-run çıktısını dosya listesine çevirmek, 4.1'e geçmeden önceki ara adım.

---

## 5. Bizde kalması gerekenler (bilinçli farklarımız)

1. **`@id` blokları + `@static`/`@required` nitelikleri** — şablonun *bölüm sözleşmesi* olması; şema yalnız soruları tanımlar, bölüm sınırlarını şablon korur. (copier/mdschema'da bölüm sınırı şemada, bizde şablonda.)
2. **Şablon↔şema paritesi (R14)** — anchor var ama şemada sorusu yoksa FAIL. Hiçbir araçta karşılığını görmedim; mdschema ters yönü (şemadan şablon) yapıyor.
3. **Türkçe doküman / İngilizce kod ayrımı + terminoloji kartı** — Diátaxis ve docs-as-code araçlarında dil politikası yok.
4. **`@required` anlamının dokümanda kalması** — terraform-docs işareti korur ama anlam taşımaz; bizde zorunluluk bilgisi dokümanın içinde yaşıyor (denetim ve insan için aynı kaynak).

---

## 6. Doğrulanamayanlar / açık sorular

| Konu | Durum | Nasıl kapatılır |
|---|---|---|
| Backstage scaffolder "dry run" API davranışı | **Doğrulanamadı.** Sayfada yalnız "review step" ifadesi var; `dryRun` parametresinin dosya önizlemesi verip vermediği okunmadı | `backstage.io/docs/features/software-templates/` altında dry-run sayfası; scaffolder `POST /v1/tasks` şeması |
| copier 9.17.0 yayın tarihi | **Doğrulanamadı.** PyPI JSON yanıtı 150k karakterde kesildi; sürüm + "Production/Stable" sınıflandırıcısı doğrulandı | `https://pypi.org/pypi/copier/json` tam okuma veya `https://pypi.org/project/copier/#history` |
| mdschema olgunluğu | Kısmi: v0.9.1 (GitHub Action `ref` alanından), MIT. Yayın tarihi/katkıcı sayısı doğrulanmadı | `https://github.com/jackchuka/mdschema/releases` |
| Yeoman ve projen sürümleri | Doğrulanmadı (doküman sayfaları sürüm vermiyor) | npm registry: `yeoman-generator`, `projen` |
| "Hiçbir araçta yok" iddiası | **Kanıtlanamaz.** Bu dosyadaki iddia "taranan 12 kaynakta yok" ile sınırlı | Ek tarama: "required sections" + "questionnaire" + "template" kombinasyonu; Obsidian/Notion şablon motorları, Sphinx/MyST şablonları, DITA DTD zorunlu eleman doğrulaması |

---

## 7. Kaynaklar (hepsi 2026-11-16'da erişildi)

- copier ana sayfa: https://copier.readthedocs.io/en/stable/
- copier güncelleme: https://copier.readthedocs.io/en/stable/updating/
- copier PyPI: https://pypi.org/pypi/copier/json (sürüm 9.17.0, "Production/Stable", MIT)
- cookiecutter genel bakış: https://cookiecutter.readthedocs.io/en/stable/overview.html
- cookiecutter PyPI: https://pypi.org/project/cookiecutter/ (2.7.1, 4 Mar 2026, BSD)
- cruft: https://cruft.github.io/cruft/ · https://pypi.org/project/cruft/ (2.16.0, 25 Ara 2024)
- Backstage şablon yazımı: https://backstage.io/docs/features/software-templates/writing-templates/
- Yeoman generator yazımı: https://yeoman.io/authoring/
- Yeoman Conflicter API: https://yeoman.github.io/environment/Conflicter.html
- projen: https://projen.io/
- projenator (kapsam dışı, SaaS): https://projenator.com/en/blog/projenator-my-future-project-generator-and-tracker
- adr-tools: https://github.com/npryce/adr-tools
- log4brains: https://github.com/thomvaill/log4brains
- Diátaxis: https://diataxis.fr/
- mdschema: https://github.com/jackchuka/mdschema
- terraform-docs inject: https://terraform-docs.io/user-guide/configuration/output/ · https://terraform-docs.io/how-to/insert-output-to-file/
- markdownlint MD043: https://github.com/DavidAnson/markdownlint/blob/main/doc/md043.md
