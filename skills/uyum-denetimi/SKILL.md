---
name: uyum-denetimi
description: "Projenin (ya da Keel'in) Keel standartlarına ve tek komut diline uyumunu denetler: talimatlarda kalan .ps1 komutları, eski Keel kopyaları, kilit sapması, AGENTS.md skill dizini, bayat INDEX, stack skill'i eksikliği. Dönemsel bakımda, sprint kapanışında, 'standarda uyuyor muyuz' sorusunda kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-12-12
  based_on: keel-akis, ADR 0015, ADR 0019, ADR 0020
---

# Uyum Denetimi — standart ve tek dil

> Orkestratör: `skills/keel-akis/SKILL.md`. Bu skill ölçer ve sınıflar; onarım `upgrade-onarim` ile, kırmızının kök nedeni `audit-triage` ile yapılır.

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Sprint kapanışında ya da dönemsel bakımda
- Kullanıcı "Keel standardına / tek dile uyuyor muyuz" diye sorduğunda
- Yeni skill, ekip ya da doküman eklendikten sonra komut biçimini doğrulamak için
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `node scripts/keel.mjs conform` çıktısı (`--json` makine için)
- `keel session open` raporundaki `Stack` satırı
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Ölç: `node scripts/keel.mjs conform`. Çıkış 0 uyumlu, 2 bulgu var.
2. Bulguları türüne göre ele al:

| Tür | Anlamı | Ne yapılır |
|---|---|---|
| `ps1` | Ajanın okuduğu metinde PowerShell komutu | `conform --fix` çevirir; Keel dosyasıysa yükseltme yeniler |
| `eski-kopya` | Keel'in artık taşımadığı eski kopya | `keel-upgrade` (dokunulmamışsa yükseltme siler) |
| `kilit` | Keel dosyası elle değişmiş ya da eksik | Farkı Keel'e taşı, sonra `keel-upgrade` |
| `dizin` | `AGENTS.md` skill dizinini anmıyor | `upgrade-onarim` adım 3 |
| `index` | `INDEX.md` bayat | `conform --fix` |
| `stack` | Algılanan stack için skill yok | `proje-tarifi`, sonra `skill-uretici` |
| `paket` | Algılanan teknolojinin Keel paketi seçilmemiş | `packs --add <paket>`, sonra `upgrade` |
| `release` | Derleme ayarı boyut için eksik | `release-boyut` |
| `uzunluk` | `AGENTS.md` proje bölümü uzun | Ayrıntıyı `docs/` ya da skill'e taşı (`docs-sync`) |

3. Güvenli onarım için `node scripts/keel.mjs conform --fix`, kalanlar için tablodaki skill.
3a. Projenin kendi betikleri için tek dil ve kayıt: `node scripts/keel.mjs toolbox scan` (kayıtsız, çift dilli, karışık dilli betik; `arac-disiplini`).
4. Yeni yazdığın komut örnekleri tek dilde olsun: `node scripts/keel.mjs <komut> --uzun-ad`. PowerShell yalnız Windows sarmalayıcısı olarak kalır, talimatta yazılmaz.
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
- Bulguyu türüne bakmadan toplu silmek ya da Keel dosyasını projede düzeltmek
- Stack skill'i yok diye içi boş skill uydurmak (önce `proje-tarifi`)
<!-- @end -->

## 7. Referanslar
<!-- @id:REFS @required:false -->
- `skills/upgrade-onarim/SKILL.md`, `skills/audit-triage/SKILL.md`, `skills/proje-tarifi/SKILL.md`
<!-- @end -->
