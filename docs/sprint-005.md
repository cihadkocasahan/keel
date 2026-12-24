<!-- template: sprint | schema: sprint | üretim: scripts/keel.mjs new-template -->
# Sprint — SPR-005 · Kayıtsız iş, kapalı talimata bağlanan commit ve onaysız sürüm kapıda durur; açılış yayımlanmamış işi gösterir.

- **Sprint numarası (ör. S1):** SPR-005
- **Sprint hedefi (tek cümle, ölçülebilir):** Kayıtsız iş, kapalı talimata bağlanan commit ve onaysız sürüm kapıda durur; açılış yayımlanmamış işi gösterir.
- **Tarih:** 2026-12-23
- **Sorumlu:** ajan (Claude Code) + kullanıcı onayı

## 1. Kapsam
<!-- @id:SCOPE @required:true -->
- Q-018/1 (S): iş birimi kapısı; feat, fix, refactor ve perf commit'i sıradaki bir Q kaydına ya da açık sprint'e bağlanır, `Work:` satırı yazılır
- Q-018/2 (S): kapalı ya da defterde olmayan talimata bağlanan commit durur; `talimat ac` ile yeniden açma
- Q-018/3 (M): sürüm kuralı ve `keel.mjs surum`; sprint kapanışında kullanıcı onayı, numara ve şart kapısı; açılışta yayımlanmamış iş sayısı
<!-- @end -->

## 2. Kapasite ve bütçe
<!-- @id:CAPACITY @required:true -->
3 alt dilim (S, S, M); 1 dal (develop); üçü de sdlc, checkpoint ve adim modüllerine dokunduğu için seri
<!-- @end -->

## 3. Kapılar
<!-- @id:GATES @required:true -->
- `node --test tests/is-birimi.test.mjs tests/surum.test.mjs tests/sprint.test.mjs tests/sdlc.test.mjs tests/adim.test.mjs` → yeşil
- `node scripts/keel.mjs doc-check --strict` → TAMAM
- `node scripts/keel.mjs alignment-test` → HİZALAMA: TAMAM
- Tüm testler parçalı ve paralel koşulur; sonuç talimat kaydına yazılır
<!-- @end -->

## 4. Demo
<!-- @id:DEMO @required:true -->
`node scripts/keel.mjs surum` → son etiket, yayımlanmamış özellik ve düzeltme sayısı, önerilen numara ve eksik şartlar
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
- Var olan projelerde geçmiş commit'ler iş birimi taşımaz → geçmiş denetimi göçün yazdığı andan başlar.
- Aynı commit'te kapanan kayıt yanlışlıkla durabilir → kayıt son commit'teki hâliyle karşılaştırılır, testle sınanır.
- Geri alma: kapılar `sdlc.enforce` arkasındadır; kural tek modüldedir.
<!-- @end -->

## 6. Bağlar
<!-- @id:REFS @required:false -->
- Q-018, ADR-0041, ADR-0037, ADR-0017
<!-- @end -->
