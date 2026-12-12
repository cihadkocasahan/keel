# BOOTSTRAP — Yeni Proje veya Mevcut Repo Kurulum Kapısı

Herhangi bir AI agent (Antigravity, Claude Code, Codex, Devin, Kiro, Cursor, Windsurf vb.) bu dosyayı referans gösterilerek çağrıldığında aşağıdaki sırayı **birebir** uygular.

## Kural 0 — Önce 5 Soruyu Sor (Kit İçine Gerçek Proje Açma!)

Gerçek projeler `agent-env-setup\projects\` içine değil, kullanıcının seçtiği **dış klasöre** (`<calisma-koku>\<slug>` vb.) kurulur. İşleme başlamadan önce kullanıcıya şu 5 soruyu sor (kullanıcı zaten cevapladıysa tekrar sorma):

1. **Proje adı ve amacı:** Kısa ad + 1 cümlelik hedef nedir?
2. **Hedef klasör:** Yeni klasör nerede açılsın (`<calisma-koku>\<slug>`) veya mevcut hangi proje klasörüne kurulsun?
3. **Profil:** `lite` *(önerilen — hafif operasyonel harness)* mı, `full` *(PRD/spec/story/team şablonlarıyla)* mı?
4. **Stack & Git:** Dil/stack (`rust` / `ts` / `py` / `generic`) nedir ve yeni `git init` yapılsın mı? *(Varsayılan branch standardı: `develop` = günlük iş, `master` = milestone; `main` dalı açılmaz.)*
5. **Dokümantasyon (zorunlu seçim):** Varsayılan standart **MkDocs** (`--docs` veya `node scripts/kit.mjs docs-site init`) mı kurulsun, yoksa projenin kendi doküman düzeni mi kullanılacak? *(Ajan mutlaka birini seçip `AGENTS.md`'ye işler; dokümansız bırakmaz.)*

## İki Çalışma Modu

### Mod A — `agent-env-setup` Workspace'i İçinden Yeni Dış Klasör Üretme
*(Kit kökü için `$env:AGENT_KIT_DIR` tanımlı değilse `$env:USERPROFILE\.agent-env-setup` kullanın.)*
1. Cevaplara göre kit kökünden çalıştır:
   ```powershell
   node $env:AGENT_KIT_DIR/scripts/kit.mjs init `
     -Name "<Proje Adi>" -Path "<Hedef Dis Klasor>" -Profile lite -Stack <rust|ts|py|generic> -InitGit -NonInteractive
   ```
2. Kurulum `node scripts/kit.mjs verify` (`0 FAIL`) ile bitince kullanıcıya **Workspace Devir Talimatı** ver:
   - *"Yeni klasör `<Hedef Dis Klasor>` hazır. IDE / Workspace'te bu klasörü açın ve `node scripts/kit.mjs context open` komutuyla geliştirmeye başlayın."*

### Mod B — Doğrudan Proje Workspace'i İçinde Kurulum (Yeni veya Mevcut Kodlu Repo)
1. Mevcut workspace yoluna (`<Proje Klasoru>`) çalıştır (var olan kod ve dokümanlar ezilmez):
   ```powershell
   node $env:AGENT_KIT_DIR/scripts/kit.mjs init `
     -Name "<Proje Adi>" -Path "<Proje Klasoru>" -Profile lite -Stack <rust|ts|py|generic> -NonInteractive
   ```
2. Mevcut koda/amaca bakarak `AGENTS.md` Proje Bölümü + `.agents/rules/audit.rules` kurallarını projeye özel zenginleştir; tekrarlayan saha/deploy işi varsa `skills/<skill>/SKILL.md` olarak en fazla 2–4 proje skill'i yaz (iskelet: `skills/README.md`; platform dizinlerine köprü: `node scripts/link-skills.mjs`).
3. Makinedeki global skill dizinlerini (`$env:USERPROFILE\.gemini\config\skills`, `$env:USERPROFILE\.agents\skills`, `$env:USERPROFILE\.codex\skills`) tara; dil/stack skill'lerini **kopyalamadan** `AGENTS.md` tetikleme tablosuna referans olarak işle.
4. Kendi runtime'ın için `.agents/adapters/<runtime>.md` yoksa [`.agents/adapters/_template.md`](.agents/adapters/_template.md) ile oluşturup `.agents/adapters/README.md` tablosuna kaydet (ADR 0001: kopya talimat dosyası üretme).
5. Bütünlük & doğruluk kontrolünü çalıştır (`0 FAIL` şart):
   ```bash
   node scripts/kit.mjs context open --compact
   node scripts/kit.mjs verify --compact
   ```
   Yeşil olmadan "hazır" deme; yeşil olunca geliştirmeye başla.

### Mod C — Mevcut / Eski / Dağınık Projeyi Hizala (Brownfield Retrofit)
1. Önce **salt-okunur** hizalama raporu çıkar (hiçbir dosyaya dokunmaz):
   ```powershell
   node $env:AGENT_KIT_DIR/scripts/kit.mjs align "<Proje Klasoru>" --dry-run
   ```
2. Raporu gösterdikten sonra kayıpsız kurulumu uygula (mevcut kod, `AGENTS.md`, `CONTEXT.md` ve özel `core.hooksPath` ezilmez):
   ```powershell
   node $env:AGENT_KIT_DIR/scripts/kit.mjs align "<Proje Klasoru>" --apply
   ```
3. Kayıpsız birleştirme:
   - Eski `CONTEXT.md` **60 satırdan** uzunsa tarihçeyi `docs/handoffs/001-gecmis.md`'ye arşivle, kökü 1 ekrana indir.
   - Eski `CLAUDE.md` / `.cursorrules` kurallarını `AGENTS.md` + `.agents/adapters/<runtime>.md`'ye taşı; kökte yalnız ≤5 satır işaretçi bırak (ADR 0001).
   - `node scripts/kit.mjs verify --compact` (`0 FAIL`) doğrulayıp geliştirme/bakıma geç.

Hizalama ve kit tazeleme, etkilenen yolları `.agents/kit-alignment.json` dosyasına kaydeder. Sonraki ajan kayıtla Git durumunu karşılaştırır ve doğruladığı kit farklarını tercihen ayrı bir commit'e alır. Kayıt, proje açılışında görünür.

## Proje Ekibi ve Kanıt

`kit.mjs init` lite ve full profillerine `.agents/project-workflow.json` ve başlangıç ekip sözleşmesi ekler. Yol ipuçları rol adaylarını oluşturur. Proje sahibi adayları gerçek kapsamla karşılaştırır. Mevcut profil korunur. Hizalama `--dry-run` ile profili veya önerisini gösterir ve `-Apply` ile eksik dosyaları oluşturur. İlk açılış ekip yolunu gösterir. [Kanıt biçimi ve Review/Release doğrulaması](docs/project-workflow.md).

## Ürüne Özel Kabul

Lite ve full profillerde [yaşam döngüsündeki ürün kabulü](.agents/workflows/lifecycle.md#ürün-kabulü) geçerlidir. Mevcut projeyi hizalarken gözlenen regresyonları proje checklist’ine veya ilgili skill’e ekle. Her senaryo beklenen davranışı, doğrulama ortamını ve kanıtı tanımlasın.

## Token & Branch Disiplini

- `CONTEXT.md` ≤ **60 satır**, `AGENTS.md` ≤ **160 satır** tutulur (proje `audit.rules` → `R26`/`R27` sınırı; kit kökünde aynı kurallar 120/320).
- Rutin açılış ve denetimlerde `--compact` kullan: `node scripts/kit.mjs context open --compact` ve `node scripts/kit.mjs verify --compact`.
- **Branch Standardı:** `develop` = günlük iş, `master` = milestone kapanınca merge + tag (`main` dalı kullanılmaz; mevcut repoda `main` varsa `node scripts/kit.mjs align --apply --normalize-branches` ile `master`'a taşınır).

## Bütünlük & Doğruluk Kontrolü Neleri Garanti Eder?

- `R09` (`links`): Tüm markdown dosyalarındaki göreli linklerin hedefi gerçekten var mı?
- `R25` (`ref-integrity`): `agent.config.json` içindeki `outputs` dosyaları diskte mevcut mu, `sourceKit` yolu geçerli mi, `.git` içinde `core.hooksPath` tanımlıysa `.githooks/pre-commit` mevcut mu?
- `R22` (`INDEX.md`) + `node scripts/kit.mjs index --check`: Dizin güncel mi?
- İleride kit güncellendiğinde dış projeyi tazelemek için: `node $env:AGENT_KIT_DIR/scripts/kit.mjs sync --external "<Proje Klasoru>"`.
