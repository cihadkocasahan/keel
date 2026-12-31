---
name: sohbet-kaydi
description: "Bir sohbeti projeye kalıcı kaydeder: kayıpsız özet (karar, öneri, vazgeçilen, açık soru ayrı) ve tam döküm. Plan ya da beyin fırtınası oturumu kapanırken, bağlam dolmadan önce, 'sohbeti kaydet', 'özetini çıkar', 'ne konuştuk, ne anladın' dendiğinde kullanılır."
metadata:
  version: 0.2.0
  updated: 2026-12-23
  based_on: session-close, ADR 0027, ADR 0036, ADR 0042
---

# Sohbet Kaydı — ne dendi, ne anlaşıldı

> Orkestratör: `skills/keel-akis/SKILL.md`. Tek tek talimatın kaydı talimat defteridir (`keel.mjs instruction`); bu skill sohbetin bütününü kaydeder.

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Kararların konuşularak alındığı oturum (plan, ürün, tasarım) kapanırken
- Ajan son cevabını vermeden önce: Devin'de SessionEnd hook'u ham kaydı "işlendi" sayar, sonraki oturum o sohbeti bulamaz
- Bağlam dolmak üzereyken ya da iş başka ajana geçerken
- Kullanıcı sohbetin özetini ya da dökümünü istediğinde
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Aracın ham sohbet kaydı (hook kuruluysa Claude Code ve Codex'te her yanıtta, Devin'de oturum kapanınca döküm yazılır; Kiro ve Antigravity'de döküm çıkmaz, yalnız özet yazılır; düzey açılış raporunda)
- `.agents/instructions.md`, `docs/decisions.md`, varsa önceki özet (`docs/chats/`)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. `node scripts/keel.mjs chat save --name <konu>` çalıştır. Komut dökümü yazar, her mesajın dökümde olduğunu denetler ve özet iskeletini açar. Aynı sohbette yeniden çalıştırmak dökümü yeniler, özete dokunmaz.
2. Dökümü baştan oku. Hafızadan özetleme: bağlam sıkıştırıldıysa ilk bölümler sende eksiktir.
3. Özeti doldur, her `(doldurulacak)` işaretini kaldır:
   - **Karar** yalnız kullanıcının söylediği ya da açıkça onayladığıdır. Kullanıcının itiraz etmemesi onay değildir.
   - **Öneri** ajanındır; onaylanmadığını yaz.
   - **Vazgeçilen** fikri nedeniyle yaz; sonraki ajan aynı fikri yeniden önermesin.
   - Kullanıcının verdiği örnekleri, sayıları ve kendi terimlerini koru. Ölçülmeyen sayıya "tahmin" de.
4. Her kullanıcı mesajı için sor: özette karşılığı var mı? Yoksa ekle.
5. Talimat defterini tamamla: yazılmamış talimat varsa `instruction add`; yanlış anlaşılıp düzeltilen varsa `instruction correct <T-…> --understood "<doğrusu>"` (ilk anlayış silinmez).
6. Kalıcı kararları yerine taşı: `decision add` ya da ADR. Özet tarihçedir, kuralın kaynağı değildir.
7. Özet hazırsa `node scripts/keel.mjs chat processed`. Sonradan mesaj gelirse yalnız yenileri oku: `chat new`, özeti güncelle, yeniden `chat processed`. Güncellemeden işaretleme; yeni mesajda karar yoksa `--reason "<neden>"`.
8. Doğrula: `node scripts/keel.mjs chat check` ve `verify`. Sonra özeti commitle (`checkpoint-commit`).
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- `docs/chats/` altında `<tarih>-<konu>-ozet.md` (git'te); thin/attached projelerde repo ayak izi sıfır kalır, özet `.agentwork/chats/` altına (state) yazılır
- `.agentwork/chats/` altında `<tarih>-<konu>-dokum.md` (yalnız bu bilgisayarda; `agent.config.json` → `sohbet.dokum: "git"` ise özetin yanında, `docs/chats/` altına)
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Komut eksik mesaj bildirmedi
- [ ] Kararlar ile öneriler ayrı; onaysız öneri karar gibi yazılmadı
- [ ] `chat check` temiz
- [ ] Döküm git'e gidecekse baştan sona okundu; sır ve kişisel bilgi yok
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Ham kayıt dosyasını (`.jsonl`) projeye kopyalamak: komut çıktıları ve okunan dosyalar sır taşıyabilir
- Maskeye güvenip dökümü okumadan git'e almak: yalnız bilinen kalıpları gizler, düz kelimeden oluşan parolayı tanımaz
<!-- @end -->
