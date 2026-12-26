---
name: odak-sira
description: "Sohbette odağı ve iş sırasını korur: tek aktif iş, öncelikli sıra (P0/P1/P2) ve arada söylenip sonra bakılacak işler kalıcı .agents/queue.md dosyasında durur (keel.mjs queue). Yeni istek ya da araya giren söz geldiğinde, bir iş bittiğinde, 'sıradakine geç', 'öncelik ne', 'nerede kaldık' sorusunda ve oturum açılış/kapanışında kullanılır."
metadata:
  version: 0.2.0
  updated: 2026-12-17
  based_on: keel-akis, R9, ADR 0023, ADR 0029
---

# Odak ve İş Sırası — konudan sapma, önceliği şaşırma

> Orkestratör: `skills/keel-akis/SKILL.md`. Kayıt `.agents/queue.md` dosyasıdır (yoksa ilk `queue add` oluşturur); komut `node scripts/keel.mjs queue`. Kural R9 (odak kilidi): aktif iş doğrulanıp bitmeden başka konuya geçilmez.

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Oturum başında: `open` raporundaki `İş sırası` satırı aktif işi ve sıradakini gösterir
- Kullanıcı aktif işten farklı bir şey istediğinde ya da arada bir şey söylediğinde
- Bir iş ya da dilim bitip doğrulandığında (sıradakine geçmeden önce)
- "Sıradakine geç", "öncelik ne", "nerede kaldık", "şunu da ekle" denildiğinde
- Oturum kapanışında (sıra ve aktif iş devre girer)
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `node scripts/keel.mjs queue` çıktısı: Aktif, Sırada (numaralı), Değerlendirilecek, Son biten
- Kullanıcının son mesajı ve `.agents/user-profile.md` → aktif isterler (`P0`/`P1`)
- `CONTEXT.md` → Sıradaki adım ve açık sorular (aktif işin içindeki adım)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. **Açılışta** sırayı oku: aktif iş varsa ona devam et. Aktif yoksa sırayı mevcut duruma göre gözden geçir (adım 5), sonra `node scripts/keel.mjs queue start` ile ilkini aktif yap.
2. **Yeni istek geldiğinde** önce sınıfla:
   - Aktif işin parçası ya da onu düzelten söz → işe kat, sıraya yazma.
   - Ayrı ve önemli iş → `node scripts/keel.mjs queue add "<iş>" --p P0|P1|P2` (P0: aktif işten sonra ilk, engel ya da acil; P1: olağan; P2: güzel olur).
   - Arada söylenen, önemi henüz belli olmayan → `node scripts/keel.mjs queue add "<iş>" --later` (Değerlendirilecek).
   - Kullanıcıya tek cümleyle hangisini yaptığını yaz ("Sıraya aldım, P1; elimdekini bitirince bakarım.") ve aktif işe dön.
   - Yeni istek mevcut işlerden birinin parçasıysa ya da sıralama artık mantıksızsa kullanıcıya tek satır `[ÖNERİ]` ile birleştirme/sıra değişikliği öner; karar kullanıcıya ait, uygulama ondan sonra.
3. **Aktif işi bırakma.** Kullanıcı açıkça "elindekini durdur / şuna geç" demedikçe yeni işe başlama. Dediyse durumu kaydet (`checkpoint-commit`), sonra `node scripts/keel.mjs queue start <n> --force`; yarım iş sıranın başına döner.
4. **İş bitince** önce doğrula (`verify`, test) ve commitle (`checkpoint-commit`), sonra `node scripts/keel.mjs queue done --note "<kanıt>"`.
5. **Sıradakine geçmeden önce yeniden sırala:** her iş için bağımlılığa, engele, yeni bilgiye ve kullanıcının son söylediğine bak.
   - Sırayı değiştir: `queue prio <n> <P0|P1|P2>` ya da `queue move <n> <yeni-sıra>`.
   - Değerlendirilecek işler: zamanı geldiyse `queue prio <n> P1` ile sıraya al; anlamını yitirdiyse `queue drop <n> --note "<neden>"`. Emin değilsen bırakma, kullanıcıya tek soru sor.
   - Sonra `queue start` ve işe başla. Kullanıcı "onay almadan sırayla devam" dediyse sormadan devam et.
6. **Kapanışta** aktif iş bitmediyse aktif kalır; devirde (`session-close`) aktif işi ve sıradaki ilk işi yaz.
7. **Bağları yaz (ADR 0029).** Her iş `Q-NNN` kimliği taşır. İşin dayandığı karar, sprint, spec ya da plan varsa ekle: `queue add "<iş>" --refs "ADR-0029, SPR-003"` ya da sonradan `queue link <n|aktif|Q-NNN> <kimlik...>` (`--clear` siler). Bağlar `node scripts/keel.mjs graph` ile haritaya girer; ajan bağlamı için `graph --format toon --focus <kimlik>`, tavsiyeler için `graph check`. Olmayan kimliğe bağ `verify` R35'te FAIL verir.
8. **Kod işi kayıtsız kalmaz (ADR 0041).** Commit aktif işe kendiliğinden bağlanır; bu yüzden işe başlamadan `queue add` ve `queue start` koş. Kapanmış ya da henüz sıraya alınmamış kayda commit bağlanmaz.
9. Eski düzende kuyruk `.agents/user-profile.md` → Bekleyen Kuyruk altındaysa: `node scripts/keel.mjs queue import` (kayıpsız taşır; `upgrade` de yapar).
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- `.agents/queue.md`: en fazla bir aktif iş, öncelikli sıra, değerlendirilecekler, son 20 biten
- Kullanıcıya tek cümle: isteğin nereye alındığı ya da sıradaki işin ne olduğu
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Aynı anda tek aktif iş var
- [ ] Araya giren her ayrı istek sıraya ya da Değerlendirilecek'e yazıldı; hiçbiri sohbette kaybolmadı
- [ ] Biten iş doğrulandı, commitlendi, sonra `queue done` yapıldı
- [ ] Sıradakine geçmeden sıra yeniden gözden geçirildi
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Yeni bir isteğe hemen atlayıp aktif işi yarım bırakmak
- Kuyruğu yalnız sohbette tutmak ("sonra bakarız" deyip yazmamak)
- Değerlendirilecek işi sessizce silmek; bırakırken neden yazılır
- Sırayı her yeni mesajda baştan kurmak; yalnız iş bitince ya da öncelik değişince sırala
<!-- @end -->

## 7. Referanslar
<!-- @id:REFS @required:false -->
- `AGENTS.md` §2 R9
- `.agents/workflows/orchestration.md` §2
- `skills/checkpoint-commit/SKILL.md`, `skills/session-close/SKILL.md`
<!-- @end -->
