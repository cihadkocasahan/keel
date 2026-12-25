---
name: dal-stratejisi
description: "Projenin dal stratejisini (develop-master, trunk, gitflow) okur ve uygular: günlük işin hangi dalda yapılacağı, ne zaman birleştirileceği, sürümün ne zaman çıkacağı, numarasının neye göre artacağı, etiketin nereye konacağı ve eksik dalın nasıl kurulacağı. Dal açılırken, birleştirilirken, sürüm ya da sprint kapanırken veya open eksik dal gösterdiğinde kullanılır."
metadata:
  version: 0.2.0
  updated: 2026-12-23
  based_on: keel-akis, ADR 0017, ADR 0041
---

# Dal Stratejisi — dal açma, birleştirme, sürüm

> Orkestratör: `skills/keel-akis/SKILL.md`. Strateji `agent.config.json` → `branchStrategy` alanındadır; hiçbirinde `main` dalı kullanılmaz.

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Dal açmadan, birleştirmeden ya da etiket koymadan önce
- `open` raporundaki `Dal stratejisi` satırı eksik dal gösterdiğinde
- Sprint veya milestone kapanışında (sürüm nereye gider)
- `open` raporunda `Yayımlanmamış` satırı çıktığında ya da "sürüm çıkaralım" dendiğinde
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `agent.config.json` → `branchStrategy` (yoksa `develop-master`)
- `git branch --list` ve çalışılan dal
- `node scripts/keel.mjs release`: son etiketten beri giren işler, önerilen numara, eksik şartlar
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Stratejiyi oku ve buna göre çalış:

| Strateji | Günlük iş | Kapanış ve sürüm |
|---|---|---|
| `develop-master` (varsayılan) | `develop` | sprint/milestone kapanınca `develop` → `master` merge + tag |
| `trunk` | `master`; kısa ömürlü dallar aynı gün birleşir | sürüm `master` üzerinde tag |
| `gitflow` | `develop` + `feature/*` | `release/<sürüm>` → `master` merge + tag → `develop` geri merge; `hotfix/*` `master`'dan |

2. Eksik dal varsa `open` bunu gösterir; dalı stratejinin dediği yerden aç (`develop`, `master`'dan).
2b. Agent kendi kararıyla dal açmaz: oturum dalı `keel.mjs session start` üretir (`feature/<ajan>-<kısa-kimlik>`, ADR 0025), birleştirme `session end --merge` ile yapılır; standart dışı dal (deney, hotfix) önce `queue`/`kesif-gorusmesi`'ne girer, `git checkout -b` ile doğrudan açılmaz.
3. Sürüm numarasını `keel.mjs release` önerir; kural commit tiplerinden okunur:

| Son etiketten beri | Numara |
|---|---|
| Yalnız düzeltme (`fix`, `perf`, `refactor`) | yama: 1.4.2 → 1.4.3 |
| Yeni özellik (`feat`) | ara: 1.4.2 → 1.5.0 |
| Bozan değişiklik (`feat!:`, `BREAKING CHANGE:`) | 0.x'te ara, 1.0 sonrasında ana: 1.4.2 → 2.0.0 |
| Yalnız belge, not, test, oturum kaydı | sürüm yok |

3b. Ajan hazırlar ve önerir, kullanıcı onaylar; bozan değişiklikte bunu açıkça söyle. Onayı kendin verme. Kullanıcı onayladıysa kaydet: `node scripts/keel.mjs decision add --class kullanici --what "vX.Y.Z sürümü" --scope surum/vX.Y.Z --approved-by "<ad>"`. Onay yalnız o numara içindir.
3c. Şartlar: testler ve CI yeşil, `CHANGELOG.md` ve README güncel, yükseltme denenmiş. CI ve yükseltme sonucunu `--evidence "CI: …; yükseltme: …"` ile yaz; bakmadığın şeyi yazma. Yüksek riskli değişiklikte (kapı, yetki, veri, altyapı) `inceleme: <kim, ne buldu>` da ister: yazan dışında biri incelesin. Yerel Linux denemesi: `node scripts/keel.mjs linux -- "<test>"`; Docker yoksa CI'ın Linux koşusuna bak.
3d. Birleştirme ve etiketi elle yapma: `node scripts/keel.mjs sprint close <NNN> --evidence "…" --dry-run`, sonra `--dry-run` olmadan (`sprint-plan`). Kullanıcı henüz onaylamadıysa sprint `--no-release` ile kapanır; onay gelince aynı komut `--tag vX.Y.Z` ile sürümü çıkarır.
4. Stratejiyi değiştirmek bir karardır: kullanıcıya sor, `agent.config.json` → `branchStrategy` alanını değiştir ve ADR yaz (`docs-sync`).
5. Uzak depoya push, force-push ve korumalı dala yazma kullanıcının iznine bağlıdır.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Doğru dalda yapılmış iş; kapanışta stratejiye uygun merge ve etiket
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Strateji okundu, iş doğru dalda
- [ ] `main` dalı açılmadı
- [ ] Sürüm etiketi stratejinin dalında
- [ ] Numara kurala uyuyor, kullanıcının onayı kayıtlı
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- `main` dalı açmak
- Strateji okunmadan `master`'a doğrudan commit atmak (trunk dışında)
- Kullanıcıya sormadan sürüm çıkarmak ya da onayı onun adına yazmak
- Belge ya da not için sürüm çıkarmak
- Force-push ile geçmişi yeniden yazmak
<!-- @end -->

## 7. Referanslar
<!-- @id:REFS @required:false -->
- `agent.config.json` → `branchStrategy`
<!-- @end -->
