---
name: session-close
description: "Oturum kapanışında çalışır: doğrulamayı yeşile alır, canlı durumu, changelog'u ve devir notunu yazar, oturum kaydını kapatır; bir sonraki oturumun sıfırdan başlamasını engeller. İş bittiğinde, oturum kapanırken veya başka ajana devretmeden önce kullanılır."
metadata:
  version: 0.7.0
  updated: 2026-12-22
  based_on: kit-akis
---

# Session Close — kapanış ve devir

> Orkestratör: `skills/kit-akis/SKILL.md`. Adım commit'leri `checkpoint-commit` ile zaten atılmış olmalı.

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Bir iş ya da oturum bittiğinde
- Başka bir ajana veya kullanıcıya devrederken
- Bağlam dolmak üzereyken (devir notu sohbetten önce gelir)
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `CONTEXT.md`, `CHANGELOG.md`, `docs/handoff.md`
- Varsa oturum kimliği
- Bu oturumda ölçülmüş doğrulama çıktıları
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. `node scripts/kit.mjs verify` → 0 FAIL ve `node scripts/kit.mjs doc-check` temiz olana kadar düzelt. Kırmızı kapatma yok.
2. `CONTEXT.md`: aşama, son kararlar, açık sorular, sıradaki adım (tek komut).
3. `CHANGELOG.md` → `[Unreleased]`; karar niteliğinde seçim yapıldıysa ADR (`docs-sync`).
4. `docs/handoff.md` (en fazla 30 satır): biten, yarım kalan, sıradaki komut, tuzaklar. İş sırası: biten iş `node scripts/kit.mjs queue done`, yarım iş aktif kalır; devre aktif işi ve sıradaki ilk işi yaz (`odak-sira`).
4a. Araç taraması: `node scripts/kit.mjs toolbox scan`. Bu oturumda yazılan ve tekrar kullanılacak betiği kaydet (`toolbox add` / `toolbox new`), tek seferliği sil (`arac-disiplini`).
5. Talimat defteri: biten her talimatı kapat: `node scripts/kit.mjs talimat done <T-…> --result "<ne yapıldı>" --evidence "<commit, CI, test>"`; yapılmayacaksa `talimat drop <T-…> --note "<neden>"`. `node scripts/kit.mjs talimat check` 0 bulgu olmalı. Oturuma bağlı açık talimat varken `session end` reddedilir (yarım iş devrediliyorsa `--allow-open "<neden>"`).
6. Oturum kaydı açtıysan kapat: `node scripts/kit.mjs session end --id <kimlik> --summary "<biten ve kalan>" --next "<komut>"`; başka ajana devrediyorsan `--to-agent "<ad>" --verification "<komut ve sonuç>"` ekle ve kimliği ilet. Oturumun kendi çalışma ağacı ve dalı varsa (izole oturum) iş bittiğinde `--merge` ekle: iş dalındaki yenileri dalına alır, `verify --strict` koşar, iş dalına `--no-ff` birleştirir, ağacı ve dalı siler. Çakışırsa durur ve oturum açık kalır: ağaçta `git merge <iş dalı>` ile çöz, commit et, yeniden dene. Devrederken `--merge` verme; devralan `session start --from-handoff <kimlik>` ile aynı ağaçta sürer (ADR 0025). Projede uzak dal modu açıksa (`agent.config.json` → `sessionRemote`, ayrı klonlar ve bulut ajanları) `--merge` dalı uzağa **teslim eder**; iş dalına birleştirme iş dalının bulunduğu klonda `session merge --id <kimlik>` (ya da `--all`) ile yapılır ve iş dalını uzağa göndermek kullanıcının adımıdır (ADR 0026).
7. Kapanış denetimi: `node scripts/kit.mjs context close --compact` (çıkış kodu sorun sayısıdır; 0 olmalı).
8. Son durumu `checkpoint-commit` ile commitle (yalnız durum ve devir dosyaları).
9. Push: `git fetch --all` + her remote için ayrışma ölçümü (R11), sonra tüm remote'lara push. Kapanış "oturumu kapat" demek handoff + commit + push demektir; push'suz kapanış tamamlanmamıştır.
10. İsteğe bağlı: tekrar eden tuzaklar için `node scripts/kit.mjs session-retro --last 5`.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Güncel `CONTEXT.md`, `CHANGELOG.md`, `docs/handoff.md`; kapalı oturum kaydı (izole oturumda iş dalına birleşmiş dal)
- Kapanış commit'i ve push'lanmış remote'lar
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] `verify` 0 FAIL, `doc-check` temiz
- [ ] `CONTEXT.md` "Sıradaki adım" tek komut içeriyor
- [ ] `docs/handoff.md` 30 satırı geçmiyor
- [ ] Oturum kaydı kapandı, `context close` 0
- [ ] Kapanış commit'i atıldı ve remote'lara push'landı
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Handoff yazmadan kapatmak ("yarın devam ederim" devir notu değildir)
- Kırmızı verify ile kapatmak
- ADR yerine sohbet geçmişine güvenmek
<!-- @end -->

## 7. Referanslar
<!-- @id:REFS @required:false -->
- `.agents/workflows/orchestration.md` §6 (işe özel devir)
- `.agents/workflows/lifecycle.md`
<!-- @end -->
