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
- **coordination** — Kapsamı, görev kimliğini ve sıradaki işi kaydet.
- **implementation** — Değişikliği uygula ve doğrulama sonucunu kaydet.
- **review** — Aynı revizyonu bağımsız olarak incele ve sonucu kaydet.
<!-- @end -->

## 4. Devir
<!-- @id:HANDOFF @required:true -->
Gorev kimligi, kapsami, siradaki adimi ve dogrulama ciktisini devret.
<!-- @end -->

## 5. Kalite kapilari
<!-- @id:GATES @required:true -->
- Review: `scripts/project-workflow.ps1 -Mode Verify -Stage Review -Revision (git rev-parse HEAD) -Evidence evidence/review.json` → kapsam, doğrulama ve bağımsız inceleme kaydı
- Release: `scripts/project-workflow.ps1 -Mode Verify -Stage Release -Revision (git rev-parse HEAD) -Evidence evidence/release.json` → ilgili kabul kanıtı ve aynı revizyon
<!-- @end -->
