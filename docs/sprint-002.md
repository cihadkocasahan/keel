<!-- template: sprint | schema: sprint | üretim: scripts/keel.mjs new-template -->
# Sprint — SPR-002 · Çalışma modu ve onay gerekip gerekmediği Keel'de kuralla belirlenir; verilen onay kayda girer ve tekrar sorulmaz.

- **Sprint numarası (ör. S1):** SPR-002
- **Sprint hedefi (tek cümle, ölçülebilir):** Çalışma modu ve onay gerekip gerekmediği Keel'de kuralla belirlenir; verilen onay kayda girer ve tekrar sorulmaz.
- **Tarih:** 2026-12-17
- **Sorumlu:** ajan (Claude Code) + kullanıcı onayı

## 1. Kapsam
<!-- @id:SCOPE @required:true -->
- Q-010 (M): talimat planı ve kapsamından mod kararı (2+ bağımsız kapsam → subagent; Review/Release → ekip; kırmızı kapı → döngü); `open` ve talimat kaydına yazılır; adaptörde alt ajan aracı yoksa "alt ajan yok, seri"
- Q-008/1 (M): karar sınıfları (yerel/geri alınabilir → ajan; geri alınamaz, dış yazma, kapsam, kullanıcı bilgisi → kullanıcı) ve `docs/decisions.md` kaydı (`karar: ajan` / `onay: kullanıcı, tarih`) için `keel.mjs karar` komutu
- Q-008/2 (S): kapılar (`checkpoint`, `sprint close`, `session`) kayıtlı onayı tanır; `open` son ajan kararlarını listeler
<!-- @end -->

## 2. Kapasite ve bütçe
<!-- @id:CAPACITY @required:true -->
3 alt dilim (M, M, S); 1 dal; alt ajan: Q-010 ile Q-008/1 farklı dosyalarda (mode/talimat ile karar komutu) → 2 alt ajan paralel, Q-008/2 sonra seri
<!-- @end -->

## 3. Kapılar
<!-- @id:GATES @required:true -->
- `node --test "tests/*.test.mjs"` → yeşil (bilinen self-upgrade:65 dışında)
- `node scripts/keel.mjs verify --strict` → 0 FAIL, 0 WARN
- `node scripts/keel.mjs alignment-test` → HİZALAMA: TAMAM
- `node scripts/keel.mjs open --task "<iki bağımsız modüllü iş>"` → `Mod: subagent` satırı
<!-- @end -->

## 4. Demo
<!-- @id:DEMO @required:true -->
`node scripts/keel.mjs talimat add ... --plan "scripts/a ve docs/b"` sonra `node scripts/keel.mjs open` → `Mod: subagent (2 bağımsız kapsam)`; `node scripts/keel.mjs karar add --class dis-yazma --what push` → kullanıcı onayı ister, `--approved-by kullanıcı` sonrası `checkpoint` aynı kararı sormaz.
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
- Kapsam bağımsızlığı yanlış ölçülebilir (ortak dosya gizli) → kural yalnız öneri verir, ajan gerekçeyle geçersiz kılabilir ve bu da kayda girer.
- Kayıtlı onayın kötüye kullanımı (eski onayın genişletilmesi) → onay kimlikli ve kapsamlıdır, yalnız aynı karar için geçer.
<!-- @end -->

## 6. Bağlar
<!-- @id:REFS @required:false -->
- Q-010, Q-008, ADR-0033, SPR-001
<!-- @end -->
