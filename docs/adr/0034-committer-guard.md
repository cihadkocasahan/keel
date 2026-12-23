<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0034 — Committer guard: ajanlar kullanıcı kimliğiyle commit atar

- **Tarih:** 2026-12-22
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Birden çok ajan (Claude Code, Codex, Devin, Kiro, Antigravity) aynı depolarda çalışıyor. İki kaynaklı sorun görüldü:

- **Yanlış author:** Ajanın çalıştığı makinede `git config user.name/user.email` ajan adına ayarlıysa (ya da init'in `agent-kit` yedeğine düşerse) commit'ler ajan adıyla yazılır; tarih kimin işi olduğunu kaybeder. `init`/`init-full` bootstrap commit'i her zaman `-c user.name=agent-kit` ile atıyordu.
- **Yanlış imza:** Ajanlar commit mesajına `Generated with …` / `Co-Authored-By: <ajan>` ekleyebiliyor; kitin kendi kapıları (checkpoint, commit-msg) bunu denetlemiyordu.

Kullanıcının istediği: ajanlar commit atarken kendi isimlerini kullanmasın; kullanıcı kimliği **en başta bir kez sorulup kaydedilsin** ve keel ile tüm ürün projelerinde aynı varsayılan geçerli olsun.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Commit kimliği üç katmanda korunur; kaynak tek yerde, makine yapılandırmasıdır.

1. **Kayıt (tek soru):** `node scripts/kit.mjs committer --name "<ad>" --email "<eposta>"` kimliği `%APPDATA%\keel\config.json` (diğer platformlarda `$XDG_CONFIG_HOME/keel/config.json`; `KEEL_KIT_CONFIG` ile değişir) → `committer` alanına yazar. Kurulum yapılandırmasıyla aynı dosya olduğundan `install`/`uninstall` onu doğal olarak kapsar; `committer --clear` siler. Depoya hiçbir kimlik dosyası yazılmaz — `.git/config` zaten commit'lerde görünen bilgiyi taşır.
2. **Çözüm sırası:** Etkin kimlik `GIT_AUTHOR_*`/`GIT_COMMITTER_*` env → depo yerel config → genel git config. `resolveCommitter` düzeltme için makine kaydını, yoksa ajan olmayan genel git kimliğini kullanır. Ajan deseni (`committer.mjs` → `isAgentIdentity`) `agent-kit`, `devin`, `claude`, `codex`, `copilot`, `[bot]`, `@localhost` gibi bilinen ajan/araç adlarını yakalar; şüpheli gerçek isim riski `KEEL_ALLOW_AGENT_COMMITTER=1` acil geçişiyle dengelenir.
3. **Kapılar:**
   - `checkpoint`: commit'ten hemen önce `guardCommitter` — ajan/eksik kimlik makine kaydıyla depo yerel config'ine yazılır (kendini onarır); kayıt da yoksa commit durur ve `kit.mjs committer --name --email` komutunu gösterir. `--dry-run` yazmaz.
   - `.githooks/pre-commit` (projelere payload ile zaten taşınıyor): `kit.mjs committer --check` — düz `git commit` dahil her yolu kapsar; gerekiyorsa düzeltir, olmazsa durdurur. Node yoksa ya da eski kit kopyasında komut yoksa atlanır.
   - `verify` → R37 (WARN): etkin kimlik ajan adı taşıyorsa uyarır; eksik kimlik sayılmaz (CI'da `user.name` olmayabilir, git zaten hata verir).
   - `open` raporu `Committer:` satırı gösterir; `session-openup` ajan/eksik görünce kullanıcıya bir kez sorar.
   - `.githooks/commit-msg`: `Co-Authored-By:`/`Generated with`/`Signed-off-by:` trailer'ında ajan adı → commit'i durdurur (kullanıcı kararı 2026-12-22; başlangıçta uyarı-only idi).
4. **Bootstrap:** `init`/`init-full` ilk commit'i `committerForBootstrap` ile atar: etkin kimlik uygunsa dokunmaz; değilse makine/genel kimliği depo yerel config'ine yazıp normal commit atar; hiçbir kimlik yoksa `agent-kit` son çare kalır ve hook'a `KEEL_ALLOW_AGENT_COMMITTER=1` ile izin verir.
5. **Kapsam dışı:** `session-remote`'un `refs/kit/sessions` kayıt commit'leri kit içi tesisatdır (dal geçmişine girmez), `agent-kit` yedeği korunur.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **Kimliği depoda `.agents/` altında dosyayla saklamak:** Her projede kopyalanır ve commit'lenir; kişisel e-posta tüm depolara ve muhtemel fork'lara yayılırdı. Makine yapılandırması aynı etkiyi verir, sızıntı yüzeyi sıfır.
- **Yalnız kural metni (AGENTS.md'de "kendi adınla commit atma"):** Ajanın git config'ine ve hook'lara erişimi olan davranışı metinle denetlemek güvenilmez; kapı olmayan kural atlanır.
- **`git commit`'e her seferinde `-c user.name=…` geçirmek:** Yalnız checkpoint'i kapsar; düz `git commit`, merge, rebase, `git am` açıkta kalır. Yerel config yazmak tüm git yollarını tek seferde düzeltir.
- **Global git config'i doğrudan değiştirmek:** Kullanıcının global kimliğine dokunmak başka repoları da etkiler; depo yerel config daha dar ve geri alınabilirdir.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Olumlu: Commit sahibi her depoda ve her ajan oturumunda aynıdır; kimlik bir kez sorulur, makine geneli tüm projelere uygulanır; düz `git commit` dahil ajan kimliği kapalı.
- Olumsuz: `committer --check` her pre-commit'te 2–3 `git config` çağrısı yapar (ihmal edilebilir). `Devin` gibi gerçek bir insan adıyla başlayan yazar desene takılabilir; `KEEL_ALLOW_AGENT_COMMITTER=1` ile geçilir. Makine kaydı olmayan makinelerde ilk checkpoint açık hata verir (çözüm komutu mesajdadır).
- Geriye uyum: Eski kit kopyalarında `committer` komutu yoksa hook denetimi atlar; `upgrade` ile gelir. `agent.config.json`'a dokunulmaz; mevcut depolar ilk checkpoint/pre-commit'te kendini onarır.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
ADR-0015, ADR-0016, ADR-0021, ADR-0027
<!-- @end -->

## Ek (2026-12-23): kayıtlı kimlikten farklı insan adı

**Neden:** Bekçi yalnız ajan adını ve eksik kimliği tutuyordu. Bir araç makinenin genel git ayarını başka bir insan adıyla değiştirince commit'ler sessizce o adla atıldı.

- Makine kaydı varken commit'i atan ya da yazan kimlik kayıttan farklıysa `checkpoint` ve pre-commit **durur**. Kimlik kendiliğinden düzeltilmez: hangisinin doğru olduğunu yalnız kullanıcı bilir.
- Kayıtlı kimlikle atmak için `kit.mjs committer --apply`. Kullanıcı farklı kimliği onaylarsa `kit.mjs committer --onayla --by <kullanıcı>`; onay yalnız o depo ve o kimlik için geçerlidir, deponun yerel git ayarında durur (`keel.committerApproved`), depoya girmez.
- Başkasının commit'ini amend, cherry-pick, rebase ya da merge etmek yazar farkı sayılmaz.
- `init` yeni depoya kayıtlı kimliği yazar; açılış raporundaki `Committer:` satırı farkı gösterir.
- **Sınır:** Makine kaydı yoksa karşılaştıracak şey yoktur; git ayarındaki insan adı geçer. `--no-verify` pre-commit'i atlar.

## Ek 2 (2026-12-23): birleştirme, geri alma ve kaydın değişmesi

Bağımsız inceleme iki açık buldu: `git merge` pre-commit'i, `git revert` hiçbir kimlik hook'unu çalıştırmıyor. Birleştirmede kimlik `commit-msg` içinde de ölçülür. Geri alma ve `--no-verify` kapanışta yakalanır: bu makinede atılmış (reflog) ve kayıtlı kimliği taşımayan commit kapanışı durdurur; çekilen ekip commit'leri sayılmaz. Var olan makine kaydını değiştirmek ya da silmek `--by <kullanıcı>` ister.

Sınır: `--by` adını kimin yazdığını kod bilemez; reflog'u silinen depoda geçmiş işlem görülmez.

**Ek 3 (2026-12-23):** Denetim bütün dalların reflog'una ve yazar adına da bakar. `--onayla` yalnız etkin kimliği onaylar; kapanışın durdurduğu eski commit'in sahibi adıyla onaylanır (`--onayla "Ad <eposta>"`), kapanış bu adları yazar. Rebase ve ileri sarmayla gelen ekip commit'i yabancı sayılmaz. Silinen dalın reflog'u kalmaz; orada atılan commit görülmeyebilir.
