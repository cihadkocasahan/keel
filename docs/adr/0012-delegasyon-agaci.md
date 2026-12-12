# ADR 0012 — Delegasyon ağacı: sınırı ekip sözleşmesi çizer, ağacı çalışma zamanı kurar

- **Tarih:** 2026-11-16
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Skill üretirken veya kullanırken 'skille ait ajan' oluşturuyor muyuz, alt ajanların altını tasarlıyor muyuz ve bu ağacı kim tasarlıyor sorusu açık kaldı. ADR 0009 dört ekseni (kapsam, kompozisyon, türetme, delegasyon) ayırdı ama delegasyonun **derinliği** ve **sahibi** yazılı değildi. Uygulamada ana ajan alt ajan açıyor (bu oturumda üç paralel araştırma çocuğu) ama bunun kuralı bir yerde yazmıyordu; ayrıca `extend-skill` ve `new-skills` gibi komutların ajan üretmediği de kayıtlı değildi.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Üç kural. (1) **Skill ajan sahiplenmez.** Skill bir yordam ve kaynak paketidir; ajanı çalışma zamanı yükler. Bir SKILL.md en fazla 'şu işi alt ajana devret' talimatı verebilir; ajan nesnesi, ajan tanımı veya ajan dosyası üretmez. `new-skill`, `new-skills`, `extend-skill` yalnız `SKILL.md` (+ `references/`) üretir. (2) **Sınırı ekip sözleşmesi çizer.** `teams/<ekip>/TEAM.md`: dallar (paralel/seri), altı alanlı devir sözleşmesi, bütçe sınıfı (S/M/L) ve kapılar. Hangi işin paralel açılabileceği ve hangi dosyalara dokunamayacağı burada yazılır. (3) **Ağacı çalışma zamanı kurar.** Ana ajan (konduktör) adım başına alt ajan açar; **derinlik 2** geçerlidir: ana ajan → alt ajan. Alt ajan kendi alt ajanını açmaz (bu ortamda çocuklarda delegasyon aracı yok; platformlarda destek değişir, varsayılan tek seviyedir). Daha derin iş, ağacı derinleştirerek değil, **dilimleri bölerek** çözülür.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
1) Her skile ajan tanımı gömmek: skill taşınabilirliği biter, aynı skill farklı platformda çalışmaz; ADR 0001 'araç bağımsız tek sözleşme' ile çelişir. 2) Sınırsız derinlik: bağlam ve maliyet patlar (Anthropic çok ajanlı sistemde ~15× token), hata ayıklama zorlaşır; ayrıca çocukların çocukları denetlenemez. 3) Ağacı şablonda `DELEGATION` bloğu olarak tanımlamak: `templates/team.md` değişir, mevcut üç `TEAM.md` yeniden üretim ister; kazanç, `TEAM.md` §4'teki dal tanımının zaten verdiği bilgiden fazla değil.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
Olumlu: sahiplik net — alt ajan açma kararı konduktörde, sınırlar yazılı, skill'ler ajan üretmiyor. Ağaç derinleşmediği için bağlam ve maliyet denetlenebilir kalıyor. Olumsuz: derinlik 2 sert kural; gerçekten üç katman gereken işlerde dilim bölmek gerekir (bu bilinçli tercih). Geri dönüş maliyeti düşük: kural ADR'den çıkarılır, `TEAM.md` dalları eskisi gibi çalışır.
<!-- @end -->
