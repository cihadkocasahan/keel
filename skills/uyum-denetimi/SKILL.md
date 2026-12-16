---
name: uyum-denetimi
description: "Projenin (ya da kitin) kit standartlarına ve tek komut diline uyumunu denetler: talimatlarda kalan .ps1 komutları, eski kit kopyaları, kilit sapması, AGENTS.md skill dizini, bayat INDEX, stack skill'i eksikliği. Dönemsel bakımda, sprint kapanışında, 'standarda uyuyor muyuz' sorusunda kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-12-12
  based_on: kit-akis, ADR 0015, ADR 0019, ADR 0020
---

# Uyum Denetimi — standart ve tek dil

> Orkestratör: `skills/kit-akis/SKILL.md`. Bu skill ölçer ve sınıflar; onarım `upgrade-onarim` ile, kırmızının kök nedeni `audit-triage` ile yapılır.

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Sprint kapanışında ya da dönemsel bakımda
- Kullanıcı "kit standardına / tek dile uyuyor muyuz" diye sorduğunda
- Yeni skill, ekip ya da doküman eklendikten sonra komut biçimini doğrulamak için
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `node scripts/kit.mjs conform` çıktısı (`--json` makine için)
- `node scripts/kit.mjs open` raporundaki `Stack` satırı
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Ölç: `node scripts/kit.mjs conform`. Çıkış 0 uyumlu, 2 bulgu var.
2. Bulguları türüne göre ele al:

| Tür | Anlamı | Ne yapılır |
|---|---|---|
| `ps1` | Ajanın okuduğu metinde PowerShell komutu | `conform --fix` çevirir; kit dosyasıysa yükseltme yeniler |
| `eski-kopya` | Kitin artık taşımadığı eski kopya | `kit-upgrade` (dokunulmamışsa yükseltme siler) |
| `kilit` | Kit dosyası elle değişmiş ya da eksik | Farkı kite taşı, sonra `kit-upgrade` |
| `dizin` | `AGENTS.md` skill dizinini anmıyor | `upgrade-onarim` adım 3 |
| `index` | `INDEX.md` bayat | `conform --fix` |
| `stack` | Algılanan stack için skill yok | `proje-tarifi`, sonra `skill-uretici` |

3. Güvenli onarım için `node scripts/kit.mjs conform --fix`, kalanlar için tablodaki skill.
3a. Projenin kendi betikleri için tek dil ve kayıt: `node scripts/kit.mjs toolbox scan` (kayıtsız, çift dilli, karışık dilli betik; `arac-disiplini`).
4. Yeni yazdığın komut örnekleri tek dilde olsun: `node scripts/kit.mjs <komut> --uzun-ad`. PowerShell yalnız Windows sarmalayıcısı olarak kalır, talimatta yazılmaz.
5. Sonucu tek satırla raporla: bulgu sayısı, onarılan, kalan ve kalanın sahibi.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- `conform` raporu ve uygulanan onarımlar; kalan bulgu için açık soru ya da iş
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] `conform` çıkışı 0 ya da her bulgunun sahibi yazıldı
- [ ] Yeni metinlerde `.ps1` komutu yok
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Bulguyu türüne bakmadan toplu silmek ya da kit dosyasını projede düzeltmek
- Stack skill'i yok diye içi boş skill uydurmak (önce `proje-tarifi`)
<!-- @end -->

## 7. Referanslar
<!-- @id:REFS @required:false -->
- `skills/upgrade-onarim/SKILL.md`, `skills/audit-triage/SKILL.md`, `skills/proje-tarifi/SKILL.md`
<!-- @end -->
