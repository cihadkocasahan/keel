<!-- template: sprint | schema: sprint | üretim: scripts/keel.mjs new-template -->
# Sprint — SPR-001 · Her commit hangi oturumun ve işin olduğunu taşır; yarım kalan ve sahipsiz iş `open` açılışında görünür ve karar ister.

- **Sprint numarası (ör. S1):** SPR-001
- **Sprint hedefi (tek cümle, ölçülebilir):** Her commit hangi oturumun ve işin olduğunu taşır; yarım kalan ve sahipsiz iş `open` açılışında görünür ve karar ister.
- **Tarih:** 2026-12-17
- **Sorumlu:** ajan (Claude Code) + kullanıcı onayı

## 1. Kapsam
<!-- @id:SCOPE @required:true -->
- Q-007/1 (S): `checkpoint` trailer'ları `Session:` (yoksa `none`), `Agent:`, `Work: Q-NNN`; `session start/end/merge` dal ve birleştirme commit'ini oturum kaydına yazar
- Q-007/2 (M): `open` bayat oturumu gösterir (kapsam, son sinyal, oturuma bağlı commit'ler, kapsamdaki commit'lenmemiş değişiklik, worktree) ve sürdür / devral / kapat komutlarını önerir; `session resume`
- Q-007/3 (S): `open` sahipsiz değişikliği (hiçbir oturum kapsamında olmayan commit'lenmemiş dosya) gösterir; `session show` oturum kimliğini de bulur
<!-- @end -->

## 2. Kapasite ve bütçe
<!-- @id:CAPACITY @required:true -->
3 alt dilim (S, M, S); 1 dal (develop); alt ajan: 1/1 ve 1/3 aynı dosyalara (checkpoint, session) dokunduğu için seri, 1/2 testleri paralel yazılabilir
<!-- @end -->

## 3. Kapılar
<!-- @id:GATES @required:true -->
- `node --test "tests/*.test.mjs"` → yeni testler yeşil (bilinen self-upgrade:65 dışında)
- `node scripts/keel.mjs verify --strict` → 0 FAIL, 0 WARN
- `node scripts/keel.mjs alignment-test` → HİZALAMA: TAMAM
- `node scripts/keel.mjs upgrade <geçici lite proje> --dry-run` → 0 manual
<!-- @end -->

## 4. Demo
<!-- @id:DEMO @required:true -->
Geçici projede bir oturum açılır, commit atılır, oturum kapatılmadan bırakılır: `git log -1 --format=%B` → `Session: <kimlik>` ve `Work: Q-NNN` satırları; `node .agents/bin/keel.mjs open --stale-hours 0` → "Yarım kalan oturum" satırı, commit'i ve sürdür/devral/kapat komutları.
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
- Trailer'ları ayrıştıran başka araçlar (CHANGELOG, talimat check) bozulabilir → testlerle sınanır.
- Bayat eşiği yanlış alarm üretebilir → eşik ayarlanabilir (`--stale-hours`), varsayılan 4 saat korunur.
- Geri alma: trailer'lar yalnız eklemedir; `open` satırı tek fonksiyondadır, geri alınabilir.
<!-- @end -->

## 6. Bağlar
<!-- @id:REFS @required:false -->
- Q-007, ADR-0033, ADR-0025
<!-- @end -->
