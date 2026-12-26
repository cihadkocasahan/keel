---
license: Proprietary
name: ortam-kurulum
description: Hedef makinede ortam tespiti ve kurulum — once envanter cikar (OS, araclar, disk), sonra projenin gereksinim dosyasiyla (requirements.txt/package.json) karsilastir, eksikleri winget/pip/npm ile kur. "Gereksinimler yoksa kur", "ortami hazirla", "su programi kur" islerinde.
metadata:
  version: 1.0.0
  updated: 2026-12-26
---

# ortam-kurulum

Karşı PC'de önce **tespit**, sonra **kurulum**. Asla "belki vardır" diye
taşınmaz — envanter → fark → onaylı kur → doğrula.

## Akış

```
1. env.mjs scan            → makine envanteri + eksik temel araclar + winget adayları
2. env.mjs compare <requirements.txt|package.json>  → paket bazlı eksik listesi
3. Kullanıcıya farkı göster → onay al (geri alınamaz kurulum)
4. Kur:
   - pip paketleri     → env.mjs install <dosya> --apply  (önce dry-run)
   - temel araçlar     → winget akışı: search → show → install → doğrula
   - npm bağımlılıkları → proje kökünde npm install (lockfile varsa npm ci)
5. Doğrula: compare tekrar + aracın kendi --version/health komutu
```

## `scripts/env.mjs`

```bash
node scripts/env.mjs scan                        # envanter + eksik arac + winget adayi
node scripts/env.mjs inventory                   # sadece envanter
node scripts/env.mjs requirements requirements.txt   # parse edilmis JSON
node scripts/env.mjs compare requirements.txt  # OK/EKSIK listesi
node scripts/env.mjs install requirements.txt       # dry-run onizleme
node scripts/env.mjs install requirements.txt --apply # gerçek pip install
```

- **Varsayılan salt-okunur** — `--uygula` olmadan hiçbir şey kurulmaz.
- `requirements.txt` ayrıştırması: yorum/`-r`/opsiyonel satırlar atlanır,
  `paket==x.y` → `paket`. `pip show` ile kurulu kontrolü.
- `package.json`: dependencies+devDependencies listelenir; npm tarafında
  "kurulu mu" kontrolü `npm ls` ile yapılır (burada araç yokluğu raporlanır).
- Bilinmeyen dosya → "elle değerlendir" notu, uydurma yok.

## Araç → winget eşlemesi

| Araç | winget ID adayı |
|---|---|
| python | `Python.Python.3.13` |
| node | `OpenJS.NodeJS.LTS` |
| git | `Git.Git` |
| winget | `Microsoft.DesktopAppInstaller` |
| docker | `Docker.DockerDesktop` |
| code | `Microsoft.VisualStudioCode` |
| pwsh | `Microsoft.PowerShell` |

Eşlemede olmayan araç için `winget search <ad>` ile **doğru ID'yi bul** —
`winget search`/`show`/`install` adımlarıyla teslim zinciri güvenliği korunur
(imza + hash raporu mantığı aynı).

## Kurulum disiplini

1. `winget search` → birden fazla sonuçta kullanıcıya sor, en resmi/
   doğrulanmış olanı seç
2. `winget show <id>` → yayıncı + lisans kontrol
3. Sessiz kurulum: `--sessiz --accept-package-agreements --accept-source-agreements`
4. Kurulum sonrası `dogrula` ile imza/hash raporu
5. Doğrudan URL'den exe/msi indirme **yasak** (`--izin-ver` olmadan reddedilir)

## Senaryolar

- **"Yeni PC'ye projeyi kur"** → `scan` + projenin requirements.txt'si →
  fark raporu → onay → kur → `adim kos` ile projenin kendi testleri
- **"Müşteri cihazına X kur"** → bu skill'in `scan`'i ön teşhis; kurulum
  `scan`'i ön teşhis olarak önce çalışır)
- **"Script çalışmıyor, modül yok"** → `compare` ile pip eksiklerini bul
- **Docker gereken proje** → `scan` docker'ı YOK gösterirse winget ile kur,
  sonra `docker version` doğrula; Docker Desktop ilk açılışta WSL2 ister —
  `environment-setup-guide` (08) ile birlikte kullan

## Platformlar arası kullanım

`env.mjs` **Windows'a özgüdür** (winget/PATH). Skill'in akışı her
platformda geçerlidir — uzak makinede ajan köprüsü (ajan köprüsü `ExecCommand`,
MCP exec, SSH) ile aynı adımlar o platformun komutlarıyla koşulur:

| Adım | Windows | FreeBSD/OPNsense | Debian/Ubuntu |
|---|---|---|---|
| Envanter | `env.mjs scan` | `uname -a; pkg info; service -e; df -h; sockstat -46l` | `lsb_release -a; dpkg -l; ss -tlnp; df -h` |
| Gereksinim | `compare requirements.txt` | elle eşle (`pkg info <ad>`) | `dpkg -s <ad>` / `pip show` |
| Kurulum | `env.mjs install --uygula` / winget | `pkg install -y <paket>` (OPNsense'te core pkg yerine plugin/config.xml) | `apt install` / `pip install` |
| Doğrula | ilgili winget skill'i | `pkg info <paket>` + `<araç> --version` | `dpkg -s` + `--version` |

**Uzak makine reçetesi** (örn. ajan köprüsü agent'ı):
1. `uname -a` + `service -e`/`dpkg -l` ile envanter → dosyaya yazdır,
   `read_file` ile oku (TOON özetleme uzun çıktıyı gizler)
2. Gereksinimi ajan karşılaştırır; kurulum **her zaman onay ister**
   (kullanıcı onayı) — root yetkili agent'ta bile
3. Kur → `pkg info`/`dpkg -s` ile doğrula → raporla

Windows'ta `env.mjs` doğrudan; uzak Unix'te yukarıdaki tablo. macOS için
`brew list`/`softwareupdate` karşılığı aynen uygulanır.

## Sınırlar

- Bu makinede olmayan şeyleri **kurmaz**, sadece önerir — onay kullanıcıdan alınır.
- Sistem seviyesi değişiklik (servis, registry, PATH kalıcı) ilgili sistem skill'leri gibi ilgili skill'lere aittir.
- macOS/Linux'ta `scan` çalışır ama winget adayları Windows'a özgüdür;
  orada brew/apt önerisi SKILL.md'de elle yazılır.
