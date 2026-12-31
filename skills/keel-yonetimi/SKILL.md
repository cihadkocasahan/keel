---
name: keel-yonetimi
description: "Keel kökünde çalışan ajanın işletim kuralı: hangi katmanda değişiklik yapılacağını, hangi komutun hangi işi ürettiğini ve işin ne zaman 'bitti' sayılacağını bilir. Bu klasöre girildiğinde, şablon/script değiştirilecekken, araştırma yapılacakken veya yeni skill-ekip-Keel-proje üretilecekken kullanılır."
metadata:
  version: 0.2.0
  updated: 2026-11-16
  based_on: "(kök işletim skill'i)"
---

# Keel Yönetimi — Keel kökünü işletme

> Şablon: `templates/skill.md` · Üretim: `node scripts/keel.mjs new-skill` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Bu klasöre (Keel) her girişte, ilk üç dosyadan biri olarak
- `templates/`, `.agents/schemas/` veya `scripts/` değiştirilecekken
- Yeni skill / ekip / şablon / Keel / proje üretilecekken
- Araştırma yapılacaksa (önce yerel, sonra web)
- `node scripts/keel.mjs verify` FAIL verdiğinde kök nedeni bulmak için
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `AGENTS.md` (sözleşme) ve `CONTEXT.md` (canlı durum) — zorunlu
- `.agents/VERSION` ve `agent.config.json` (künye)
- Değişecek dosyanın hangi katmana ait olduğu: designer / Keel / proje
- Araştırma için: `research/`, `docs/adr`, git log, yerel mağazalar
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. `AGENTS.md` §1 okuma sırasını uygula: `session-bootstrap` → `session-openup` → bu skill → `CONTEXT.md` → `lifecycle.md`. Hangi katmanda olduğunu tek cümleyle yaz.
2. Başlangıç durumunu ölç: `node scripts/keel.mjs verify`. FAIL varsa yeni işe başlamadan önce onu düzelt.
3. Katman kuralı: değişiklik **önce Keel kökünde**. Projede bulunan hatayı burada düzelt, sonra `node scripts/keel.mjs sync` ile taşı. Projede yapılan düzeltme Keel'i atlıyorsa iş yarım sayılır.
4. Doğru üretici komutu seç: yeni doküman tipi → `new-template`; tek yetenek → `new-skill`; çoklu yetenek → `new-skills <paket>`; türev yetenek → `extend-skill`; ekip → `new-team --members`; yeni fabrika → `new-keel`; proje → `init`; Keel tazeleme → `sync` (hepsi `node scripts/keel.mjs <komut>`). Elle dosya kopyalayarak çoğaltma veya taşıma yapma.
5. **Araştırma önce yerelden başlar:** repo (`research/`, `docs/adr`, `git log`), kurulu mağazalar (`local-skill-scout`). Yerelde yoksa web'e çık; raporda hangi katmanın tarandığını yaz.
6. Yeni araç Node'da yazılır (R10). Var olan `.ps1` sarmalayıcısını düzenlediysen iki kural: UTF-8 **BOM** ile kaydet; harf sınıfı içeren regex'te `-cmatch` / `-cnotmatch` kullan (tr-TR'de `-match '[A-Z]'` 'I' harfini eşleştirmez).
7. Doğrula: `node scripts/keel.mjs verify` → Keel kökü 0 FAIL olana kadar. Dış projeler için `node scripts/keel.mjs upgrade <proje> --dry-run` (kilitsizse `adopt`) planını oku; `node scripts/keel.mjs sync --external <proje> --dry-run` fark varsa 2 döner.
8. Kaydı kapat: `CONTEXT.md` (aşama, kararlar, açık sorular) + karar niteliğindeyse `docs/adr/NNNN-*.md`.
9. Künyeyi kontrol et: `agent.config.json` → `keelVersion` + `templates` listesi güncel mi. `new-template` kendisi ekler; elle eklenen şablonu listeye sen yaz.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Değişen Keel dosyaları + yeşil `verify` çıktısı
- Güncel `CONTEXT.md` ve gerekiyorsa yeni ADR
- Gerekirse yeni `templates/<id>.md` + `.agents/schemas/<id>.json`, `skills/<slug>/SKILL.md`, `teams/<slug>/TEAM.md`
- Araştırma yapıldıysa `research/<tarih>-<konu>.md` (taranan katmanlar yazılı)
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] `node scripts/keel.mjs verify` → Keel kökü 0 FAIL
- [ ] `node scripts/keel.mjs sync --dry-run` → exit 0
- [ ] Değişiklik Keel kökünde yapıldı; projeler `keel.mjs upgrade` (kilitsizse `adopt`) ile taşınır
- [ ] Yeni/değişen `.ps1` dosyaları UTF-8 BOM'lu
- [ ] Araştırmada yerel katmanlar (repo, mağazalar) tarandı
- [ ] `CONTEXT.md` güncel; karar için ADR var
- [ ] `agent.config.json` şablon listesi gerçeği yansıtıyor
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Projede düzeltip Keel'i atlamak (sonraki tüm projeler eski hatayı devralır)
- Projedeki Keel kopyasını elle `Copy-Item` ile tazelemek (kilit ve künye geride kalır; `upgrade` elle değişmiş sayar)
- Araştırmada yalnız web'e bakmak: repo + yerel mağaza taranmadan karar vermek
- `-match '[A-Z]'` yazmak (tr-TR'de sessizce yanlış sonuç verir)
- BOM'suz `.ps1` yazmak (PS 5.1 Türkçe karakteri bozar)
- Şablonu elle yazıp şemayı atlamak (R14 parite yakalar)
- `verify` çalıştırmadan "bitti" demek
- Aynı bilgiyi ikinci bir dosyada tekrar etmek (tek kaynak: `AGENTS.md` + şablonlar)
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
- Bu Keel'in kendi birikimi: `AGENTS.md` (R1–R7, §3 komutlar, §8 tuzaklar) + `docs/adr/0001-0009` + `.agents/rules/audit.rules`
- Anthropic SKILL.md standardı — https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview — frontmatter (name, description) ve "ne zaman kullanılır" önceliği
- Yerel mağaza taraması (2026-11-16) — 1.202 skill / 12 mağaza; yerel arama kaynağı olarak kullanılır (rapor public repodan çıkarıldı)
<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
- `AGENTS.md`
- `CONTEXT.md`
- `.agents/workflows/lifecycle.md`
- `.agents/rules/audit.rules`
- `designer/DESIGNER.md`
<!-- @end -->

## 9. Komut ayrıntıları (AGENTS.md'den taşındı)

> `AGENTS.md` 16 KiB altında kalsın diye (Devin yalnız ilk 16 KiB'ı enjekte eder) ayrıntılı komut rehberi buraya taşındı. Davranış değişmedi.

### Yetenek ve ekip üretimi

```bash
# Ekip (altına skill eklenebilir)
node scripts/keel.mjs new-team "Özellik Teslimi"
node scripts/keel.mjs new-skill "Spec Yazımı" --team ozellik-teslimi

# Tek başına yetenek
node scripts/keel.mjs new-skill "Sözleşme İncelemesi"
```

Her ikisi de `skills/<slug>/SKILL.md` ya da `teams/<team>/members/<slug>/SKILL.md` üretir. Frontmatter (`name`, `description`) zorunludur (R12/R13). `--team` verildiğinde üye satırı `TEAM.md` → `@id:MEMBERS` bloğuna otomatik eklenir.

**Paket — kökten çoklu skill (araştır + mix):**

```bash
node scripts/keel.mjs new-skills designer/briefs/rust-pack.json
```

Bir brif → N skill. Her skill `sources` (hangi önceki çalışmalardan harmanlandı) ve `based_on` (köken) alanı taşır; böylece "bu yetenek nereden geldi" kaybolmaz.

**Türetme — projeye özel skill:**

```bash
node scripts/keel.mjs extend-skill rust-db "rust-db-backend" --project projects/veri-api
```

Temel skill'in gövdesini devralır, üstüne `## 0. Türetim` ve `## 9. Bu projede geçerli olanlar` bloklarını ekler; türev projenin `skills/` klasörüne yazılır. Böylece en küçük yapı taşı (skill) → proje skill'i → team member → team zinciri kurulur.

### Şablon üretimi (designer)

Yeni bir doküman tipi gerekiyorsa şablon elle yazılmaz; **brif** yazılır, Keel üretir:

```bash
node scripts/keel.mjs new-template designer/briefs/research.json
```

Brif → `templates/<id>.md` + `.agents/schemas/<id>.json`. Tasarım kuralları ve brif formatı: `designer/DESIGNER.md`. Şablon–şema paritesi `node scripts/keel.mjs verify` → R14 ile denetlenir.

### Keel üretimi (makineyi üreten makine)

Bu kittten yeni bir fabrika kopyası üretmek için:

```bash
node scripts/keel.mjs new-keel "Mobil Uygulama Keel'i"
```

`keels/<slug>/` altında tam kopya doğar (`scripts/`, `templates/`, `.agents/`, `designer/`). Kopyanın `AGENTS.md` dosyası `keel-agents` şablonundan **sorularla** doldurulur; künyesi `agent.config.json`'a yazılır. Kopya kendi şablonunu üretebilir, kendi projelerini açabilir.

### Proje init — universal iskeleti projeye özel doldur

```bash
node scripts/keel.mjs init "Sipariş Servisi" --profile full
```

Varsayılan profil `lite`: yeni lite proje `node scripts/keel.mjs init "<Ad>" --path <klasör>` ile kurulur (PowerShell girişi de buna devreder). Aşağıdaki akış `full` profil içindir.

Tek görüşmede dört dosya üretir: `AGENTS.md`, `CONTEXT.md`, `CHANGELOG.md`, `docs/handoff.md`. Klasör varsa Keel klasörlerini tazeler (`scripts/`, `templates/`, `.agents/`, `skills/`, `teams/`); proje dosyalarına (`AGENTS.md`, `CONTEXT.md`, `CHANGELOG.md`, `docs/`) yalnızca yoksa dokunur; mevcut dört doküman **ezilmez**, eksik olan `fill --only` ile tamamlanır. `--force` verilirse dördü de cevaplardan yeniden yazılır (yıkıcı).

### Keel güncellemesini projelere taşıma

```bash
node scripts/keel.mjs upgrade <proje> --dry-run         # kilitli proje: plan; sonra --dry-run olmadan uygula
node scripts/keel.mjs adopt <proje> --dry-run           # kilitsiz eski proje: geriye dönük kilit + yükseltme
node scripts/keel.mjs sync --external <proje> [--dry-run]     # sarmalayıcı: lite → upgrade/adopt, full → klasör kopyası
```

Lite projede plan kilide göre karar verir: elle değişmiş ya da Keel'den kalkan Keel dosyası silinmez, eski hali `.agentwork/archive/<zaman>-<eski>-to-<yeni>/` altına alınır (`ARCHIVE.md` + `manual`, ADR 0028), `AGENTS.md` yalnız `keel:begin/end` bloğunda değişir, `INDEX.md` yeniden üretilir. Keel deposu proje kopyası taşımaz (ADR 0016); `projects/` ve `keels/` git'e girmeyen yerel çalışma alanıdır. Künyeli full proje de kilitle yükselir; aşağıdaki klasör kopyası yalnız Keel kopyaları (`kind=Keel`) ve künyesiz klasörler içindir. Uygulama: `scripts/lib/sync.mjs`.

Keel-malı klasörler (`.agents`, `templates`, `scripts`, `designer`, `skills`, `teams`, `mcp`) ve `.gitignore` taşınır; `docs/`, `AGENTS.md`, `CONTEXT.md`, `agent.config.json` **taşınmaz** — kopyaya özel içerik taşırlar. Kopyanın kimlik kartında `keelVersion` güncellenir, `history`'ye `sync` satırı düşer. Kök `verify` kırmızıysa sync hiç başlamaz. Kopyada olup kökte olmayan dosya (proje türevi skill, kopyaya özel şablon) **silinmez**, "korunan" olarak raporlanır.

`--dry-run` aynı zamanda **CI kapısıdır**: `0` kopyalar güncel, `2` fark var, `1` kök verify kırmızı.

Tek projede hem Keel tazelemesi hem sorularla init gerekiyorsa `node scripts/keel.mjs init` doğru komuttur; ikisi aynı listeyi (`payload/payload.json` → `full.dirs`) okur.

### CI (GitHub Actions)

`.github/workflows/verify.yml` kök `verify --strict`, `sync --dry-run`, `index --check`, akış/iş akışı testleri ve Node testlerini (adopt fikstürü dahil) çalıştırır; Windows işi `.ps1` sarmalayıcılarını da dener. Kapılar insan değil **exit kodu** ile konuşur: `0` geçti, `1` FAIL, `2` fark var.

## 10. Bilinen tuzaklar (AGENTS.md §8'den taşındı)

- **Türkçe yerel ayar + regex.** `tr-TR` altında `'TOPIC' -match '^[A-Z]+$'` **False** döner (`I`.ToLower() = `ı`). Harf sınıfı kullanan her yerde `-cmatch` / `-cnotmatch` kullan.
- **PowerShell değişken adları harf duyarsız.** `$Answers` (yol) ile `$answers` (JSON) aynı değişkendir; ikinci atama birinciyi ezer.
- **UTF-8 BOM.** PS 5.1, BOM'suz `.ps1` dosyasını ANSI okur ve Türkçe karakterleri bozar. Script yazdıktan **ve her düzenlemeden** sonra BOM'u geri ekle (`apply_patch`/`edit` BOM'u düşürür); `node scripts/keel.mjs encoding --fix-bom` ekler, verify R36 BOM'suz ASCII dışı `.ps1`'i ve çift kodlanmış metni durdurur (ADR 0030).
- **Eski kopya.** Kopyadaki `scripts/` Keel'in eski sürümünü çalıştırırsa `fill` sessizce hiçbir şey doldurmaz; `node scripts/keel.mjs sync` ile tazele. `verify` bunu R15 ile "kopya geride" diye uyarır.
- **Kendi örneğini denetleme.** Kural metninde yazılı `<!-- @id:... -->` örneği anchor sanılabilir; `verify` kod span'lerini taramaz, sen de yazarken backtick içine al.
- **`.gitignore` kökten gelir.** `sync` kopyanın `.gitignore`'unu kökten yazar; projede elle eklenen satır (ör. `target/`) sonraki sync'te silinir. Ortak build çıktıları (`target/`, `node_modules/`, `dist/`) kök `.gitignore`'da tutulur.
- **Here-string içinde tek backtick.** `@" ... "@` (çift tırnaklı) içinde tek backtick kaçış karakteridir: `` `t `` TAB, `` `a `` BEL, `` `0 `` NUL, `` `$ `` literal `$` olur; bu yüzden `` `teams/x.md` `` gibi Markdown kod span'i bozulur ve `` `$Stack` `` doldurulmaz. Kod span'i için çift backtick yaz, ya da `@' ... '@` kullan. Denetim: `node tests/lint-ps-strings.mjs` (PowerShell gerekmez).
- **Ajan PowerShell'siz ortamda.** `pwsh`/`powershell` yoksa bütün komutlar yine çalışır: `node scripts/keel.mjs verify`. Node da yoksa ölçemediğini risk olarak yaz; "doğrulandı" deme.
- **Platform boyut sınırları.** Devin `AGENTS.md`'nin ilk 16 KiB'ını enjekte eder, Codex 32 KiB'ta keser; bu dosyayı 16 KiB altında tut, ayrıntıyı skill'e taşı.
- **Tekrar döngüsü.** Aynı cümle veya aynı komut iki kez birebir tekrarlanıyorsa ilerleme yoktur: dur, elde edilen kanıtı tek paragrafa indir, kullanıcıya **tek** soru sor. Komutu parametre değiştirmeden yeniden çalıştırma (§7).
- **Skill betiği ve kod dili (R4).** Kod, test dosyaları (`tests/*.test.mjs`, yardımcılar), betikler, dosya/klasör ve veri dosyası adları ile tanımlayıcılar istisnasız İngilizce yazılır; kullanıcıya görünen metin/doküman/rapor Türkçedir. Skill'lerin `scripts/` altındaki yardımcılar da İngilizce adla Node `.mjs` yazılır (tek komut dili); Python/PowerShell yalnız dışarıdan vendored gelen skill'lerde (`webapp-testing` gibi) kalır. `analiz.py` → `analyze.mjs` ve `yalit.mjs` → `isolate.mjs` geçişleri bu kuralın uygulamasıdır.
- **Tam test paketi (Windows concurrency + Linux Docker).** Windows'ta sınırsız paralel `node --test` kilitlenebilir (`package.json` `test` betiği `--test-concurrency=4` ile sınırlar). Push ve sürüm öncesi tek tek seçilmiş testlerle yetinme; `node scripts/keel.mjs linux -- npm test` ile tüm test paketini Ubuntu Docker konteynerinde (commit'lenmiş hali; makineye göre birkaç dakika) eksiksiz koş ki GitHub Actions CI ile birebir aynı doğrulama yerelde tamamlansın.
