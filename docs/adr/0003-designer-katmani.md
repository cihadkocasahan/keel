# ADR 0003 — Şablonları üreten initiator/designer katmanı

- **Tarih:** 2026-11-15
- **Durum:** Kabul edildi

## 1. Bağlam

Önceki adımda şablonlar elle yazılıyordu: `templates/x.md` ve `.agents/schemas/x.json` iki ayrı yerde, elle senkron tutuluyordu. Yeni bir doküman tipi gerektiğinde iki dosyayı da elle yazmak gerekiyordu ve aralarında sessizce ayrışma riski vardı (anchor var, soru yok → `fill` o bölümü asla doldurmaz, kimse fark etmez).

Kullanıcı isteği: **"şablonları oluşturan initiator/designer kit"** — kökte bir tasarım katmanı, altındaki öğeler şablonların kendisi.

## 2. Karar

Kökte `designer/` katmanı açılır. Ürünleri `templates/` altındadır.

- `designer/DESIGNER.md` — tasarım sözleşmesi: 7 kural (tek sorumluluk, 5–9 bölüm, bölüm = soru, `required` yalnızca doğrulanabiliyorsa, `BÜYÜK_HARF` anchor, çıktı `docs/` altına, şablon tek başına okunabilir) + brif formatı + şablon kataloğu.
- `designer/briefs/<id>.json` — brif: `id`, `title`, `output`, `docTitle`, `meta[]`, `sections[]`.
- `scripts/new-template.ps1` — brifi doğrular (id deseni, benzersiz anchor, ≥2 bölüm) ve **iki dosyayı birlikte** üretir.
- `verify.ps1` → **R14 parite**: her `{{ANS:X}}` ve `@id:X` için şemada soru arar. Şablon ile şema artık ayrışamaz.

Parite kuralı iki ayrıntıyı bilir: bir şema birden çok şablonu besleyebilir (`project.json` → 4 dosya; eşleme `outputs[].template` üzerinden kurulur) ve kod span'i içindeki örnek işaretler anchor sayılmaz.

## 3. Alternatifler

- **Şablonları elle yazmaya devam etmek:** iki dosya arasında parite garantisi yok; bu ADR'nin çıkış nedeni tam olarak buydu (R14 ilk çalıştırmada `project-agents.md`'de bir uyumsuzluk yakaladı).
- **Tek dosyada şablon + şema (YAML frontmatter ile sorular):** yazarken pratik, ama markdown şablonunun okunabilirliğini bozar ve `verify` ayrı dosya varsayımına dayanır.
- **Hazır şablon kütüphanesi (Spec Kit/BMAD) kullanmak:** kavramları alındı; brif→üretim mekanizması bizim ihtiyacımız (Türkçe başlıklar, anchor denetimi, PS 5.1).

## 4. Sonuçlar

**Olumlu:** Yeni doküman tipi tek brif + tek komut. Şablon–şema paritesi makine garantili. Katalog (`DESIGNER.md` §5) neyin var olduğunu tek bakışta gösteriyor.

**Olumsuz:** Brif yazmak, şablonu elle yazmaktan biraz daha soyut; ilk kullanımda `-Brief` yolunu hatırlamak gerekir. Üretilen şablonun bölüm sırası brife bağlı — yeniden sıralamak için brifi düzenleyip `-Force` ile üretmek gerekir.

**Geri dönüş maliyeti:** Düşük — `designer/` silinse üretilmiş şablonlar çalışmaya devam eder; yalnızca yeni şablon üretimi elle yapılır.
