<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0041 — İş birimi ve sürüm kapıları: kayıtsız iş ve onaysız sürüm geçmez

- **Tarih:** 2026-12-23
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
0.48.0–0.48.3 işi Keel'in kendi planlama yapısının dışında yapıldı: iş sırasına ya da sprint'e girmedi, son iki düzeltme çoktan "bitti" yazılmış bir talimata bağlandı, sonradan gelen ayrı istekler aynı kayda eklendi ve sürüm numarası yazılı bir kural olmadan seçildi. Kural metinde vardı (R9, `odak-sira`) ama `adim list` bunu yalnız uyarı sayıyordu; commit-msg talimatın yalnız biçimine bakıyordu. `sprint close` de seçim ve onay denetimini çağırmıyordu.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Yeni kayıt düzeni kurulmaz; var olan iş sırası, sprint, talimat ve karar kayıtları birbirine kapıyla bağlanır. Kapılar `sdlc.enforce: true` iken çalışır.

- **İş birimi:** feat, fix, refactor ve perf commit'i `Work: Q-NNN` ya da `Work: SPR-NNN` taşır. checkpoint aktif işi ve açık sprint'i kendiliğinden yazar; başka kayıt `--work` ile verilir. Kayıt var ve kapanmamış olmalıdır. Küçük iş sprint istemez, sıradaki bir Q yeter; gerçekten küçükse `--trivial "<neden>"` geçer ve gerekçe commit'te kalır. Belge ve bakım commit'i yalnız talimat ister.
- **Talimat:** commit kapalı ya da defterde olmayan talimata bağlanamaz. Kaydı kapatan commit geçer: ölçüt, kaydın son commit'te de kapalı olmasıdır. Yeniden açma `talimat ac <T-…> --note`; ayrı istek yeni kayıttır.
- **Sürüm numarası:** yalnız düzeltme yama, özellik ara, kullanımı bozan değişiklik 0.x'te ara, 1.0 sonrasında ana numarayı artırır. Yalnız belge, not, test ya da oturum kaydı sürüm çıkarmaz.
- **Sürüm kararı:** ajan `kit.mjs surum` ile hazırlar ve önerir, kullanıcı onaylar; bozan değişiklikte karar her zaman kullanıcınındır. Onay var olan karar günlüğündedir: `karar add --class kullanici --kapsam surum/vX.Y.Z --approved-by <ad>`.
- **Sürüm şartları:** `sprint close` onay, doğru numara, dolu CHANGELOG, yeşil test kanıtı, `adim check` ve `--kanit "<CI koşusu; yükseltme denemesi>"` olmadan birleştirip etiketlemez. `--no-release` ile kapanış sürüm istemez.
- **Görünürlük:** açılış raporu son etiketten beri sürüm dalına gitmemiş özellik ve düzeltme sayısını ve önerilen numarayı gösterir. Elle atılmış onaysız sürüm etiketi kapanışta yakalanır.

Geçmiş denetimi `sdlc.isBirimi` anından başlar; 0.49.0 göçü bu anı yazar, eski commit'ler için geriye dönük kayıt istenmez.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **Her işe sprint zorunluluğu:** tek satırlık düzeltmeye plan dosyası açtırır, kuralın atlanmasını özendirir.
- **Yeni bir iş kaydı dosyası:** iş sırası ve sprint zaten var; ikinci kayıt ikisini de bayatlatır.
- **Sürümün ajan tarafından kendiliğinden çıkarılması:** etiket ve yayım geri alması zor, dışarıya görünen işlemdir.
- **Onay için yeni komut:** karar günlüğü kullanıcı onayını ve geri almayı zaten taşıyor.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Olumlu: iş, istek ve sürüm birbirine geri izlenir; yayımlanmamış iş her açılışta görünür.
- Olumsuz: iş kodu yazmadan önce sıraya kayıt gerekir; `sprint close` artık sürüm için ek onay ve kanıt ister.
- Sınır: kod, onayı kullanıcının gerçekten verdiğini, ayrı isteğin yeni kayıt gerektirdiğini, commit türünün doğru seçildiğini, CI ve yükseltme beyanının doğruluğunu ölçemez. `--trivial` kötüye kullanılabilir ama iz bırakır. Elle `git tag` atılırken durdurulmaz, onaysızsa kapanışta yakalanır; elle `git merge` hiçbir yerde durdurulmaz, yalnız etiketsiz iş olarak açılışta görünür. Aynı depoda birden çok proje varsa etiketler ortaktır: alt klasördeki projede etiket denetimi yapılmaz, numara önerisi kardeş projenin etiketine bakabilir.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
- Q-018, SPR-005, ADR-0017, ADR-0023, ADR-0037
<!-- @end -->
