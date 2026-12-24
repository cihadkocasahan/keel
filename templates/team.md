---
name: {{ANS:TEAM_NAME}}
description: "{{ANS:DESCRIPTION}}"
version: {{ANS:VERSION}}
updated: {{ANS:DATE}}
---

# {{ANS:TITLE}}

> Şablon: `templates/team.md` · Üretim: `scripts/keel.mjs new-team` · Üyeler: `scripts/keel.mjs new-skill "<Ad>" --team <bu-team>`

## 1. Misyon
<!-- @id:MISSION @required:true -->
(doldurulacak: bu ekip hangi işi uçtan uca bitirir)
<!-- @end -->

## 2. Ne zaman çağrılır
<!-- @id:WHEN @required:true -->
(doldurulacak: tetikleyici; tek başına skill yerine neden ekip)
<!-- @end -->

## 3. Üyeler

| Üye | Skill yolu | Çıktısı |
|---|---|---|
<!-- @id:MEMBERS @required:true -->
| (doldurulacak) | `members/<slug>/SKILL.md` | (dosya/karar) |
<!-- @end -->

## 4. Devir teslim (handoff)
<!-- @id:HANDOFF @required:true -->
(doldurulacak: hangi üye hangi çıktıyı kime, hangi formatta devreder)
<!-- @end -->

## 5. Kalite kapıları
<!-- @id:GATES @required:true -->
(doldurulacak: ekip "bitti" demeden geçilmesi gereken kontrol; komut + beklenen sonuç)
<!-- @end -->

## 6. Eskalasyon
<!-- @id:ESCALATION @required:false -->
(doldurulacak: hangi durumda durup kullanıcıya sorulur)
<!-- @end -->
