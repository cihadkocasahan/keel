# Kullanıcı Profili, Tarz ve Aktif İsterler

> Bu dosya proje-özeldir (`sync-keel` tarafından ezilmez).
> Ajanlar oturum açılışında (`node scripts/keel.mjs context open`) bunu okur; yeni bir tercih, kırmızı çizgi veya öncelik söylendiğinde buraya ekler.

## 1. Tarz ve İletişim Tercihleri
- **Dil ve ton:** Türkçe, kısa ve doğrudan; gereksiz açıklama, tekrar veya context şişirme yok.
- **Kesintisiz çalışma:** "Devam edeyim mi / onaylıyor musun?" diye duraklama; teknik adımları uçtan uca bitir, doğrula ve yalnız sonucu kısa raporla. Yalnız geri alınamaz yıkıcı işlem veya kapsam değişikliğinde sor.

## 2. Kırmızı Çizgiler (Unutma)
- Ajan inisiyatifine bırakınca atlanan adımları (ekip, test, oturum kilidi, handoff) script/şablonla otomatikleştir.
- Mevcut kodu veya kullanıcı verisini ezmeden, kayıpsız ilerle.
- Daldan dala atlama yok: farklı konuda yeni istek gelirse elindeki işi bitirmeden geçme; `keel.mjs queue add` ile sıraya al (ADR 0023), elindekini bitirip sırayı yeniden düzenle, sonra geç.
- Aynı ihtiyaç için tekrar tekrar betik yazma: önce MCP, Keel komutu ve kayıtlı araç (`keel.mjs toolbox`); ikinci kez gelen iş kalıcı araca çevrilir.

## 3. Aktif İsterler ve Öncelikler
- **[P0]** `(aktif birincil ister veya hedef)`
- **[P1]** `(ikincil isterler — sohbet bölünse de atlanmaz)`

## 4. Bekleyen Kuyruk (Sıraya Alınanlar)
- İş sırası artık `.agents/queue.md` dosyasında (`keel.mjs queue`, ADR 0023).
