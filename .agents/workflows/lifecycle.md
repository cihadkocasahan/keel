# Yaşam Döngüsü — openup → plan → build → verify → close

Her oturum bu beş adımdan birindedir. Ajan önce **hangi adımda olduğunu `CONTEXT.md`'den okur**, sonra o adımın kapısını (gate) geçmeden sonrakine geçmez.

```
openup ──▶ plan ──▶ build ──▶ verify ──▶ close
   ▲                                        │
   └────────────────────────────────────────┘
```

## 1. openup — açılış (her oturum)

**Girdi:** yok
**Yap:** `AGENTS.md` → `CONTEXT.md` oku. `node scripts/kit.mjs open` çalıştır: tek satırlık açılış raporu (`Stack / Skill / Ekip / Mod / Eksik`) ve denetim sonucu verir. Mevcut durumun yeşil olduğunu gör.
**Çıktı:** tek cümlelik "bugün ne yapıyoruz" + etkilenecek dosya listesi.
**Kapı:** `CONTEXT.md` bayatsa (son güncelleme > 14 gün veya aktif iş uyuşmuyor) önce onu düzelt.
<!-- @profile:full -->
**Uygulama (full):** önce `skills/session-bootstrap/SKILL.md` (platform + yapı hizası), sonra `skills/session-openup/SKILL.md` (dört satırlık açılış raporu, salt-okunur).
<!-- @end-profile -->

## 2. plan — kırılım

**Girdi:** hedef (kullanıcı isteği) + `CONTEXT.md`
**Yap:** Hedefi doğrulanabilir dilimlere böl. Her dilim için: dokunulacak dosyalar, çıktı artefaktı (`docs/*.md`, kod, script), doğrulama komutu.
**Çıktı:** numaralı dilim listesi; belirsizlik varsa `[?]` ile işaretli.
**Kapı:** Geri alınamaz işlem veya kapsam değişikliği varsa **dur ve kullanıcıya tek soru sor**.

## 3. build — üretim

**Girdi:** plan dilimi
**Yap:** Kod işi ise önce `AGENTS.md`'deki komutlarla mevcut testleri yeşile al, sonra değiştir. Bilmediğin bilgiyi uydurma: `[?]` ile işaretle ve `CONTEXT.md` → Açık sorular'a yaz.
<!-- @profile:full -->
Doküman işi ise `ask.ps1` → `fill.ps1` hattını kullan; **şablonu atlamak yasak** (`AGENTS.md` R1).
<!-- @end-profile -->
**Çıktı:** üretilmiş dosyalar + `docs/` altında iz.
**Kapı:** Anchor'lar korunmuş, `@required:true` blokları dolu.

## 4. verify — denetim

**Girdi:** üretilen dosyalar
**Yap:** `node scripts/kit.mjs verify` (veya `.\scripts\verify.ps1`; ikisi aynı denetim) çalıştır. FAIL varsa düzelt, tekrar çalıştır.
**Çıktı:** 0 FAIL + WARN'ların gerekçesi.
**Kapı:** FAIL varken iş kapatılmaz. `-Strict` ile WARN da kapatır.

### Ekip ve kanıt kaydı

`.agents/project-workflow.json` varsa işe başlamadan ekip yolunu ve etkilenen kabul adımlarını oku. Plan ve görev listesini proje içinde ilişkilendir. Review veya Release sırasında `scripts/project-workflow.ps1 -Mode Verify` ile ilgili revizyona ait kapsam, doğrulama ve gerektiğinde bağımsız inceleme kaydını denetle. Desteklenen editör, ekip rollerini kendi çalışma zamanına bağlayabilir. Ürün kabulünün çalıştırılması ayrı bir adımdır.

### Ürün kabulü

Değişen davranış için kabul ölçütünü uygulamadan önce yaz. Her senaryo önkoşulu, normal giriş yolunu, gözlenebilir beklenen sonucu ve kanıtı belirtir. Yalnızca etkilenen akışları seç:

| Değişiklik | Kabulde ölçülecek davranış |
|---|---|
| Hizmet, masaüstü, kurulum | Temiz kurulum ve mevcut sürümden yükseltme. Çalışma modu, yeniden başlatma, tek örnek ve mod korunumu. Arayüz kapatıldığında hizmetin durumu. |
| Paket ve güncelleme | Paketin gerçek sürümü, hedef platformu ve bütünlüğü. Kısmi hata ve yeniden deneme. Önceki çalışan sürüme dönüş veya açık hata durumu. |
| İletişim, yetki ve trafik | İzinli ve reddedilen çağrılar. Bağlantı kaybı ve geri dönüş. Gerekliyse tekrar teslim, abonelik temizliği ve birden çok izleyicide mesaj sayısı. |

Repo bütünlüğü, derleme ve ürün kabulü sonuçlarını ayrı kaydet. Her sonucu `geçti`, `kaldı`, `çalıştırılmadı` veya `kapsam dışı` olarak bildir. Geçen ölçüme sürüm/commit, ortam, komut veya senaryo ve çıktı konumunu ekle. Son iki durum için gerekçe yaz. Kullanıcı çalıştırmayı istemediyse statik bulguları kaydet ve ürün kabulünü açık bırak.

Paket, servis veya harici sistem etkileyen senaryolarda yetkili izole ortamı ve test kimliklerini kullan. Ürüne özel senaryoları proje checklist’inde veya ilgili skill’de tut. Yayımdan önce o sürümün zorunlu senaryoları geçmelidir.

## 5. close — kapanış

İşe özel kapanış ve devir `.agents/workflows/orchestration.md` §6 ile yapılır. Ortak proje kapanışını aktif oturumlar kapandıktan sonra yürüt.

**Girdi:** yeşil verify
**Yap:**
1. `CONTEXT.md` güncelle: aşama, son kararlar, açık sorular, sıradaki adım.
2. Karar niteliğinde bir seçim yapıldıysa `docs/adr/NNNN-*.md` ekle (mevcut ADR'lerin biçimiyle).
3. Tek satır İngilizce commit özeti + gövdede "why".
**Çıktı:** güncel `CONTEXT.md`, gerekiyorsa yeni ADR, commit.
**Kapı:** `AGENTS.md` §6 DoD listesi işaretlenmiş.
<!-- @profile:full -->
**Uygulama (full):** `skills/session-close/SKILL.md` (verify → CONTEXT → CHANGELOG → handoff → ADR → commit özeti).
<!-- @end-profile -->

<!-- @profile:full -->
## Rol → adım eşlemesi

| Adım | Sorumlu persona |
|---|---|
| openup, close | (herkes — sözleşme işi) |
| plan | `analyst`, `architect` |
| build | `builder` |
| verify | `reviewer` |
<!-- @end-profile -->
