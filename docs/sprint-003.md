<!-- template: sprint | schema: sprint | üretim: scripts/keel.mjs new-template -->
# Sprint — SPR-003 · Kurulumdan ve yükseltmeden sonra eksik skill, ekip ve subagent'lar gerekçeli olarak sıraya girer; üretilenler kayıtlıdır ve sonraki oturumlarca kullanılır.

- **Sprint numarası (ör. S1):** SPR-003
- **Sprint hedefi (tek cümle, ölçülebilir):** Kurulumdan ve yükseltmeden sonra eksik skill, ekip ve subagent'lar gerekçeli olarak sıraya girer; üretilenler kayıtlıdır ve sonraki oturumlarca kullanılır.
- **Tarih:** 2026-12-17
- **Sorumlu:** ajan (Claude Code) + kullanıcı onayı

## 1. Kapsam
<!-- @id:SCOPE @required:true -->
- Q-011/1 (M): keşif — kilit sürümü değişince ya da ilk oturumda `open` repoyu tarar (stack, modüller, `session-retro`, mod kararı), eksikleri `kaynak: keşif` ile iş sırasına koyar; `open` "Ekip: yok" yerine adım önerir
- Q-011/2 (M): `keel.mjs agent new` — adaptöre göre runtime subagent tanımı (Claude Code `.claude/agents/<ad>.md`, diğerleri adaptör tablosu)
- Q-011/3 (S): .agents/capabilities.json (yeni dosya) kaydı (ne, ne için, kanıt, ne zaman, son kullanım); `skill-uretici`, `new-team`, `agent new` kayda yazar; `upgrade` sonrası yeniden değerlendirir
<!-- @end -->

## 2. Kapasite ve bütçe
<!-- @id:CAPACITY @required:true -->
3 alt dilim (M, M, S); 1 dal; alt ajan: 3/1 ve 3/2 bağımsız dosyalar → paralel, 3/3 ikisine bağlı → seri
<!-- @end -->

## 3. Kapılar
<!-- @id:GATES @required:true -->
- `node --test "tests/*.test.mjs"` → yeşil (bilinen self-upgrade:65 dışında)
- `node scripts/keel.mjs verify --strict` → 0 FAIL, 0 WARN
- `node scripts/keel.mjs alignment-test` → HİZALAMA: TAMAM
- `node scripts/keel.mjs upgrade <geçici Rust lite proje>` → 0 manual, sonra `open` keşif önerisi verir
<!-- @end -->

## 4. Demo
<!-- @id:DEMO @required:true -->
Yeni Rust lite proje: `node .agents/bin/keel.mjs open` → "Keşif: 2 öneri sıraya girdi (rust-backend ekibi, test-runner subagent)"; `node .agents/bin/keel.mjs agent new test-runner` → `.claude/agents/test-runner.md` ve `capabilities.json` kaydı.
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
- Keşif gürültü üretebilir (gereksiz öneri) → öneriler `?` önceliğiyle Değerlendirilecek'e girer, kullanıcı önceliklendirir.
- Runtime subagent biçimleri araçtan araca değişir → adaptör tablosunda olmayan runtime için "desteklenmiyor" yazılır, uydurulmaz.
<!-- @end -->

## 6. Bağlar
<!-- @id:REFS @required:false -->
- Q-011, ADR-0033, SPR-002
<!-- @end -->
