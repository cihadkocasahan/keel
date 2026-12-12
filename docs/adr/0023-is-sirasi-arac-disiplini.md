<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs fill adr --out docs/adr/NNNN-slug.md -->
# ADR 0023 — İş sırası ve araç disiplini: odak kalıcı sırada, tekrar eden betik kalıcı araçta

- **Tarih:** 2026-12-12
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Kullanıcı iki sorun bildirdi. Birincisi: uzun sohbette ajan araya giren isteklerle konudan sapıyor, önceliği şaşırıyor; istenen, sıradaki işlerin mevcut duruma göre önceliklendirilip yeniden sıralanması, araya giren önemli sözlerin sıraya eklenip zamanı gelince değerlendirilmesi. Kitte bunun için yalnız metin kuralı vardı (R9 odak kilidi): kuyruk `.agents/user-profile.md` → Bekleyen Kuyruk bölümünde serbest metindi, komutu yoktu, `open` göstermiyordu (PowerShell `sync-context` gösteriyordu, Node'a taşınırken düştü), sıranın ne zaman yeniden düzenleneceği tanımlı değildi. İkincisi: MCP ya da kitin kendi komutu varken ajan eline ne geçerse (ps1, py, js) onunla betik yazıyor, aynı ihtiyaç için her seferinde yeni betik üretiyor. Kitte bunu önleyen kural, araç kaydı ya da tarama yoktu; `skill-uretici` yalnız prosedürleri kapsıyordu.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
İş sırası: `.agents/queue.md` proje malı, git'te duran, insanın okuyup düzenleyebildiği dosyadır; bölümleri Aktif (en fazla bir iş), Sırada (P0 > P1 > P2, aynı öncelikte eklenme sırası), Değerlendirilecek (arada söylenen, önemi belirsiz), Bitti (son 20). Komut `kit.mjs queue` (`add --p --later`, `start [--force]`, `done`, `prio`, `move`, `drop`, `import`); `start` aktif iş varken reddeder, `--force` yalnız kullanıcı "elindekini durdur" dediğinde ve yarım işi sıranın başına döndürür. `done` sıradakini otomatik başlatmaz: ajan önce sırayı mevcut duruma göre yeniden düzenler. `open` raporu `İş sırası:` satırını verir. Kural R9 (kit, full şablon) ve lite yönetilen blok bu komutu anar; ayrıntı yeni `odak-sira` skill'inde; `session-openup`, `checkpoint-commit`, `session-close`, `kit-akis` ve `orchestration.md` §2.8 bağlanır.

Araç disiplini: betik yazmadan önce sıra oturumdaki MCP aracı → kit komutu → projenin kayıtlı aracı → stack'in kendi aracı → yeni araç (Node, ADR 0015). Projenin araçları `.agents/toolbox.json` kaydında ve `tools/<ad>.mjs` dosyalarındadır (proje malı). Komut `kit.mjs toolbox` (`list` sırayı ve kayıtlı araçları gösterir; `new` Node iskeleti yazıp kaydeder; `add` var olan betiği kaydeder; `run` argümanları olduğu gibi geçirir; `scan` kayıtsız, aynı adla iki dilde ve karışık dilli betikleri bulur, kilitteki kit dosyalarını ve Node'a devreden ince sarmalayıcıları saymaz; 0 temiz, 2 bulgu). Kural R10 (kit, full şablon) ve lite blok; ayrıntı yeni `arac-disiplini` skill'inde; `session-close` kapanışta `toolbox scan` ister; `skill-uretici` betiği skill değil araç olarak yönlendirir.

İki skill ve iki modül lite yüküne girer. `0.39.0` göçü eski Bekleyen Kuyruk satırlarını `.agents/queue.md`'ye kayıpsız taşır ve bölümü işaret satırına çevirir, şablondan değişmemiş "daldan dala" satırını yeniler, lite `audit.rules` R33 satırına iki yeni çalışma yolunu ekler. `payload.local` bu iki dosyayı kitten full projeye kopyalanmaz sayar.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- Kuyruğu `user-profile.md` içinde bırakmak: dosya kullanıcının tarzı için; serbest metni komutla güvenle düzenlemek zor, profilin bölümleri karışır.
- Sırayı `CONTEXT.md` → Sıradaki adım ile birleştirmek: o alan aktif işin içindeki tek adımdır, iş listesi değil; ikisi farklı hızda değişir.
- JSON sıra dosyası: komut için kolay, ama kullanıcı ve ajan elle okuyup düzenleyemez; markdown satır biçimi ikisine de yeter.
- Tekrarı otomatik bulmak (betik gövdelerini karşılaştırmak): yanlış pozitif çok; ad ve dil üzerinden tarama ile kapanışta ajanın gözden geçirmesi yeterli.
- Araç kaydını `scripts/` altında tutmak: full projede `scripts/` kitin kendi klasörü; `tools/` proje malı ve R33 zaten tanıyor.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Eski projeler `upgrade` ile iki skill'i, modülleri ve göçü alır; kuyruktaki işler kaybolmaz.
- `open` her açılışta sırayı gösterdiği için araya giren istek sohbette kaybolmaz; oturum değişse de aktif iş ve sıra dosyadadır.
- `toolbox scan` karışık dil bulgusu eski projelerde ilk başta görünür; eski betikler dokunulduğunda taşınır, kit onları silmez.
- Sıra ve araç kaydı projenindir; kit yükseltmesi bunlara dokunmaz.
<!-- @end -->
