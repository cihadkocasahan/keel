---
name: proje-tarifi
description: "Projenin tarifini çıkarır: önce algılanabileni (stack, dal, bellek, araç) ölçer, kullanıcıya yalnız algılanamayanı tek mesajda sorar (amaç, alan, bitiş ölçütü, kısıtlar, gereken ekip/skill), cevabı CONTEXT.md, agent.config.json ve AGENTS.md proje bölümüne yazar, sonra stack ve proje skill'lerini seçtirir. Yeni projenin ilk oturumunda ya da open 'Proje tarifi: eksik' dediğinde kullanılır."
metadata:
  version: 0.1.1
  updated: 2026-12-12
  based_on: keel-akis, skill-uretici, ADR 0020
---

# Proje Tarifi — ilk görüşme

> Orkestratör: `skills/keel-akis/SKILL.md`. Lite kurulum soru sormaz; projeyi tanımak bu skill'in işidir. Algılanabileni sormak kullanıcının vaktini harcar.

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- `open` raporunda `Proje tarifi: eksik` satırı varsa (genelde ilk oturum)
- `CONTEXT.md` hâlâ "İlk özelliği/hedefi belirle" diyorsa ve kullanıcı ilk işi verdiyse
- Kullanıcı projenin yönünü değiştirdiğinde (tarifi güncelle)
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `keel session open` çıktısı: `Stack`, `Dal stratejisi`, bellek (mem0) satırı, `Platform`
- Depo: manifestler (`Cargo.toml`, `package.json`, `pyproject.toml`, `go.mod`, `*.dpr`/`*.dproj`, `*.csproj`), `README.md`, klasörler, `git log --oneline -20`
- `agent.config.json` (`stack`, `branchStrategy`, `profile`, `brief`)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. **Önce algıla, sorma:** stack (manifestler), proje türü, dal stratejisi, bellek (mem0 var mı), kullanılan ajan araçları, mevcut README'deki amaç cümlesi. Bunları cevap önerisi olarak hazırla.
2. **Tek mesajda yalnız eksikleri sor**, numaralı ve kısa; algıladığını "algıladım: X, doğru mu?" diye göster:
   1. Amaç: proje ne yapacak, kim kullanacak (bir iki cümle)
   2. Alan: iş alanı ya da kavramlar (sözlük için)
   3. Stack: yalnız algılanamadıysa ya da birden çok aday varsa
   4. Bitiş ölçütü: ilk sürüm ne zaman "tamam" sayılır
   5. Kısıtlar: platform, sürüm, lisans, performans, gizlilik
   6. Çalışma biçimi: dal stratejisi (`develop-master`, `trunk`, `gitflow`), profil (lite yeterli mi, tam doküman ve ekip mi), doküman sitesi
   7. Bellek: mem0 yoksa önermekle yetin; kurulum kullanıcının işidir
   8. Ekip ve skill: tekrar edecek iş, rol ya da alan bilgisi (ör. "her sürümde changelog", "veritabanı göçü")
3. Cevap gelmeyen maddeyi uydurma: `[?]` ile `CONTEXT.md` → Açık sorular'a yaz, gerisiyle devam et.
4. **Kaydet:**
   - `CONTEXT.md` içine `## Proje tarifi` bölümü: Amaç, Alan, Kullanıcı, Bitiş ölçütü, Kısıtlar; "Sıradaki adım" satırını ilk işle güncelle.
   - `agent.config.json` → `brief`: `{ "goal", "domain", "done": [...], "constraints": [...], "recordedAt": "YYYY-MM-DD" }`. Dal stratejisi değiştiyse `branchStrategy`.
   - `AGENTS.md` proje bölümüne (Keel işaretlerinin dışı) bir satır amaç ve projeye özel kurallar.
   - `README.md` başındaki `> Amaç:` satırı (yoksa başlığın altına ekle): bir iki cümle amaç ve kullanıcı; kurulum kalıbı metni kalmasın.
5. **Stack ve skill:** stack kayıtlıdan farklıysa `agent.config.json` → `stack`, `.agents/project-workflow.json` → `stack` ve `AGENTS.md` proje bölümündeki Stack satırını birlikte güncelle. Stack paketlerini `node scripts/keel.mjs packs` ile gözden geçir; cevaplarda yeni dil ya da teknoloji çıktıysa `packs --add <paket>`, istenmeyen için `packs --remove <paket>`, sonra `node scripts/keel.mjs upgrade` skill'leri yazar. `open` raporundaki `Skill:` satırını oku; Keel paketinde olmayan alan bilgisi ya da madde 8'de tekrar eden iş çıktıysa `skill-uretici` ile üret.
5a. **Yetenek kurulumu:** `node scripts/keel.mjs capability list` alanları ve kanıtları gösterir; ihtiyacı tariften ve koddan kendin çıkar, her alanı `node scripts/keel.mjs capability decide <alan> --value "<ad | yok>" --why "<gerekçe>" --by agent` ile yaz. Kaynak sırası: proje → Keel → makine → projede üretim → resmî → topluluk; üstteki yetiyorsa alta geçme. Kullanıcıya yalnız şunları sor, tek mesajda ve önerinle: dış kaynaktan kurulum, yetki ya da hesap isteyen, ücretli ya da geri alınması zor olan. Onaylanan dış kaynağı `capability add <alan> <ad> --source resmi|topluluk --url --version --license --why --by user` ile yaz; içeriğini okumadan kurma, sabit sürüm kullan. İş ilerledikçe `yeni kanıt` çıkan ya da senin fark ettiğin alanda kararı aynı komutla yenile. Yapılandırmanın dosya yeri aracın adaptöründedir (`.agents/adapters/`).
6. Doğrula: `node scripts/keel.mjs capability check` 0; `keel session open` artık `Proje tarifi: eksik` demez; `node scripts/keel.mjs verify` 0 FAIL.
7. Commit (`checkpoint-commit`): `docs: record project brief`. Kullanıcıya iki satırda özetle: neyi algıladın, neyi kaydettin.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- `CONTEXT.md` → `## Proje tarifi`, `agent.config.json` → `brief`, `AGENTS.md` proje satırı, `README.md` amaç satırı
- Gerekirse stack hizası ve yeni proje skill'leri
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Algılanabilen hiçbir şey sorulmadı
- [ ] Sorular tek mesajdaydı; cevapsız madde `[?]` olarak açık sorularda
- [ ] Dört yere kaydedildi (CONTEXT, künye, AGENTS, README); `open` tarifi eksik demiyor
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Kullanıcıya soru yağdırmak ya da her cevaptan sonra yeni soru turu açmak
- Cevabı tahmin edip "kaydettim" demek
- Keel'in bölümüne (`keel:begin`…`keel:end`) proje bilgisi yazmak
<!-- @end -->

## 7. Referanslar
<!-- @id:REFS @required:false -->
- `skills/skill-uretici/SKILL.md`, `skills/dal-stratejisi/SKILL.md`, `skills/uyum-denetimi/SKILL.md`
<!-- @end -->
