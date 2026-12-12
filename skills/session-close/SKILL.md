---
name: session-close
description: "Oturum kapanışında çalışır: doğrulamayı yeşile alır, canlı durumu, changelog'u ve devir notunu yazar; bir sonraki oturumun sıfırdan başlamasını engeller. İş bittiğinde, commit öncesinde veya devretmeden önce kullanılır."
version: 0.1.0
updated: 2026-11-15
based_on: kit-yonetimi
---

# Session Close — oturum kapanış ritüeli

> Şablon: `templates/skill.md` · Üretim: `scripts/new-skill.ps1` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Bir dilim/iş bittiğinde
- Oturum kapanmadan veya commit öncesinde
- Başka bir ajana/kullanıcıya devrederken
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Yeşil `verify.ps1` çıktısı
- `CONTEXT.md`, `CHANGELOG.md`, `docs/handoff.md`
- Değişen dosya listesi
<!-- @end -->

## 3. Adımlar

Aktif bir iş oturumunda seçici commit ve kimlikle devir için `.agents/workflows/orchestration.md` §2 ve §6 adımlarını uygula. Aşağıdaki ortak proje kapanışını aktif oturumlar kapandıktan sonra yap.
<!-- @id:STEPS @required:true -->
1. `.\scripts\verify.ps1` → 0 FAIL olana kadar düzelt. Kırmızı kapatma yok.
2. `CONTEXT.md` güncelle: aşama, son kararlar, açık sorular, sıradaki adım.
3. `CHANGELOG.md` → `[Unreleased]` altına eklenen/değişen/düzeltilen satırlarını yaz.
4. `docs/handoff.md` yaz (en fazla 30 satır): biten, yarım kalan, sıradaki komut, tuzaklar, dosya işaretleri.
5. Karar niteliğinde seçim yapıldıysa `docs/adr/NNNN-*.md` ekle (`ask.ps1 -Schema adr -Out docs/adr/NNNN-*.md`).
6. Künyeyi kontrol et: `agent.config.json` → `kitVersion`, `templates` listesi gerçeği yansıtıyor mu.
7. Commit mesajını yaz: tek satır İngilizce özet + gövdede "why".
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Güncel `CONTEXT.md`, `CHANGELOG.md`, `docs/handoff.md`
- Gerekiyorsa yeni ADR
- Tek satırlık commit özeti
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] `verify.ps1` 0 FAIL
- [ ] `CONTEXT.md` "Sıradaki adım" tek komut içeriyor
- [ ] `handoff.md` 30 satırı geçmiyor ve "sıradaki komut" var
- [ ] `CHANGELOG.md` Unreleased güncel
- [ ] Kararlar için ADR var
- [ ] Künye güncel
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Handoff yazmadan kapatmak ("yarın devam ederim" bir devir notu değildir)
- Kırmızı verify ile commit atmak
- `CONTEXT.md`'yi "aynı kaldı" diye geçmek
- ADR yerine sohbet geçmişine güvenmek
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
- Bu kitin akışı: `.agents/workflows/lifecycle.md` §5 close + `templates/handoff.md` + Keep a Changelog
- Keep a Changelog — https://keepachangelog.com/ — Unreleased bölümü ve kategori başlıkları
- agent-conventions kiti (bu makinede kurulu `milestone-close` skill'i) — kapanışta CONTEXT + CHANGELOG disiplini
<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
- `.agents/workflows/lifecycle.md`
- `templates/handoff.md`
- `templates/adr.md`
<!-- @end -->
