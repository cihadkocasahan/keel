---
name: session-openup
description: "Her oturumun başında çalışır: açılış raporunu (open) alır, Keel hizasını ve denetimi okur, canlı durumu ve son devri okur, gerekirse oturum kaydı açar; işi tek cümlelik plana indirir. 'Nerede kaldık', 'bugün ne yapıyoruz' sorusunda veya devir teslimden sonra kullanılır."
metadata:
  version: 0.6.1
  updated: 2026-12-22
  based_on: keel-akis
---

# Session Openup — oturum açılışı

> Orkestratör: `skills/keel-akis/SKILL.md`. Komutlar Node ile çalışır; PowerShell gerekmez.

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Her oturum açılışında, ilk eylem olarak (araç hook'u `open --hook` raporunu zaten verdiyse 2. adımdan devam et)
- Başka bir ajandan devir teslim (handoff) alındığında
- "Nerede kaldık / bugün ne yapıyoruz" sorusu geldiğinde
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `AGENTS.md` (sözleşme) ve `CONTEXT.md` (canlı durum; yoksa önce oluştur)
- `docs/handoff.md` (son devir)
- `.agents/user-profile.md` (kullanıcı tarzı, `P0`/`P1` isterler)
- `open` raporundaki `İş sırası` satırı (aktif iş, sıradaki, değerlendirilecekler)
- `.agents/claims.md` ve `.agents/adapters/README.md`
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
<!-- @profile:full -->
0. Platform ve yapı hizası: `skills/session-bootstrap/SKILL.md`. Keel kökündeysen ayrıca `skills/keel-yonetimi/SKILL.md`.
<!-- @end-profile -->
1. **İlk komut:** `keel session open --task "<kullanıcının isteği>"`. `Stack / Skill / Ekip / Mod / Eksik` satırını ilk cevabına **aynen** koy; `Skill: yok` diyorsa skill uydurma.
2. `Denetim` BAŞARISIZ ise yeni işe başlama; "başlangıç kırmızı" diye raporla ve önce onu düzelt. `Committer:` satırı `AJAN KİMLİĞİ` ya da `tanımsız` gösteriyorsa kullanıcıya bir kez sor ("commit'ler hangi ad/e-postayla atılsın?"); cevabı `node <bin>/keel.mjs committer --name "<ad>" --email "<eposta>"` ile makine geneline kaydet (ADR 0034, R13). Kullanıcı "öyle kalsın" derse not et; checkpoint kapısı zaten durdurur.
3. `Keel hizası` satırı bekleyen değişiklik ya da `Keel güncellemesi` gösteriyorsa veya "Keel klasörü bilinmiyor" diyorsa `skills/keel-upgrade/SKILL.md`'ye geç (kullanıcı başka iş istediyse önce onu sor).
4. `Platform` satırının gösterdiği adaptörü oku; platform belirlenmediyse `.agents/adapters/README.md` tablosundan kendininkini seç (yoksa `_template.md` ile ekle; kopya talimat dosyası üretme).
5. `CONTEXT.md` → Şu an neredeyiz, Sıradaki adım, Açık sorular; `docs/handoff.md` → yarım kalan iş. Tek cümleye indir. Ayrıntılı kontrol: `node scripts/keel.mjs context open --compact`; işe özel devir kimliği verildiyse `--handoff-id <kimlik>`.
6. **Talimat defteri:** kullanıcının bu oturumdaki her talimatını işe başlamadan yaz: `node scripts/keel.mjs instruction add --said "<söylediği, kısaca kendi sözüyle>" --understood "<senin anladığın>" --plan "<ne yapacaksın>" --done-when "<doğrulanabilir bitti ölçütü>" --session <oturum kimliği varsa>`. Dönen kimliği (`T-YYYYMMDD-NN`) not et; anladığın talimattan farklıysa kullanıcı defterden görür. Sır, token ve parola yazma. Açık talimatlar: `instruction list --open`. Kullanıcı "öyle demedim" derse kaydı silme: `instruction correct <T-…> --understood "<doğrusu>"`. Rapor `Son sohbet özeti` gösteriyorsa işe başlamadan onu oku.
6a. **Yarım oturum:** rapor `Yarım oturum` diyorsa dökümü (`.agentwork/sohbet/`), açık talimatları ve `git log`u oku. Aynı işi sürdüreceksen `node scripts/keel.mjs step takeover --note "<ne yarım kalmış>"`, bittiyse `node scripts/keel.mjs close`. `Yarım kapanış` diyorsa `close`ı sürdür.
6b. **Seçimler:** rapor `Seçimler: N eksik` diyorsa `node scripts/keel.mjs step list` ile gör, kullanıcıya tek mesajda sor, cevabı `step approve <ad> --by user` ile yaz (keşif soruları `discover`). Kullanıcı yoksa `--by agent` yaz; sonraki açılışta sunulur.
7. `.agents/user-profile.md` içindeki tarzı ve öncelikleri oku. `İş sırası` satırına göre: aktif iş varsa ona devam et; yoksa sırayı mevcut duruma göre gözden geçirip `node scripts/keel.mjs queue start` ile ilkine başla. Kullanıcının bu oturumdaki isteği aktif işten farklıysa **Odak Kilidi**: `skills/odak-sira/SKILL.md` (sıraya al, elindekini bitir).
8. Başka ajan da çalışıyorsa ya da devir varsa: `node scripts/keel.mjs session list` ve `git status --short` ile kapsamı gör; kendi kapsamını `node scripts/keel.mjs session start --agent "<ad>" --scope "<kapsam>"` ile al (çakışan kapsam reddedilir). Başka aktif oturum varsa komut sana ayrı bir çalışma ağacı (`.agentwork/worktrees/<ad>`) ve dal (`feature/<ad>`, dal stratejisinin iş dalından) açar ve yolunu yazar: **bütün düzenleme, checkpoint ve kapıları o ağaçta yap**, ana ağaca dokunma (ADR 0025). Uzak dal modunda (`sessionRemote`) kayıt klonlar arasında paylaşılır, oturum her zaman kendi dalında açılır ve checkpoint dalı uzağa gönderir (ADR 0026). Kimliği not et; kapanışta `session-close` kullanır.
9. `Dal stratejisi` satırında eksik dal varsa `skills/dal-stratejisi/SKILL.md`.
10. Açılış raporunu yaz: `Bugün:` tek cümle · `Etkilenecek dosyalar:` 1–3 yol · `İlk komut:` kopyala-çalıştır · riskler (yoksa "risk yok"). Onay beklemeden işe geç.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Açılış raporu (open satırı + Bugün / Etkilenecek dosyalar / İlk komut + riskler)
- Gerekiyorsa oturum kimliği (`session start`) ve kuyruğa yazılan istek
- Başka dosya değişmez (açılış salt-okunurdur; `CONTEXT.md` bayatsa yalnız onu düzelt)
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] `open` çalıştı, satır ilk cevapta aynen var
- [ ] `Denetim` ve `Keel hizası` okundu, gereği yapıldı
- [ ] `CONTEXT.md` + `docs/handoff.md` okundu
- [ ] Paralel çalışmada kapsam `session start` ile alındı; çalışma ağacı verildiyse iş orada
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- `open` çalıştırmadan işe başlamak; kırmızı denetimle yeni işe girmek
- "Nerede kaldık" sorusuna tahminle cevap vermek (handoff ve CHANGELOG'a bakmadan)
- Açılışta kod veya şablon değiştirmek
- Node yokken "doğrulandı" demek (ölçemediğini risk olarak yaz)
<!-- @end -->

## 7. Referanslar
<!-- @id:REFS @required:false -->
- `.agents/workflows/orchestration.md` §0 karar adımı ve §2 oturumlar
- `.agents/workflows/lifecycle.md`
<!-- @end -->
