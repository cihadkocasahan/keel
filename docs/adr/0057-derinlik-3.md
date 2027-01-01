<!-- template: adr | schema: adr | üretim: node scripts/keel.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0057 — Delegasyon derinliği 3: takım lideri → usta → çırak

- **Tarih:** 2027-01-01
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
ADR 0012 delegasyon ağacını derinlik 2'de sabitledi (ana ajan → alt ajan; alt ajan alt ajan açmaz) ve gerekçesi maliyet/denetlenebilirlikti. Uygulamada hiyerarşi tek kat kalıyor: "usta işçi" ile "çırak" aynı düzlemde, rol farkı yalnız `.agents/roles/` sözleşmesinde yaşıyor; kullanıcı gerçek hayattaki CEO → müdür → işçi/çırak basamaklarının Keel'de karşılığını istedi. Ayrıca ekip/rol mekanizmaları (`teams/*/TEAM.md`, `.agents/roles/`) tanımlı olmasına rağmen pratikte az devreye giriyor — tek seviye düzlem bunu beslemiyor.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Delegasyon derinliği **3**'e çıkar; ADR 0012'nin "derinlik 2" maddesi bu kararla güncellenir, diğer üç kuralı (skill ajan sahiplenmez, sınırı `TEAM.md` çizer, ağacı çalışma zamanı kurar) aynen geçerlidir.

Basamaklar: **ana ajan (orkestratör/konduktör) → takım lideri ya da usta alt ajan → çırak (yaprak işçi)**. Çırak alt ajan açmaz; derinlik 3 sert tavandır.

Kurallar:

- **Seviye 3 yalnız yaprak iştir:** mekanik, dar dosya kapsamlı, tek adımlı doğrulamalı işler (arama/ayıklama, toplu dönüşüm, test koşusu, basit üretim). Planlama, sentez, kullanıcı teması ve kabul kararı seviye 3'e devredilmez.
- **Her sıçramada devir sözleşmesi:** altı alanlı devir (hedef, girdi, yazılabilir yollar, bağımlılık, doğrulama) seviye 2→3 geçişinde de zorunludur; çırak çıktısı takım lideri üzerinden ana ajana döner, atlanamaz.
- **Bütçe ve kapılar değişmez:** `TEAM.md` bütçe sınıfı (S/M/L) ve `implementer != reviewer` kuralı tüm seviyelerde geçerli; seviye-3 işçisi reviewer olamaz.
- **Kota freni:** günlük/haftalık kota sürdürülemez sınıra yaklaştığında seviye-3 açılmaz, işler seri ilerler.
- **Orkestratör bağı:** `calisma.mod=orkestrator` ya da `auto`'da orkestratör ölçütleri tutuyorsa seviye-2 "takım lideri" rolünü üstlenir; `tek-ajan` tercihinde derinlik yine en fazla 2'dir (alt ajan açmaz).

`Mod:` kararı (modplan) ve `TEAM.md` dal tanımları değişmez; derinlik yalnız çalışma zamanı davranışını genişletir.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **Derinlik 2'de kalmak:** reddedildi — kullanıcı hiyerarşi basamaklarını istedi; tek düzlemde "usta/çırak" rol farkı pratikte kullanılmıyor.
- **Sınırsız derinlik:** reddedildi — ADR 0012'nin maliyet/denetlenebilirlik gerekçesi geçerli; Anthropic çok ajanlı sistem ölçümü (~15× token) ve "çocukların çocukları denetlenemez" sorunu derinlik 4+'ta katlanır.
- **Yalnız rol matrisi genişletmek:** reddedildi — `.agents/roles/` zaten var ama ast-üst delegasyon olmadan "çırak"ın iş veremez; rol tek başına hiyerarşi kurmaz.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
`orchestration.md` (§1 tablo + §2.2), `.agents/adapters/*.md` derinlik satırları, `.agents/rules/terminology.md` delegasyon ağacı kartı, `context.mjs` açılış satırı ve CONTEXT/ADR dizinleri güncellenir; projelere `keel upgrade` ile gider. Risk: seviye-3 çıktısının kalitesi düştüğünde hata seviye 2'ye yükseltilir, döngü §3 tekrar kilidine tabidir. Geri dönüş: kural metinlerden geri alınır, kayıt formatı değişmez.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
ADR 0012 (bu kararla derinlik maddesi güncellendi), ADR 0056 (çalışma tarzı), ADR 0010 (ekip tasarımı)
<!-- @end -->
