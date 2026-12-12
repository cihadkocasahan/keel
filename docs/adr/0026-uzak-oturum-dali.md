<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0026 — Ayrı klonlar için uzak dal ve uzak oturum kaydı

- **Tarih:** 2026-12-12
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
ADR 0025 paralel oturumları aynı klonda ayrı worktree ve kısa ömürlü dalla ayırdı; kayıt ve kilit ana çalışma ağacındaki `.agents/sessions.json` dosyasındaydı. Ayrı klonlarda çalışan oturumlar (her biri kendi kabında çalışan bulut ajanları) bu kaydı göremiyordu: aynı dosya kapsamını iki klon aynı anda alabiliyor, birinin dalı ötekine ancak elle push ve fetch ile ulaşıyordu. Kit projelerde hiç push yapmıyordu. Kullanıcı, ayrı klonların birbirini görmesini ve oturum dallarının uzak depo üzerinden paylaşılıp birleşmesini istedi.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Proje bazında açılıp kapanan bir uzak dal modu eklenir: `session remote on [--remote origin]` künyeye (`agent.config.json` → `sessionRemote`) uzak adı yazar, `off` siler, `status` gösterir; künye commit edilince tüm klonlar aynı modda çalışır. Oturum kaydı uzakta dal olmayan tek bir başvuruda, `refs/kit/sessions`, `sessions.json` taşıyan bir commit zinciri olarak tutulur. Her yazım eski uca bağlı yeni bir commit olarak düz (fast-forward) push edilir; sunucu push'ı yalnız eski uç hâlâ aynıysa kabul eder. Reddedilirse kayıt yeniden okunur ve değişiklik güncel kayıt üzerinde tekrarlanır (karşılaştır-değiştir). Böylece ayrı kilit dosyası ya da kilit sunucusu gerekmez ve force-push hiç kullanılmaz. Yerel `.agents/sessions.json` uzaktaki kaydın kopyasıdır. Çalışma ağacı yolu klona özeldir ve uzağa yazılmaz; her kayıt yalnız rastgele bir klon kimliği (`kit.cloneId`, yerel git ayarı) taşır. Uzak modda her oturum izole açılır; dal, iş dalının yerel ya da uzaktaki en güncel hâlinden açılır. `checkpoint` commit'ten sonra oturum dalını uzağa gönderir. `session end --merge` dalı teslim eder: iş dalının güncelini alır, kapıları koşar, dalı push eder, kaydı "teslim edildi" yapar ve bu klondaki ağacı kaldırır. `session merge --id <kimlik> | --all`, iş dalının bulunduğu klonda dalı getirir ve ADR 0025'teki birleştirmeyi (kapılar, `--no-ff`, INDEX, temizlik) yapar, kaydı kapatır, uzaktaki oturum dalını siler. Devir klon değiştirebilir: `--from-handoff` dalı uzaktan getirip aynı dalda sürer. Kit uzakta yalnız iki şeye push eder: kayıt başvurusu ve oturumun kendi `feature/...` dalı. İş dalına ve master'a push etmez, birleşmiş iş dalını göndermek kullanıcının adımıdır. Başka klonların oturumları bu klonda `sprint close` ve `align --normalize-branches` komutlarını durdurmaz.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
1) Kaydı iş dalında bir dosya olarak tutmak: her kayıt değişikliği iş dalına commit ve push demekti; kit iş dalına push etmemeli. 2) Ayrı bir `kit/sessions` dalı: dal listesinde görünür, dal koruması ve dal stratejisi kurallarıyla karışırdı; `refs/kit/` altındaki başvuru dal değildir ve aynı karşılaştır-değiştir güvencesini verir. 3) Oturum başına ayrı başvuru: yazım çakışması olmazdı ama kapsam çakışmasını önlemek için ek bir anlaşma adımı gerekirdi; tek başvuru yerel kaydın anlamını olduğu gibi korur. 4) Teslimde iş dalına doğrudan birleştirip push etmek: bulut klonundaki birleştirme kaybolur ya da kit iş dalına push etmek zorunda kalırdı. 5) Dış kilit servisi: projeye yeni bir bağımlılık ve hesap getirirdi.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
Olumlu: ayrı klonlar aynı kaydı görür, kapsam çakışması klonlar arasında da reddedilir; oturum dalları checkpoint'te uzağa gider, devir klon değiştirebilir; birleştirme tek yerde, iş dalının olduğu klonda ve kullanıcının denetiminde olur. Olumsuz: her kayıt işlemi bir ağ gidiş dönüşüdür, uzağa ulaşılamazsa uzak modda oturum açılamaz (okumada yerel kopyaya düşülür); sunucu `refs/kit/` gibi dal dışı başvuruları reddediyorsa `session remote on` açılmaz; kayıt başvurusu depoyu okuyabilen herkese görünür (özet ve devir metni zaten gizli bilgiden arındırılır). Kayıt geçmişi küçük commit'lerle büyür, kapalı kayıtların son 50'si tutulur. Geri dönüş maliyeti düşük: `session remote off` eski yerel davranıştır, uzaktaki başvuru ve dallar silinmez.
<!-- @end -->
