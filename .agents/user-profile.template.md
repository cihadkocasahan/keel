# Kullanıcı Profili, Tarz ve Aktif İsterler

> Bu dosya proje-özeldir (`sync-kit` tarafından ezilmez).
> Ajanlar oturum açılışında (`node scripts/kit.mjs context open`) bunu okur; yeni bir tercih, kırmızı çizgi veya öncelik söylendiğinde buraya ekler.

## 1. Tarz ve İletişim Tercihleri
- **Dil ve ton:** Türkçe, kısa ve doğrudan; gereksiz açıklama, tekrar veya context şişirme yok.
- **Kesintisiz çalışma:** "Devam edeyim mi / onaylıyor musun?" diye duraklama; teknik adımları uçtan uca bitir, doğrula ve yalnız sonucu kısa raporla. Yalnız geri alınamaz yıkıcı işlem veya kapsam değişikliğinde sor.

## 2. Kırmızı Çizgiler (Unutma)
- Ajan inisiyatifine bırakınca atlanan adımları (ekip, test, oturum kilidi, handoff) script/şablonla otomatikleştir.
- Mevcut kodu veya kullanıcı verisini ezmeden, kayıpsız ilerle.
- Daldan dala atlama yok: farklı konuda yeni istek gelirse elindeki işi bitirmeden geçme; `Bekleyen Kuyruk` altına öncelik sırasıyla not et, elindekini bitirip sonra geç.

## 3. Aktif İsterler ve Öncelikler
- **[P0]** `(aktif birincil ister veya hedef)`
- **[P1]** `(ikincil isterler — sohbet bölünse de atlanmaz)`

## 4. Bekleyen Kuyruk (Sıraya Alınanlar)
- **[KUYRUK]** `(aktif iş bitince sıraya alınacak yeni istekler — P0/P1/P2 sırasıyla)`
