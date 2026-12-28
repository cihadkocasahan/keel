<!-- template: sprint | schema: sprint | üretim: scripts/keel.mjs new-template -->
# Sprint — SPR-021 · v0.61.0 ara sürüm: Agent Plugins 1.1.0 uyumluluğu + kalıcı denetim, secrets taramasının iç içe projelere genişlemesi, CLI karşılama logosu ve biriken test/ledger borçlarının kapanışı.

- **Sprint numarası (ör. S1):** SPR-021
- **Sprint hedefi (tek cümle, ölçülebilir):** v0.61.0 ara sürüm: Agent Plugins 1.1.0 uyumluluğu + kalıcı denetim, secrets taramasının iç içe projelere genişlemesi, CLI karşılama logosu ve biriken test/ledger borçlarının kapanışı.
- **Tarih:** 2026-12-29
- **Sorumlu:** ajan (Devin) + kullanıcı

## 1. Kapsam
<!-- @id:SCOPE @required:true -->
- feat(verify): plugin.json/mcp.json $schema → agent-plugins.org 1.1.0; plugin-spec handler (R39) kapalı alan kümeleri, name kısıtları, $schema sürüm eşleşmesi, MCP/hook şekilleri ve PLUGIN_* env korumasını doğrular; bilinmeyen sürüm WARN (225c9b5)
- fix(secrets): privateNames() proje olmayan kapsayıcıların bir seviye altındaki projeleri de toplar; node_modules/nokta klasörleri atlanır (c10ff36)
- feat(cli): argümansız keel/help çıktısında figlet banner KEEL wordmark (8145267, f7db0e3, 38fdc15, 7585267)
- test: izole oturum INDEX.md atlama + merge sonrası tazeleme senaryosu (7e0ce7f); privateNames kapsayıcı testi
- docs/chore: T-15 özel-ad sızıntısı onarımı (76e84ac), SKILL.md frontmatter taraması (64b6ce4, 5f2568d), ledger kapanışları
- merge: develop→master yeşil CI sonrası (e4da190, koşu 52392944238)
<!-- @end -->

## 2. Kapasite ve bütçe
<!-- @id:CAPACITY @required:true -->
1 orta özellik (plugin-spec) + 1 küçük fix + kozmetik + 2 test + ledger; tamamı develop'da birleşik
<!-- @end -->

## 3. Kapılar
<!-- @id:GATES @required:true -->
- `node scripts/keel.mjs verify --strict` → 0 FAIL, 0 WARN
- `node scripts/keel.mjs doc-check` → TAMAM
- `node scripts/keel.mjs step secrets` → TEMİZ
- Tam test süiti (`step run -- npm.cmd test`) → PASS
- Sürüm şartları (ADR 0041): kullanıcı onayı, kanıt, numara, yüksek riskli dosyada ikinci-göz incelemesi
<!-- @end -->

## 4. Demo
<!-- @id:DEMO @required:true -->
`git tag v0.61.0` master'da; `keel` argümansız çalışınca KEEL logosu; `verify --strict` plugin-spec kuralını koşar; `step secrets` iç içe proje adlarını da yakalar; `npm run release:local` ile global `keel` 0.61.0 olur.
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
- secrets.mjs commit kapısı dosyası: kapsayıcı taraması ek readdir/existsSync maliyeti getirir (~0.5 sn/commit, kabul edilebilir); yanlış pozitif riski düşük (yalnız agent.config.json/.git'li klasörler ad olur). Geri alma: `v0.61.0` etiketi silinir, `master` önceki merge öncesine alınır.
- plugin-spec handler verify.mjs'e eklendi: plugin.json olmayan projelerde sessiz; spec bump'ında WARN ile yakalanır.
<!-- @end -->

## 6. Bağlar
<!-- @id:REFS @required:false -->
ADR-0025, ADR-0041, Q-104, T-20261228-15, T-20261228-16
<!-- @end -->
