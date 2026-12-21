---
name: dal-stratejisi
description: "Projenin dal stratejisini (develop-master, trunk, gitflow) okur ve uygular: günlük işin hangi dalda yapılacağı, ne zaman birleştirileceği, sürüm etiketinin nereye konacağı ve eksik dalın nasıl kurulacağı. Dal açılırken, birleştirilirken, sürüm ya da sprint kapanırken veya open eksik dal gösterdiğinde kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-12-12
  based_on: kit-akis, ADR 0017
---

# Dal Stratejisi — dal açma, birleştirme, sürüm

> Orkestratör: `skills/kit-akis/SKILL.md`. Strateji `agent.config.json` → `branchStrategy` alanındadır; hiçbirinde `main` dalı kullanılmaz.

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Dal açmadan, birleştirmeden ya da etiket koymadan önce
- `open` raporundaki `Dal stratejisi` satırı eksik dal gösterdiğinde
- Sprint veya milestone kapanışında (sürüm nereye gider)
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `agent.config.json` → `branchStrategy` (yoksa `develop-master`)
- `git branch --list` ve çalışılan dal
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
2b. Agent kendi kararıyla dal açmaz: oturum dalı `kit.mjs session start` üretir (`feature/<ajan>-<kısa-kimlik>`, ADR 0025), birleştirme `session end --merge` ile yapılır; standart dışı dal (deney, hotfix) önce `queue`/`kesif-gorusmesi`'ne girer, `git checkout -b` ile doğrudan açılmaz.
3. Sprint kapanışında birleştirme ve etiketi elle yapma: `node scripts/kit.mjs sprint close <NNN> --dry-run`, sonra `--dry-run` olmadan (`sprint-plan`).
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
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- `main` dalı açmak
- Strateji okunmadan `master`'a doğrudan commit atmak (trunk dışında)
- Force-push ile geçmişi yeniden yazmak
<!-- @end -->

## 7. Referanslar
<!-- @id:REFS @required:false -->
- `agent.config.json` → `branchStrategy`
<!-- @end -->
