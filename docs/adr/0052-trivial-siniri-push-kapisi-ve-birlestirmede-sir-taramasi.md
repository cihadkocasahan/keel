<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0052 — Trivial sınırı, push kapısı ve birleştirmede sır taraması

- **Tarih:** 2026-12-24
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Üç kural yalnız yazıdaydı ya da delikti. `Trivial` istisnası her büyüklükte kodu talimatsız ve test kanıtsız geçiriyordu. R11'in push öncesi ayrışma kontrolünü hiçbir kod yapmıyordu. Sır taraması pre-commit'teydi; `git merge` yalnız commit-msg'i, `cherry-pick` ve `rebase` ise çakışma yoksa hiçbir commit hook'unu çalıştırmıyor.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Üç kapı eklenir; kod `scripts/lib/guvence.mjs` ve `scripts/lib/gizli.mjs` içindedir.

- **Trivial:** en çok 100 kod satırı (eklenen + silinen). Test, belge ve kitin kendi dosyaları sayılmaz; CSS ve HTML yalnız kod klasöründe sayılır. Kod dosyasının ad değişikliği satır saymaz. Talimatsız geçen kit bakım commit'lerinde de aynı sınır eklenen satırlara uygulanır; ölçülemeyen değişiklik geçmez. checkpoint ve commit-msg ölçer. Sınırın dayanağı: istisnanın Keel ile çalışan projelerdeki 31 kullanımının hepsi 100 satırın altında.
- **Push:** `.githooks/pre-push` uzakta bizde olmayan commit varken ortak dalı göndermez, silmez. Ortak dal: stratejinin dalları ve `main`. Kişisel dalda force serbesttir.
- **Sır:** birleştirmede commit-msg, gönderimde pre-push tarar. Pre-push o uzak depoda olmayan her commit'in kendi farkını okur; başka uzak depoya gitmiş olması sayılmaz. Yerel izleme kaydına güvenmez (adres değişmiş olabilir): yeni dalda ve bulgu çıkınca `git ls-remote` ile deponun kendisine sorar. Commit göstermeyen etiket geçmez.
- Projenin kendi push adımı `.githooks/pre-push.local` dosyasında çalışır; kit ona dokunmaz.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **Trivial'i kod işinde yasaklamak:** gerçek küçük düzeltmeyi de kayda zorlar.
- **Hook içinde `git fetch`:** her push'u yavaşlatır ve ağ ister; git uzaktaki commit kimliğini zaten verir.
- **Her dalda force'u durdurmak:** rebase edilen kişisel dalı kilitler.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Olumlu: R11 ve sır kuralı `git push` anında ölçülür, `cherry-pick` ve `rebase` de kapsanır.
- Olumsuz: yeni bir uzak depoya ilk gönderim bütün geçmişi okur; eski örnek anahtar orada durur, kullanıcı onayıyla `--no-verify` gerekir.
- Sınır: `--no-verify` ve hook'u bağlı olmayan klon kapıyı atlar. Yalnız gönderilen uzak depo denetlenir, öbürlerinin ayrışması ölçülmez. Commit ve etiket mesajındaki anahtar aranmaz.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
- Q-045, Q-046, Q-049, ADR-0034, ADR-0037, ADR-0041, ADR-0046
<!-- @end -->
