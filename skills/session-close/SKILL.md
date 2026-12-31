---
name: session-close
description: "Oturum kapanışında çalışır: doğrulamayı yeşile alır, canlı durumu, changelog'u ve devir notunu yazar, oturum kaydını kapatır; bir sonraki oturumun sıfırdan başlamasını engeller. İş bittiğinde, oturum kapanırken veya başka ajana devretmeden önce kullanılır."
metadata:
  version: 0.8.0
  updated: 2026-12-23
  based_on: keel-akis
---

# Session Close — kapanış ve devir

> Orkestratör: `skills/keel-akis/SKILL.md`. Adım commit'leri `checkpoint-commit` ile zaten atılmış olmalı.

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
1. `node scripts/keel.mjs verify` → 0 FAIL ve `node scripts/keel.mjs doc-check` temiz olana kadar düzelt. Kırmızı kapatma yok.
2. `CONTEXT.md`: aşama, son kararlar, açık sorular, sıradaki adım (tek komut).
3. `CHANGELOG.md` → `[Unreleased]`; karar niteliğinde seçim yapıldıysa ADR (`docs-sync`).
4. `docs/handoff.md` (en fazla 30 satır): biten, yarım kalan, sıradaki komut, tuzaklar. İş sırası: biten iş `node scripts/keel.mjs queue done`, yarım iş aktif kalır; devre aktif işi ve sıradaki ilk işi yaz (`odak-sira`).
4a. Araç taraması: `node scripts/keel.mjs toolbox scan`. Bu oturumda yazılan ve tekrar kullanılacak betiği kaydet (`toolbox add` / `toolbox new`), tek seferliği sil (`arac-disiplini`).
5. Talimat defteri: biten her talimatı kapat: `node scripts/keel.mjs instruction done <T-…> --result "<ne yapıldı>" --evidence "<commit, CI, test>"`; yapılmayacaksa `instruction drop <T-…> --note "<neden>"`. `node scripts/keel.mjs instruction check` 0 bulgu olmalı. Oturuma bağlı açık talimat varken `session end` reddedilir (yarım iş devrediliyorsa `--allow-open "<neden>"`).
5b. Dersler: `node scripts/keel.mjs lesson check`. Cevapsız iz (düzeltilen talimat, geri alınan commit) kapanışı durdurur. Çözümde en güçlü düzeyi seç: otomatik, kapı, uyarı, en son yazılı kural. Herkesi ilgilendiren ders için `--keel`; onayı kullanıcı verir.
5a. Sohbeti her oturumda kaydet — kullanıcı sormaz: konuşma bitmeden önce `node scripts/keel.mjs chat save --name <konu>` çalıştır, `skills/sohbet-kaydi/SKILL.md` ile özeti doldur, `chat processed` ile işaretle. Konuşulan karar yoksa iskeleti sil ve `close --no-chat "<neden>"` kullan. (Devin'de SessionEnd sonrası ham kayıt "işlendi" sayılır: kaydı son turda, kapanıştan önce yap.)
6. Zinciri çalıştır: `node scripts/keel.mjs close --summary "<biten ve kalan>" --next "<komut>"`. Sıra sabittir: denetim → talimat → iş commit'i → birleştir ve oturum kaydı → sohbet → durum dosyaları → durum commit'i → gönder. `[DUR]` satırında yazan eksiği gider, aynı komutu yeniden çalıştır; kaldığı yerden sürer. Halkaları elle tek tek koşma.
7. Geçiş seçenekleri gerekçe ister ve kayıtta görünür: yarım iş `--handoff "<neden>"`, konuşulan karar yoksa `--no-chat "<neden>"`, gönderilmeyecekse `--no-push "<neden>"`. Gerekçeyi kullanıcı adına uydurma.
8. Gönderme yalnız yerel ağdaki depoya kendiliğinden yapılır. İnternetteki depoya göndermek (`--push <ad>`), sürüm dalına birleştirmek ve etiketlemek "oturumu kapat" isteğinin kapsamında değildir; kullanıcı açıkça isterse yapılır.
9. İzole oturumda zincir dalı iş dalına birleştirir; çakışırsa durur: ağaçta `git merge <iş dalı>` ile çöz, commit et, `close`ı yeniden çalıştır. Başka ajana devrederken zincir yerine `node scripts/keel.mjs session end --id <kimlik> --to-agent "<ad>" --verification "<komut ve sonuç>" --next "<komut>"` kullan, `--merge` verme; devralan `session start --from-handoff <kimlik>` ile sürer (ADR 0025). Uzak dal modunda (`sessionRemote`) birleştirme dalı teslim eder; iş dalına alma `session merge` ile yapılır (ADR 0026).
10. Retrospektif/retrofit: aşama kapanıyor, yeni karar/rule eski işi etkiliyor veya kullanıcı isterse `node scripts/keel.mjs session-retro --last 5` + kaynak karşılaştırması (konuşma dökümü, kararlar, plan, tasarım, kod, testler) yapılır. Bulunan eksik/çelişki/eskime benzer yerlerin hepsine birlikte eklenir; kapsamı büyüten veya eski kararı değiştiren ekleme önce sorulur, ertelenen `node scripts/keel.mjs queue add` ile sıraya yazılır. Tekrarlayan hata varsa kuralı ilgili skill'e aynı adımda yaz. Küçük tek dosyalık düzeltmede atlanabilir.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Güncel `CONTEXT.md`, `CHANGELOG.md`, `docs/handoff.md`; kapalı oturum kaydı (izole oturumda iş dalına birleşmiş dal)
- `KAPAT: TAMAM` çıktısı: kapanış commit'i atılmış, iş dalı yerel depoya gönderilmiş
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] `verify` 0 FAIL, `doc-check` temiz
- [ ] `CONTEXT.md` "Sıradaki adım" tek komut içeriyor
- [ ] `docs/handoff.md` 30 satırı geçmiyor
- [ ] `close` zinciri `KAPAT: TAMAM` dedi
- [ ] Sohbet kaydı: özet doldurulup `chat processed` yapıldı ya da `--no-chat` gerekçesi verildi
- [ ] Kullanıcıya söylendi: ne gönderildi, ne gönderilmedi
- [ ] Neyi atladım: kullanıcı neyi düzeltti ya da iki kez söyledi? Dersi `lesson add` ile çözümüne bağla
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
