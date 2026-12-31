<!-- template: sprint | schema: sprint | üretim: scripts/keel.mjs new-template -->
# Sprint — SPR-024 · v0.64.0 ara sürüm: bağlı projeler tek komutla yenilenir, kapılar gerçek kullanımda doğru çalışır ve belgeler kodla eşleşir.

- **Sprint numarası (ör. S1):** SPR-024
- **Sprint hedefi (tek cümle, ölçülebilir):** v0.64.0 ara sürüm: bağlı projeler tek komutla yenilenir, kapılar gerçek kullanımda doğru çalışır ve belgeler kodla eşleşir.
- **Tarih:** 2026-12-31
- **Sorumlu:** ajan (claude-code) + kullanıcı

## 1. Kapsam
<!-- @id:SCOPE @required:true -->
- feat(upgrade): `keel upgrade` thin/attached projede ve `--all` ile çalışır; `keel update` eski kalan projeleri söyler; `--fix-links` taşınan `CONTEXT.md` bağlantılarını onarır (Q-118, Q-128)
- fix(cli): tanınmayan seçenek yutulmaz, `<komut> --help` hiçbir şey yazmaz, ajan kullanıcı adına onay yazamaz (Q-124, Q-126, ADR 0055)
- fix(checkpoint, session): CHANGELOG ve INDEX commit'i, kapsam genişletme, dar küçük iş istisnası (Q-121, Q-122, Q-123, ADR 0054)
- fix(hooks): git hook `keel`'i PATH dışındaki kurulum klasörlerinde de arar (Q-129)
- fix(release, linux): dört sürüm dosyası ve INDEX.md sürüm kapısında; Linux koşusu ve push öncesi yerel denetim
- docs: kılavuz, skill ve yardım metni kodla eşitlendi; belge-komut testi (Q-120)
<!-- @end -->

## 2. Kapasite ve bütçe
<!-- @id:CAPACITY @required:true -->
Kuyruk işleri Q-118, Q-120..Q-126, Q-128, Q-129; tek dal
<!-- @end -->

## 3. Kapılar
<!-- @id:GATES @required:true -->
- `node scripts/keel.mjs verify --strict` → 0 FAIL, 0 WARN
- `node scripts/keel.mjs linux -- "node --import ./tests/isolate.mjs --test tests/committer.test.mjs tests/update.test.mjs"` → YEŞİL (tam paket 160f543'te yeşil: 472 geçti, 0 düştü)
- `node scripts/keel.mjs release` → onay, kanıt, numara ve bağımsız inceleme tamam
- `gh run list --branch develop` → success
<!-- @end -->

## 4. Demo
<!-- @id:DEMO @required:true -->
`keel version` 0.64.0 yazar; `keel upgrade --all --dry-run` bağlı projeleri sürümüyle listeler.
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
- Hook ve kapı değişiklikleri bütün bağlı projelere gider; geri alma: önceki etiketi kur (`keel update --tag v0.63.1`), sonra `keel upgrade --all`.
<!-- @end -->

## 6. Bağlar
<!-- @id:REFS @required:false -->
Q-118, Q-120, Q-121, Q-122, Q-123, Q-124, Q-125, Q-126, Q-128, Q-129, ADR 0054, ADR 0055, T-20261231-17
<!-- @end -->
