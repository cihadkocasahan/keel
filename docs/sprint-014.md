<!-- template: sprint | schema: sprint | üretim: scripts/keel.mjs new-template -->
# Sprint — SPR-014 · v0.55.1 yama sürümü: GitHub Actions CI'da yakalanan 4 düzeltme (close.mjs İngilizce yolları, skills.rules, lite payload, boyut sınırları) master'a etiketlenir.

- **Sprint numarası (ör. S1):** SPR-014
- **Sprint hedefi (tek cümle, ölçülebilir):** `ee4f752` CI düzeltmeleri `v0.55.1` yama sürümü olarak `master`'a birleştirilip etiketlenir; tüm kapılar yeşil.
- **Tarih:** 2026-12-26
- **Sorumlu:** ajan (Antigravity) + kullanıcı

## 1. Kapsam
<!-- @id:SCOPE @required:true -->
- `ee4f752`: `close.mjs` İngilizce durum dosyası filtresi (`docs/chats/`, `instructions.md`, `lessons.md`, `archive/`), `.agents/rules/skills.rules` `ortam-kurulum` açıklaması, `payload/payload.json` `is-degerlendirmesi` + `@profile:full`, lite `AGENTS.md` ve `CONTEXT.md` boyut sınırları
<!-- @end -->

## 2. Kapasite ve bütçe
<!-- @id:CAPACITY @required:true -->
Tek yama commit'i (`ee4f752`) + GitHub Actions Run #51998713453 (Windows + Ubuntu 404/404 PASS); yalnız sürüm kapanışı koşulur.
<!-- @end -->

## 3. Kapılar
<!-- @id:GATES @required:true -->
- `node scripts/keel.mjs verify --strict` → 0 FAIL, 0 WARN
- `node scripts/keel.mjs doc-check` → TAMAM
- GitHub Actions Run #51998713453: Ubuntu Linux (1m22s) + Windows (8m4s) 404/404 PASS
- Sürüm şartları (ADR 0041): kullanıcı onayı, kanıt, numara
<!-- @end -->

## 4. Demo
<!-- @id:DEMO @required:true -->
`git tag v0.55.1` `master`'da, `origin` ve `github` üzerinde senkron.
<!-- @end -->

## 5. Risk ve geri alma
<!-- @id:RISKS @required:false -->
- Yalnız yama düzeltmeleri; yeni göç veya kırıcı değişiklik yok. Geri alma: `v0.55.1` etiketi silinir.
<!-- @end -->
