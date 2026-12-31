# Yaşam Döngüsü — openup → plan → build → verify → close

Her oturum bu beş adımdan birindedir. Ajan önce **hangi adımda olduğunu `CONTEXT.md`'den okur**, sonra o adımın kapısını (gate) geçmeden sonrakine geçmez.

```
openup ──▶ plan ──▶ build ──▶ verify ──▶ close
   ▲                                        │
   └────────────────────────────────────────┘
```

## 1. openup — açılış (her oturum)

**Girdi:** yok
**Yap:** `AGENTS.md` → `CONTEXT.md` oku. `keel session open` çalıştır: tek satırlık açılış raporu (`Stack / Skill / Ekip / Mod / Eksik`) ve denetim sonucu verir. Mevcut durumun yeşil olduğunu gör.
**Komut:** isteği deftere yaz (`node scripts/keel.mjs instruction add`), paralel çalışmada kapsamı al (`node scripts/keel.mjs session start`). Rapor `Yarım oturum` diyorsa önce `node scripts/keel.mjs step takeover --note "<ne yarım kalmış>"` ya da `node scripts/keel.mjs close`.
**Çıktı:** tek cümlelik "bugün ne yapıyoruz" + etkilenecek dosya listesi.
**Kapı:** `CONTEXT.md` bayatsa (son güncelleme > 14 gün veya aktif iş uyuşmuyor) önce onu düzelt.
<!-- @profile:full -->
**Uygulama (full):** önce `skills/session-bootstrap/SKILL.md` (platform + yapı hizası), sonra `skills/session-openup/SKILL.md` (dört satırlık açılış raporu, salt-okunur).
<!-- @end-profile -->

## 2. plan — kırılım

**Girdi:** hedef (kullanıcı isteği) + `CONTEXT.md`
**Yap:** Hedefi doğrulanabilir dilimlere böl. Her dilim için: dokunulacak dosyalar, çıktı artefaktı (`docs/*.md`, kod, script), doğrulama komutu.
**Komut:** kod işi bir iş birimine bağlanır: `node scripts/keel.mjs queue start` ya da açık sprint (`node scripts/keel.mjs sprint open <NNN>`).
**Çıktı:** numaralı dilim listesi; belirsizlik varsa `[?]` ile işaretli.
**Kapı:** Geri alınamaz işlem veya kapsam değişikliği varsa **dur ve kullanıcıya tek soru sor**.

## 3. build — üretim

**Girdi:** plan dilimi
**Yap:** Kod işi ise önce `AGENTS.md`'deki komutlarla mevcut testleri yeşile al, sonra değiştir. Bilmediğin bilgiyi uydurma: `[?]` ile işaretle ve `CONTEXT.md` → Açık sorular'a yaz.
<!-- @profile:full -->
Doküman işi ise `node scripts/keel.mjs ask` → `node scripts/keel.mjs fill` hattını kullan; **şablonu atlamak yasak** (`AGENTS.md` R1).
<!-- @end-profile -->
**Çıktı:** üretilmiş dosyalar + `docs/` altında iz.
**Kapı:** Anchor'lar korunmuş, `@required:true` blokları dolu.

## 4. verify — denetim

**Girdi:** üretilen dosyalar
**Yap:** `node scripts/keel.mjs verify` çalıştır. FAIL varsa düzelt, tekrar çalıştır.
**Komut:** testi `node scripts/keel.mjs step run -- <test>` ile koş (kanıt yazılır), sonra adımı `node scripts/keel.mjs checkpoint --message "<özet>" --files <a,b>` ile commitle. Biten her dilim için build → verify → commit yinelenir.
**Çıktı:** 0 FAIL + WARN'ların gerekçesi; adımın commit'i.
**Kapı:** FAIL varken iş kapatılmaz. `--strict` ile WARN da kapatır.

### Ekip ve kanıt kaydı

`.agents/project-workflow.json` varsa işe başlamadan ekip yolunu ve etkilenen kabul adımlarını oku. Plan ve görev listesini proje içinde ilişkilendir. Review veya Release sırasında `node scripts/keel.mjs project-workflow verify` ile ilgili revizyona ait kapsam, doğrulama ve gerektiğinde bağımsız inceleme kaydını denetle. Desteklenen editör, ekip rollerini kendi çalışma zamanına bağlayabilir. Ürün kabulünün çalıştırılması ayrı bir adımdır.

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
3. Biten talimatı ve işi kapat: `node scripts/keel.mjs instruction done <T-…> --result --evidence`, `node scripts/keel.mjs queue done`.
4. Zinciri çalıştır: `node scripts/keel.mjs close --summary "<biten ve kalan>" --next "<komut>"`. Commit, birleştirme, sohbet özeti ve yerel depoya gönderim bu zincirdedir; `[DUR]` derse eksiği gider, yeniden çalıştır.
4a. Retrospektif/retrofit (aşama kapanışında ya da yeni karar eski işi etkilediğinde): konuşma, karar, plan, tasarım ve kod karşılaştırılır; bulunan eksik benzer yerlerin hepsine eklenir, ertelenen `node scripts/keel.mjs queue add` ile sıraya yazılır; tekrarlayan hata varsa kuralı ilgili skill'e yaz. Ayrıntı `skills/session-close/SKILL.md` adım 10.
Sürüm bu adımda çıkmaz: `node scripts/keel.mjs release` önerir, kullanıcı onaylar, `node scripts/keel.mjs sprint close <NNN>` çıkarır.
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
