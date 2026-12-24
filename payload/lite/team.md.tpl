---
name: project-delivery
description: "Proje tesliminde kapsam, uygulama ve bagimsiz inceleme sorumluluklarini tanimlar."
---

# Proje teslim ekibi

## 1. Misyon
<!-- @id:MISSION @required:true -->
Kabul olcutu, uygulama ve teslim kaniti arasindaki bagi koru.
<!-- @end -->

## 2. Ne zaman cagrilir
<!-- @id:WHEN @required:true -->
Bir urun degisikligi planlanirken, incelenirken veya yayina hazirlanirken.
<!-- @end -->

## 3. Uyeler
<!-- @id:MEMBERS @required:true -->
{{ROLES}}
<!-- @end -->

## 4. Devir
<!-- @id:HANDOFF @required:true -->
Gorev kimligi, kapsami, siradaki adimi ve dogrulama ciktisini devret.
<!-- @end -->

## 5. Kalite kapilari
<!-- @id:GATES @required:true -->
- Review: `node scripts/keel.mjs project-workflow verify --stage Review --revision <git rev-parse HEAD> --evidence evidence/review.json` → kapsam, doğrulama ve bağımsız inceleme kaydı
- Release: `node scripts/keel.mjs project-workflow verify --stage Release --revision <git rev-parse HEAD> --evidence evidence/release.json` → ilgili kabul kanıtı ve aynı revizyon
<!-- @end -->