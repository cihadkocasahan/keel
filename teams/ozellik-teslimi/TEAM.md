---
name: ozellik-teslimi
description: "Bir özelliği fikirden denetlenmiş teslime götürür: spec yazımı, uygulama ve bağımsız kontrol adımlarını sırayla yürütür. Kullanıcı 'şu özelliği baştan sona bitir' dediğinde çağrılır."
version: 0.1.0
updated: 2026-11-15
---

# Özellik Teslimi Ekibi

> Şablon: `templates/team.md` · Üretim: `node scripts/kit.mjs new-team` · Üyeler: `node scripts/kit.mjs new-skill --team <bu-team>`

## 1. Misyon
<!-- @id:MISSION @required:true -->
Tek bir özelliği uçtan uca bitirir: PRD maddesinden uygulanabilir spec'e, spec'ten koda, koddan kanıtlı denetime.
Tek başına skill yerine ekip kullanılır çünkü adımlar birbirine bağımlıdır ve her adımın çıktısı bir sonrakinin girdisidir.
<!-- @end -->

## 2. Ne zaman çağrılır
<!-- @id:WHEN @required:true -->
- Kullanıcı bir özelliği baştan sona bitirmek istediğinde
- İş birden fazla role bölünüyorsa (yaz + uygula + denetle)
- Tek bir skill'in çıktısı diğerinin girdisi oluyorsa
<!-- @end -->

## 3. Üyeler

| Üye | Skill yolu | Çıktısı |
|---|---|---|
<!-- @id:MEMBERS @required:true -->
| spec-yazimi | `members/spec-yazimi/SKILL.md` | `docs/spec.md` — davranış + AC + test planı |
| uygulama-kontrolu | `members/uygulama-kontrolu/SKILL.md` | Bulgu listesi — `[FAIL]`/`[WARN]`/`[OK]`, kanıtlı |
<!-- @end -->

## 4. Devir teslim (handoff)
<!-- @id:HANDOFF @required:true -->
1. **spec-yazimi → uygulama-kontrolu:** `docs/spec.md` (AC listesi dolu, test planı bağlı) devredilir. AC'si olmayan spec devredilmez.
2. **uygulama-kontrolu → kullanıcı:** bulgu listesi + tek cümlelik düzeltme önerileri. Düzeltme yapılmaz, `builder` persona'sına geri döner.
3. Her devirde `docs/handoff.md` → 'Sıradaki komut' güncellenir.
<!-- @end -->

## 5. Kalite kapıları
<!-- @id:GATES @required:true -->
- Kapı 1 (spec): her FR'nin en az bir `AC-NN`'si var → `grep -c 'AC-' docs/spec.md` > 0
- Kapı 2 (kod): `cargo test` → yeşil, her AC'nin testi var
- Kapı 3 (teslim): `node scripts/kit.mjs verify` → 0 FAIL
- Kapı 4 (kayıt): `CHANGELOG.md` → Unreleased güncel
<!-- @end -->

## 6. Eskalasyon
<!-- @id:ESCALATION @required:false -->
- Geri alınamaz işlem (silme, force-push, dış servise yazma)
- Kapsam değişikliği: PRD'de olmayan gereksinim
- Yalnızca kullanıcının bilebileceği bilgi (öncelik, müşteri, bütçe)
<!-- @end -->
