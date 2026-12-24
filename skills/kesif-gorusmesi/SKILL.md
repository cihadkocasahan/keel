---
name: kesif-gorusmesi
description: "Yeni ürün ya da büyük özellik başlarken karar noktalarını (kapsam, ilk sürüm, platform, yetki, veri, dağıtım) projenin modundan çıkarır, her birini 2-4 seçenek, bedel ve öneriyle kullanıcıya sorar, cevabı kimin verdiğiyle karar günlüğüne yazar; çözülmemiş karar varken iş dilimlere bölünmez. 'Yeni proje', 'ürünü kuralım', 'nasıl bölelim', 'alternatifler neler' dendiğinde ve plan öncesinde kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-12-16
  based_on: proje-tarifi, coding-work-plan
---

# Keşif görüşmesi — karar noktalarını seçenekleriyle sor, kaydet

> Orkestratör: `skills/keel-akis/SKILL.md`. Sıra: `proje-tarifi` (algılanamayan temel bilgi) → **kesif-gorusmesi** (karar noktaları) → `coding-work-plan` → `plan-to-spec` → `spec-to-slices`.

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Yeni ürün kurulurken ya da projenin modu ilk kez belirlenince
- Büyük bir özellik planlanmadan önce (kapsam, sıralama ya da platform seçimi gerekiyorsa)
- Kullanıcı "alternatifler neler", "nasıl bölelim" dediğinde
- `keel.mjs discover` açık karar noktası gösterdiğinde
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `node scripts/keel.mjs mode` çıktısı (mod, roller, kapılar)
- `node scripts/keel.mjs discover` çıktısı (açık karar noktaları, seçenekler, öneri)
- `CONTEXT.md` ve varsa mock ya da referanslar (algılanabilen bilgiyi sormamak için)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Modu doğrula: `keel.mjs mode`. Algılanan mod yanlışsa bunu ilk soru yap; cevaba göre `keel.mjs mode --set <id>`.
2. `keel.mjs discover` ile açık karar noktalarını al. Projeden algılanabilen ya da kullanıcının zaten söylediği bir noktayı sorma; onu `decidedBy: agent` ile kaydet ve gerekçesini yaz.
3. Modda olmayan ama bu işe özgü karar noktası varsa (ör. veri saklama süresi) onu da 2-4 seçenek, bedel ve öneriyle ekle.
4. Bir mesajda en çok 4 karar sor. Claude Code'da yapılandırılmış soru aracını (AskUserQuestion) kullan, önerilen seçenek ilk sırada ve "(Önerilen)" etiketli olsun. Diğer ajanlarda numaralı liste ver.
5. Cevapları `{ "decidedBy": "user", "answers": { "<id>": "<değer>" } }` dosyasına yaz ve `keel.mjs discover --answers <dosya>` ile karar günlüğüne (`docs/decisions.md`) işle.
6. Cevaba göre açılan yeni noktalar için en çok 3 tur yap; kalanı `[?]` ile `CONTEXT.md` → Açık sorular'a ertele.
7. Önemli ve geri dönüşü pahalı karar (platform, veri modeli, dağıtım) için ayrıca ADR yaz (`keel.mjs adr new`).
8. Açık karar noktası kalmadıysa `coding-work-plan` ile planı dilimlere böl.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- `docs/decisions.md`: her karar için soru, seçenekler, seçilen, kim seçti, gerekçe
- Gerekiyorsa ADR ve `CONTEXT.md` açık soru satırları
- Künyede doğru mod (`agent.config.json` → `mode`)
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Algılanabilen hiçbir şey sorulmadı
- [ ] Her soruda 2-4 seçenek, bedel ve tek öneri vardı
- [ ] Bir turda en çok 4 soru; en çok 3 tur
- [ ] Ajanın kendi verdiği kararlar günlükte `ajan` olarak işaretli ve kullanıcıya sunuldu
- [ ] Açık karar varken dilim üretilmedi
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Kapsam kararını kullanıcıya sormadan verip "kullanıcı seçti" diye kaydetmek
- Tek seçenekli ya da öneri içermeyen soru
- Her cevaptan sonra yeni soru yağmuru; tur sınırını aşmak
- Karar günlüğünü elle düzenlemek (komut yazar)
<!-- @end -->
