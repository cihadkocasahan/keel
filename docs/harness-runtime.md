# Keel Harness Çalışma Zamanı

> İlgili karar: [ADR 0053](adr/0053-harness-runtime.md) · Modüller: `scripts/lib/harness.mjs`, `scripts/lib/pack.mjs`

Keel artık yalnızca projeye kopyalanan bir şablon seti (`lite` / `full`) değil; makineye sürümlü paket olarak kurulup hem yazılım hem de yazılım dışı çalışma alanlarını dışarıdan yönetebilen bir **Harness / CLI Çalışma Zamanı** (`thin` / `attached`) olarak da çalışır.

---

## 1. Dört Katmanlı Topolojik Hiyerarşi

Temel prensip üç kökün birbirinden ayrılmasıdır: `engineRoot` (kod ve kurallar) ≠ `stateRoot` (süreç hafızası) ≠ `projectRoot` (hedef klasör).

```text
[1] KAYNAK VE YAYIN (yalnız Keel geliştirirken)
    <keel-repo>  ──npm pack──▶  keel-kit-<sürüm>.tgz
                                       │
                        npm install -g ▼

[2] KURULU MOTOR — engineRoot (salt-okunur, release ile yenilenir)
    keel-kit/
    ├── scripts/keel.mjs       (tek CLI girişi: keel)
    ├── scripts/lib/*.mjs      (verify, open, session, harness, pack...)
    ├── packs/ops-generic/     (yerleşik işletme paketi, vcs: none)
    ├── skills/ & templates/   (çekirdek skill ve şablonlar)
    └── mcp/keel-server.mjs    (cwd destekli MCP sunucusu)
                                       │
                         okur / yazar  ▼

[3] SÜREÇ DEPOSU — stateRoot (kalıcı, ~/.keel veya KEEL_STATE_DIR)
    ~/.keel/
    ├── registry.json          (projectRoot <-> workspaceId)
    ├── packs/<id>/            (dış sektör / işletme paketleri)
    └── workspaces/<id>/
        ├── .agents/           (queue, instructions, lessons, sessions,
        │                       capabilities, deliveries, graph, archive)
        ├── .agentwork/        (adim.json, chats, memory, worktrees)
        └── (attached ise)     agent.config.json, CONTEXT.md, docs/
                                       │
                         hedef (cwd)   ▼

[4] HEDEF ÇALIŞMA ALANI — projectRoot (motor dosyası SIFIR)
    <urun-veya-isletme>/
    ├── thin (varsayılan):  keel.json, kısa AGENTS.md, CONTEXT.md, docs/
    └── attached (sıfır-iz): hiçbir Keel dosyası yok
```

---

## 2. Kim, Nerede, Ne Yapıyor?

| Aktör | Nerede çalışır? | Ne yapar? | Nereye yazar? |
|---|---|---|---|
| **Keel geliştiricisi** | Keel kaynak deposu | Motoru geliştirir, testleri koşar ve `.tgz` paketi üretir. | Keel deposu + paket |
| **Kurulu `keel` CLI** | Hedef klasör (`cwd`) | `projectRoot`, `stateRoot`, `engineRoot` ve varsa `packRoot` çözer. | Süreç → `stateRoot`, ürün → `projectRoot` |
| **AI Ajanı** | Hedef klasör | `keel open` veya MCP ile bağlamı okur; `pack` + çekirdek skill'leri görür. | Ürün kodu → `projectRoot`, kayıtlar → `keel` |
| **Keel MCP Sunucusu** | Kurulu motordan | `cwd` parametresiyle `keel_open`, `keel_verify`, `keel_queue`, `keel_workspaces` sunar. | Salt-okunur (yazma `confirm:true` kapılı) |
| **Git Hooks** | `.git/hooks/` (Git dışı) | 3 satırlık köprü: `pre-commit`, `commit-msg`, `pre-push` → `keel hook`. | Yazmaz; geçer veya durdurur |
| **CI Runner** | GitHub / Gitea Actions | Kurulu paketten `keel verify --strict` çalıştırır. | Çıkış kodu ve rapor |

---

## 3. Dört Temel İş Akışı

### Akış A — Çalışma Alanı Bağlama (`attach`)

```bash
# Varsayılan: thin kipi (keel.json + kısa AGENTS.md + CONTEXT.md projede)
keel attach <klasor>

# Sıfır-iz: attached kipi (hedef klasöre tek dosya bile yazılmaz)
keel attach <klasor> --mode attached

# Bağlı tüm alanları listele / bağlantıyı kaldır
keel workspaces
keel detach <klasor> [--purge-state]
```

### Akış B — Günlük Ajan Oturumu

1. Ajan hedef klasörde `keel open --task "<istek>"` çalıştırır.
2. Kurulu motor `cwd` üzerinden `stateRoot` klasörünü bulur; kuyruk, talimat, ders, oturum ve `verify` özetini döner; çekirdek ve pack skill'lerini keşfeder.
3. `keel queue add`, `keel instruction add`, `keel session start`, `keel lesson add` çıktıları `stateRoot/.agents/` altına yazılır; hedef repoda `git status` kirlenmez.

### Akış C — Test Kanıtı, Commit veya Teslim

- **Yazılım (`vcs: git`):** `keel step run -- <test>` kanıtı `stateRoot/.agentwork/adim.json` içine yazar; `keel checkpoint` veya `git commit` sırasında `.git/hooks/` köprüsü `keel hook` ile kapıları koşar.
- **İşletme / Operasyon (`vcs: none`):** Git gerekmez; `keel verify` → 0 FAIL sonrası `keel deliver --summary "<özet>" --approved-by "<onaylayan>"` ile onaylı teslim kaydı tutulur.

### Akış D — Keel Sürüm Güncelleme (Yerel `npm pack`)

```bash
# Keel kaynak deposunda yeni sürüm paketi üret
npm pack

# Makineye global kur (stateRoot altındaki kayıtlar dokunulmadan kalır)
npm install -g ./keel-kit-<sürüm>.tgz
```

Hedef projelerde motor kopyası olmadığı için 90+ dosyalık `upgrade` farkı oluşmaz.

---

## 4. Eski `lite` / `full` Projeden Kayıpsız Geçiş (`--migrate`)

Mevcut `lite` ve `full` projeler `stateRoot === projectRoot` kuralıyla kırılmadan çalışmaya devam eder. Geçirmek için:

```bash
# 1) Önce hiçbir şeye dokunmadan önizle
keel attach <eski-proje> --migrate --dry-run

# 2) Temiz git ağacında uygula
keel attach <eski-proje> --migrate
```

Geçiş sırasında yapılanlar:

- `.agents/` süreç kayıtları (`queue.md`, `instructions.md`, `lessons.md`, `sessions*`, `capabilities.json`, `toolbox.json`, `archive/` vb.) ve `.agentwork/` kayıpsız `stateRoot` altına taşınır.
- `.agents/keel.lock.json` içinde `owner: "keel"` olan motor dosyaları ve `.githooks/` temizlenir; elle değiştirilmiş bir motor dosyası varsa silinmeden önce `stateRoot/migrated-backup/` içine yedeklenir.
- Projeye özel `skills/`, `tools/`, `src/`, `CONTEXT.md` ve `docs/` korunur.
- `agent.config.json` ayarları korunarak `keel.json` üretilir; `AGENTS.md` içindeki `keel:begin/end` bloğu ince harness bloğuna küçültülür.
- `.git/hooks/` içine 3 satırlık ince köprü kurulur ve eski `core.hooksPath = .githooks` ayarı temizlenir.

---

## 5. Özellik Gruplarının Katman Eşlemesi

| # | Özellik Grubu | Komutlar | Motor (`engineRoot`) | Süreç (`stateRoot`) | Hedef (`projectRoot`) |
|---|---|---|---|---|---|
| 1 | Oturum & Devir | `open`, `session`, `close`, `context`, `session-retro` | Komut ve kurallar | `sessions.json`, `claims`, `logs/`, `memory/` | Kod & git worktree |
| 2 | İş & Hafıza | `instruction`, `queue`, `decision`, `lesson`, `chat`, `archive` | Şema ve mantık | `queue.md`, `instructions.md`, `lessons.md`, `chats/` | `docs/decisions.md` (`thin`) |
| 3 | Doğrulama & Kapılar | `verify`, `step`, `checkpoint`, `committer`, `encoding`, `load` | `audit.rules` + motor | `adim.json`, `encoding-baseline.json` | Taranan dosyalar |
| 4 | Hooks, Dal & Teslim | `hook`, `sprint`, `release`, `deliver` | Hook ve teslim kapıları | `sprints.json`, `deliveries.md` | `.git/hooks/` köprüsü, dal/tag |
| 5 | Doküman & Grafik | `ask`, `fill`, `adr`, `doc-check`, `docs-site`, `index`, `graph` | 15 şablon + şema | `graph.json` cache | `docs/`, `CHANGELOG.md` (`thin`) |
| 6 | Mod, Paket & Yetenek | `mode`, `discover`, `packs`, `capability`, `recon`, `agent` | Modlar + 16 stack paketi | `capabilities.json` | `keel.json` (`thin`) |
| 7 | Fabrika & Üreticiler | `new-skill`, `extend-skill`, `new-team`, `team`, `new-template` | Üreticiler | Ekip kütüğü (`attached`) | Projeye özel skill (`thin`) |
| 8 | Araç Disiplini | `toolbox`, `shotocr.mjs` | Yardımcılar | `toolbox.json` | `tools/` |
| 9 | Harness & Domain Pack | `attach`, `detach`, `workspaces`, `pack`, `install`, `upgrade` | Harness & Pack motoru | `registry.json`, `packs/` | `keel.json` (`thin`) / yok (`attached`) |
| 10 | Öz-Doğrulama | `alignment-test`, `flow-test`, `rebuild`, `npm test` | Keel kaynak deposu | Geçici test alanı | — |
| 11 | MCP & Plugin | `mcp/keel-server.mjs`, `plugin.json` | MCP sunucusu | `cwd` üzerinden okuma | Hedef `cwd` |

---

## 6. Sektöre Özel Domain Pack ve Yazılım Dışı İşletmeler (`vcs: none`)

Keel çekirdeği hiçbir sektör adı bilmez; yalnız iki temel motor kipini (`vcs: "git"` ve `vcs: "none"`) ve `pack.json` sözleşmesini tanır. Sektör veya işletme kuralları dışarıda ayrı bir **Domain Pack** olarak yaşar:

```bash
# Yerleşik ve kullanıcı paketlerini listele (ör. ops-generic)
keel pack list

# Yeni bir sektör / işletme paketi üret ve doğrula
keel pack init "Acil Lojistik" --domain logistics --vcs none
keel pack verify acil-lojistik

# Git gerektirmeyen işletme klasörüne bağla ve onaylı teslim kaydet
keel attach <isletme-klasoru> --pack acil-lojistik
keel open --task "Yeni tedarikçi teklifi"
keel verify
keel deliver --summary "Tedarikçi teklifi onaylandı" --approved-by "Operasyon Müdürü"
```

Yeni bir işletme için baştan sona keşif, pack üretimi ve doğrulama akışını `skills/harness-architect/SKILL.md` yürütür. Yerleşik referans paket: `packs/ops-generic/`.

---

## 7. Yeni PC Kurulumu, Yapılandırma (`setup`) ve Yedekleme (`export` / `import`)

### Etkileşimli veya Parametreli Kurulum (`keel setup`)

```bash
# Etkileşimli (sorularla)
keel setup

# Parametreli (CI veya tek komut kurulum; chatHooks varsayılan kapalı, isteğe bağlı açılabilir)
keel setup --default-mode thin --lang auto --committer-name "Ad Soyad" --committer-email "ad@ornek.com"
keel setup --chat-hooks            # arka planda (bekletmeden) sohbet dökümü kaydını aç
keel setup --no-chat-hooks         # sonradan kapat
keel chat hook --bg                # ajan hook'undan (Stop/PreCompact/SessionEnd) 0ms detached çağrı

# Format sonrası hem ayar hem yedek geri yükleme
keel setup --from-backup ./keel-yedek --non-interactive
```

### Komple Makine veya Proje Bazlı Yedekleme

```bash
# Komple makine yedeği (tüm workspaces + özel packs + registry + settings)
keel export --all --out ./keel-yedek

# Tek proje yedeği (yalnız o projenin state'i + varsa özel pack'i)
keel export <proje-klasoru> --out ./proje-yedek

# Yeni PC'ye geri yükle (farklı klasör yoluna bağlayarak)
keel import ./keel-yedek
keel import ./proje-yedek --project <yeni-proje-yolu>
```

---

## 8. Çoklu İstemci / Subagent Paralel Orkestrasyonu

Farklı AI istemcileri (Devin, Claude Code, Antigravity, Codex) veya aynı istemcideki birden çok oturum aynı kuyrukta çakışmadan paralel çalışabilir:

```bash
# Orkestratör işleri böler ve oturumlara dağıtır (hedef oturumun posta kutusuna da düşer)
keel queue add "API uçları" --p P1
keel queue add "Arayüz ekranları" --p P1
keel queue assign Q-001 --session devin-1 --agent devin --scope "src/api/" --note "REST şemasını koru"

# İkinci oturum kendi boş işini kuyruktan sahiplenir (çakışan sahiplenme reddedilir)
keel queue claim Q-002 --session claude-1 --scope "src/ui/"

# Her oturum başkasının işine dokunmadan yalnız kendi işini kapatır veya serbest bırakır
keel queue done --session devin-1 --note "testler yeşil"
keel queue release Q-002 --note "sonraya ertelendi"
```


