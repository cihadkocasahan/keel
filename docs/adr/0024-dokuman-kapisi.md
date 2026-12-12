<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0024 — Doküman kapısı, ADR komutu ve eksik proje dokümanları

- **Tarih:** 2026-12-12
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Kitin ürettiği projelerde dokümanları ajan skill'lerle yazıyordu (docs-sync, session-close, proje-tarifi), komutlar ise yalnız bir kısmını denetliyordu. doc-check sapmayı ve kırık yolu yalnız uyarı olarak verdi, hiçbir commit'i durdurmadı; yalnız docs/ üst seviyesine baktı ve kod sayılan yolları src/ ve scripts/ ile sınırladı (Go, Delphi, Python paketleri kod sayılmadı). CHANGELOG'u güncelleyen ya da denetleyen bir şey yoktu, sprint kapanışı sürüm başlığı açmadı. Lite projede checkpoint handoff'un sonraki adımını CONTEXT ile eşitlemedi. ADR numarası ve docs/adr/README.md listesi elle tutuldu. Eski projede eksik proje dokümanını upgrade eklemedi (yalnız init yazıyordu), lite kurulum README.md yazmadı.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Doküman kuralları komutlara bağlanır. checkpoint doküman kapısı koşar: commit'e seçilen dokümanda kırık yol, kod seçilip doküman seçilmemesi ve kod içeren feat/fix commit'inde CHANGELOG.md seçilmemesi commit'i durdurur; gerekçeli istisna `--no-docs "<neden>"`, gerekçe commit gövdesine yazılır. Kapı yalnız seçilen dosyalara bakar, eski ve ilgisiz sorunlar commit'i durdurmaz. doc-check docs/** altını (docs/handoffs/ arşivi hariç) tarar, kodu dil uzantısı ve manifestlerle tanır (test, doküman ve oturum durumu kod değildir), CHANGELOG'da [Unreleased] bölümünü ve ADR listesinin güncelliğini denetler. Yeni `kit.mjs adr next|new|index|list` numarayı verir, şablondan yazar, docs/adr/README.md içindeki işaretli listeyi diskten üretir. `sprint close` [Unreleased] girdilerini sprint etiketiyle adlanan sürüm bölümüne taşır ve kapanış commit'ine koyar. Lite checkpoint CONTEXT'teki Sıradaki adım satırını handoff'a taşır; CONTEXT commit'e seçilince de devir eşitlenir. Proje dokümanları (CONTEXT, CHANGELOG, handoff, ADR listesi, README) tek listede durur: init yoksa yazar, upgrade eski projede eksik olanı başlangıç metniyle ekler; full projede ADR listesi dışındakiler için init --align komutunu gösteren manual satırı yazılır. Lite kurulum README.md yazar; proje-tarifi amacı oraya da işler.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
doc-check'i verify'a kural olarak eklemek: pre-commit her commit'te tüm projeyi tarardı, eski kırık yollar ilgisiz commit'leri durdururdu; seçilen dosyaya bakan checkpoint kapısı seçildi. CHANGELOG satırını checkpoint'in commit mesajından kendiliğinden yazması: İngilizce tek satır özet kullanıcıya dönük sürüm notu değildir, ajanın yazması istendi. ADR listesini INDEX.md'ye bırakmak: INDEX klasörü gösterir, karar başlığı ve durumunu göstermez.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
Kod değiştiren her checkpoint en az bir doküman ya da gerekçe ister; ajan dokümanı aynı adımda yazar, gerekçe geçmişte kalır. Testler ve kitin kendi akışları kod commit'lerinde --no-docs ya da CHANGELOG kullanır. upgrade eski projeye README ve diğer eksik dokümanları bir kez ekler, var olana dokunmaz. Geri dönüş: kapı tek fonksiyondur (docGate), --skip-gates zaten vardır.
<!-- @end -->
