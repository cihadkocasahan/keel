<!-- template: sprint | schema: sprint | üretim: scripts/keel.mjs new-template -->
# Sprint — SPR-013 · v0.55.0 sürüm sprint'i: İngilizce dosya/test/veri yolu geçişi (R4), migrations/0.55.0.mjs, yükseltme arşivi budaması ve ortam-kurulum/sistem-analiz güncellemeleri etiketlenir.

- **Sprint numarası (ör. S1):** SPR-013
- **Sprint hedefi (tek cümle, ölçülebilir):** `[0.55.0]` değişiklikleri bağımsız inceleme, Linux Docker koşusu ve pilot full proje yükseltme doğrulamasıyla `v0.55.0` olarak `master`'a tag'lenir; kapılar yeşil.
- **Tarih:** 2026-12-26
- **Sorumlu:** ajan (Antigravity) + kullanıcı

## 1. Kapsam
<!-- @id:SCOPE @required:true -->
- T-20261226-03..05 / Q-071..Q-073: `ortam-kurulum` base pack'e eklendi, `env.py` → `env.mjs` (Node stdlib), CLI adları İngilizce, `analiz.mjs` → `analyze.mjs`, skill şablonuna opsiyonel §9 Platform & uzak makine
- T-20261226-06 / Q-074: `scripts/lib/` (20 modül), `tests/` (24 dosya, `yalit.mjs` → `isolate.mjs`), veri yolları (`instructions.md`, `lessons.md`, `archive/`, `ecosystem.json`, `skill-triggers.json`, `docs/chats/`, `.agentwork/chats/`) İngilizceye taşındı; `migrations/0.55.0.mjs` + R4 talimatları eklendi
- T-20261226-07 / Q-075: `upgrade.mjs` el değmemiş `retire` dosyalarını arşivlemeden siler (`[kaldır]`), `.agentwork/archive/` son 3 yükseltme arşiviyle otomatik budanır (`pruneUpgradeArchives`)
<!-- @end -->

## 2. Kapasite ve bütçe
<!-- @id:CAPACITY @required:true -->
Kod ve test işleri tamamlandı; bu sprint sürüm kapılarını, bağımsız incelemeyi, Linux testini ve gerçek proje yükseltme doğrulamasını kapatır.
<!-- @end -->

## 3. Kapılar
<!-- @id:GATES @required:true -->
- `node scripts/keel.mjs verify --strict` → 0 FAIL, 0 WARN
- `node scripts/keel.mjs alignment-test` → HİZALAMA: TAMAM
- `node scripts/keel.mjs linux -- node --test --import ./tests/isolate.mjs tests/migration-055.test.mjs tests/upgrade.test.mjs tests/topology.test.mjs tests/secrets.test.mjs` → 32/32 PASS (YEŞİL)
- Bağımsız inceleme (ayrı subagent): PASS WITH NOTES (0 engelleyici bulgu)
- Gerçek proje yükseltme denemesi: pilot full proje (`0.53.0 → 0.55.0`, `migrations/0.55.0.mjs` dahil)
- Sürüm şartları (ADR 0041): kullanıcı onayı K-017/K-018, kanıt, numara, inceleme
<!-- @end -->

## 4. Demo
<!-- @id:DEMO @required:true -->
`git tag v0.55.0` master'da; `CHANGELOG.md` `[0.55.0]` bölümü dolu; pilot full proje `0.55.0`'a temiz yükseltildi.
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
- `migrations/0.55.0.mjs` mevcut projelerin Türkçe veri dosyalarını İngilizceye taşır: hedef zaten varsa ezmez (idempotent), `tests/migration-055.test.mjs` ile doğrulandı.
- Hook'lar eski `lib/adim.mjs` ve yeni `lib/step.mjs` ikisini de tanır; eski Keel kopyaları kırılmaz.
- Geri alma: tag silinip `master` eski haline döner; `develop` etkilenmez.
<!-- @end -->
