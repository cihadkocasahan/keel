# ADR 0004 — Kalıcı init kaydı ve kit üreten kit

- **Tarih:** 2026-11-15
- **Durum:** Kabul edildi

## 1. Bağlam

İki ihtiyaç aynı anda ortaya çıktı:

1. **Kalıcı init.** `init-project.ps1` her çalıştığında cevapları yeniden soruyor ve "bu proje hangi fabrikadan, hangi sürümle, hangi şablonlarla üretildi" sorusunun yazılı cevabı yoktu. Sonuç: proje ile kit arasındaki bağ yalnızca hafızada.
2. **Makineyi üreten makine.** Kitin kendisinden yeni bir kit (fabrika kopyası) üretilemiyordu; her yeni alan/makine için dosyalar elle kopyalanıyordu.

## 2. Karar

**A. Kimlik kartı (`agent.config.json`)** — her kit ve her proje kökünde bir tane:

| Alan | Anlam |
|---|---|
| `kind` | `kit` veya `project` |
| `kitVersion` | Üreten kitin sürümü (`.agents/VERSION` ile karşılaştırılır) |
| `initializedAt` | İlk init zamanı — yeniden init'te **korunur** |
| `templates` | Bu klasörün kullandığı/ürettiği şablonlar |
| `outputs` | Init'in ürettiği dosyalar |
| `answers` | Cevapların yolu (yeniden init'te yeniden sormamak için) |
| `history` | Son 20 init/üretim kaydı (kim, ne zaman, hangi sürüm) |

Yazan: `init-project.ps1` (proje), `new-kit.ps1` (kit), `new-template.ps1` (şablon listesini ekler). Denetleyen: `verify.ps1` → **R15** (kart yoksa WARN; sürüm uyuşmazlığı veya kartta yazan şablon eksikse FAIL).

**B. Kit üreten kit (`new-kit.ps1`)** — `kits/<slug>/` altında tam bir fabrika kopyası üretir: `scripts/`, `templates/`, `.agents/`, `designer/`, `skills/`, `teams/`. Kopyanın sözleşmesi (`AGENTS.md`) sorularla doldurulur — yani **yeni kit kendi kimliğine soru-cevapla kavuşur**. Kopya, kendi şablonunu üretebilir, kendi projelerini açabilir; `verify` kopyanın içinde de çalışır.

**C. İç içe soru-cevap.** Üç seviye aynı mekanizmayı kullanır:

```
seviye 0  designer brifi  ──new-template──▶  şablon + şema
seviye 1  kit brifi       ──new-kit───────▶  yeni kit (kendi AGENTS.md'si sorularla)
seviye 2  proje brifi     ──init-project──▶  projeye özel AGENTS/CONTEXT/CHANGELOG/handoff
```

## 3. Alternatifler

- **Sadece `.answers/*.json` ile yetinmek:** cevaplar var ama künye yok; hangi sürümün ürettiği bilinmiyor, şablon listesi ile gerçek dosyalar ayrışabiliyor.
- **`git subtree` / symlink ile tek kaynak:** başka makineye taşınabilirlik ve izin sorunları (ADR 0001'de aynı gerekçeyle reddedildi).
- **Kit kopyasını elle çoğaltmak:** `scripts/` kopyası sessizce eskiyebiliyor — bu ADR'nin çıkış nedenlerinden biri.

## 4. Sonuçlar

**Olumlu:** Her klasör kendi künyesini taşıyor; sürüm uyuşmazlığı `verify`'da WARN olarak görünüyor; yeni alan/makine için tek komut; üç seviye aynı komut deseni.

**Olumsuz:** `agent.config.json` ikinci bir "doğru kaynak" — şablon silinirse kart bayatlar (R15 yakalar, ama elle düzeltmek gerekir). Kit kopyaları zamanla ana kittten ayrışır; senkron için ana kitten `new-kit -Force` (veya elle `Copy-Item`) gerekir.

**Geri dönüş maliyeti:** Düşük — kart dosyası silinse üretim çalışmaya devam eder, yalnızca künye ve sürüm denetimi kaybolur.
