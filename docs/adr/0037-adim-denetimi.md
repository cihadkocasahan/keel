<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0037 — Adım ve seçim denetimi: atlanan adım görünür, zorunlu olan durdurur

- **Tarih:** 2026-12-23
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Kullanıcı her adımın ve seçimin gerçekten uygulanıp uygulanmadığını sordu. 2026-12-23'te 18 projede ölçüldü: 12'sinin künyesinde `sdlc.enforce` hiç yazılı değildi, yani kapılar çalışmıyordu. Talimata bağlanması gereken iş commit'lerinin çoğu bağlanmamıştı (bir projede 102/108, bir başkasında 37/45). Hiçbir projede mod seçimi kayıtlı değildi; kit algıladığını sessizce kullanıyordu. Dal kapısı yalnız checkpoint'teydi, düz `git commit` geçiyordu. `session end --merge` açık talimat denetimini atlıyordu. Test koşulduğunu ölçen kapı yoktu.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
`kit.mjs adim` bütün adımları ve seçim kırılımlarını tek listede verir; her adımın düzeyi yazılıdır: kapı, uyarı ya da beyan. Kapılar `sdlc.enforce: true` iken çalışır.

- **checkpoint:** son 24 saatte açılış raporu; her commit'te talimat bağı (tek açık talimat kendiliğinden bağlanır, küçük iş `--trivial`); feat, fix, refactor ve perf'te seçilen koddan yeni ve yeşil test kanıtı (`adim kos -- <komut>` ya da gerekçeli `--no-tests`).
- **commit-msg hook'u:** aynı talimat ve dal kuralı düz `git commit` için.
- **Kapanış ve sürüm:** `session end`, `--merge`, `context close` ve milestone; talimatsız iş, kapıyı atlamış commit, doldurulmamış özet, bağlı olmayan hook ve eksik seçim varsa durur.
- **Seçimler:** kapılar, dal stratejisi, profil, mod (paket, rol, kapı ve doküman kırılımlarıyla), paketler ve skill'leri, tarif, keşif soruları. Her biri için kimin seçtiği künyede `secimler` alanına yazılır (`adim onayla --by user|agent`); değer sonradan değişirse onay düşer. Ajanın seçtiği geçer ama kullanıcıya sunulacak diye görünür.

0.48.0 göçü kapısı yazılı olmayan projede kapıları açar; kullanıcının `false` seçimine dokunmaz.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **Kuralları skill metninde güçlendirmek:** metin zaten vardı ve atlandı.
- **Seçim eksikken her commit'i durdurmak:** geri alınabilir işi de kilitler. Eksik açılışta görünür, teslimde durdurur.
- **Oturum kaydını her commit'te zorunlu kılmak:** tek ajanlı işte ortak dosyaların (CHANGELOG, CONTEXT) commit'ini engeller; uyarı olarak kaldı.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Olumlu: atlanan adım ya durdurur ya da listede görünür; hangi adımın kodla zorlanamadığı açıkça yazılıdır.
- Olumsuz: her commit için talimat ya da gerekçe gerekir; yükseltilen projede ilk kapanışta seçimlerin onaylanması istenir.
- Sınır: ajanın sözü doğru anladığını, kullanıcıya gerçekten sorduğunu ve koşulan testin yeterli olduğunu kod ölçemez. `--allow-open`, `--trivial` ve `--no-tests` geçiştirmeye açıktır, ama iz bırakır. Kapı `git commit --no-verify` ile atlanabilir; atlanan commit kapanışta yakalanır.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
(bağ yok — kimlikleri virgülle yaz: iş Q-…, sprint SPR-…, karar ADR-…, spec SPEC-…, plan PLAN-…, hikâye STORY-…)
<!-- @end -->
