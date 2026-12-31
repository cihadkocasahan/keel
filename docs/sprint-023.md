<!-- template: sprint | schema: sprint | üretim: scripts/keel.mjs new-template -->
# Sprint — SPR-023 · v0.63.0 ara sürüm: session end doğrulama kanıtı kapısı (4 yol), retrospektif+retrofit kapanış kuralı, payload/skill güncellemeleri.

- **Sprint numarası (ör. S1):** SPR-023
- **Sprint hedefi (tek cümle, ölçülebilir):** v0.63.0 ara sürüm: `session end` --verification kanıtı dört kapanış yolunda da zorunlu; retro+retrofit değerlendirmesi lifecycle/orchestration/session-close/DoD'a işlendi; payload rewriteOnly ve manifest bütünlüğü onarıldı.
- **Tarih:** 2026-12-31
- **Sorumlu:** ajan (Devin) + kullanıcı

## 1. Kapsam
<!-- @id:SCOPE @required:true -->
- feat(session): `--verification` kapısı `end`, `end --merge`, uzak `handIn` ve uzak `session merge` (integrate) yollarının dördünde de zorunlu; `--allow-unverified "<neden>"` kaçışı ortak (Q-111, Q-115, T-20261231-03/06)
- docs(workflow): retrospektif+retrofit tek kapanış işi — lifecycle §5 adım 4a, orchestration §9, session-close adım 10 (koşullu zorunlu), AGENTS.md §6 DoD, templates/project-agents.md (T-20261230-05)
- fix(payload): `rewriteOnly` bayat kit shim eşlemesi proje `keel.mjs` yoluna çevrildi; `tests/manifest.test.mjs` payload bütünlük testi (Q-114)
- feat(skills): `arayuz-metni` + `saas-urun-akislari` (saas paketi), `docs/is-akisi-sozlugu.md`, skills/README dış kaynak listesi
- fix(checkpoint): ince projede INDEX.md kapısı `MODULE_NOT_FOUND` düzeltmesi
- chore(context): CONTEXT.md 16 KB sınırı için eski kayıtlar `docs/handoffs/` arşivine taşındı (Q-113)
<!-- @end -->

## 2. Kapasite ve bütçe
<!-- @id:CAPACITY @required:true -->
Kuyruk işleri (Q-111..Q-115) + skill/doküman dilimi; tek dal
<!-- @end -->

## 3. Kapılar
<!-- @id:GATES @required:true -->
- `node scripts/keel.mjs verify --strict` → 0 FAIL, 0 WARN
- `node --test tests/session.test.mjs tests/session-retro.test.mjs` → yeşil
- `node scripts/keel.mjs linux -- "node --test tests/session.test.mjs tests/session-retro.test.mjs"` → YEŞİL
- Sürüm şartları (ADR 0041): kullanıcı onayı kayıtlı (K-054/K-055), kanıt, numara, ekosistem taraması
<!-- @end -->

## 4. Demo
<!-- @id:DEMO @required:true -->
`git tag v0.63.0` master'da; `session end --merge` kanıtsız kapanışı reddeder; `npm run release:local` global keel-kit 0.63.0 olur.
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
- Kapı yalnız `session end`/`session merge` komut yollarını etkiler; `close` zinciri ve hook'lar zaten kanıt üretir, mevcut kayıtlar geriye dönük ceza almaz. `session release` bilinçli muaf (terk oturum temizliği, `released` sayılır). Geri alma: `v0.63.0` etiketi silinir, master önceki merge öncesine alınır.
<!-- @end -->

## 6. Bağlar
<!-- @id:REFS @required:false -->
Q-111, Q-112, Q-113, Q-114, Q-115, T-20261231-03/05/06, T-20261230-02/03/05, ADR-0041
<!-- @end -->
