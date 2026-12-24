<!-- template: sprint | schema: sprint | üretim: scripts/keel.mjs new-template -->
# Sprint — SPR-004 · Eşzamanlı iki oturum birbirine kayıtlı mesaj ve soru gönderebilir; çevrimdışı oturum mesajı sonra okur.

- **Sprint numarası (ör. S1):** SPR-004
- **Sprint hedefi (tek cümle, ölçülebilir):** Eşzamanlı iki oturum birbirine kayıtlı mesaj ve soru gönderebilir; çevrimdışı oturum mesajı sonra okur.
- **Tarih:** 2026-12-17
- **Sorumlu:** ajan (Claude Code) + kullanıcı onayı

## 1. Kapsam
<!-- @id:SCOPE @required:true -->
- Q-009/1 (S): araştırma raporu `research/2026-12-17-oturumlar-arasi-haberlesme.md` ve ADR 0033'e seçim eki
- Q-009/2 (M): seçilen yöntemin en küçük dilimi (aday: oturum başına posta kutusu + `session send/inbox/ask`; `heartbeat` ve `checkpoint` gelen kutusunu gösterir)
- Q-009/3 (S): Keel'in MCP sunucusuna mesaj araçları (araştırma uygun bulursa)
<!-- @end -->

## 2. Kapasite ve bütçe
<!-- @id:CAPACITY @required:true -->
3 alt dilim (S, M, S); 1 dal; alt ajan: 4/1 araştırma alt ajanda (başladı), 4/2 ve 4/3 seri
<!-- @end -->

## 3. Kapılar
<!-- @id:GATES @required:true -->
- `node --test "tests/*.test.mjs"` → yeşil (bilinen self-upgrade:65 dışında)
- `node scripts/keel.mjs verify --strict` → 0 FAIL, 0 WARN
- `node tests/mcp-smoke.mjs` → yeşil
- `node scripts/keel.mjs alignment-test` → HİZALAMA: TAMAM
<!-- @end -->

## 4. Demo
<!-- @id:DEMO @required:true -->
İki oturum: A `node scripts/keel.mjs session ask --to <B> "commit atıyorum, seninkileri de atayım mı?"`; B'nin bir sonraki `heartbeat`'i soruyu gösterir, `session reply` ile cevaplar; A `session inbox` → cevap.
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
- Protokol seçimi yanlış çıkabilir → ilk dilim dosya tabanlı ve protokolden bağımsız; protokol köprüsü sonra eklenir.
- Mesaj içeriği talimat sayılmamalı (prompt injection) → gelen mesaj veri olarak gösterilir, kullanıcı onayı gerektiren işi tetiklemez (ADR 0033 onay sınıfları).
<!-- @end -->

## 6. Bağlar
<!-- @id:REFS @required:false -->
- Q-009, ADR-0033, SPR-001
<!-- @end -->
