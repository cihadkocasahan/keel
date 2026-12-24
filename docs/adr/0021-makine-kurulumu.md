<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs fill adr --out docs/adr/NNNN-slug.md -->
# ADR 0021 — Makine kurulumu: kit klasörü kaydı, araçlara global skill, npm paketi

- **Tarih:** 2026-12-12
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Boş bir bilgisayara çekilen kiti ajan araçlarına tanıtmak yalnız Windows'ta `install.ps1` ve `install-global-bootstrap.ps1` ile yapılıyordu: `project-bootstrap` skill'i bulunan klasörlere kopyalanıyor, kit klasörü hiçbir yere kaydedilmiyordu. Projeler kiti künyedeki `sourceKit`, `AGENT_KIT_DIR` ya da `~/.agent-env-setup` ile arıyor; kit başka yerdeyse ya da proje başka bilgisayara taşındıysa `open` 'kit klasörü bilinmiyor' diyordu. Kullanıcı araç seçerek (`--claude --codex`) kurmak, kiti global kaydetmek ve npm paketi olarak dağıtabilmek istedi.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
`node scripts/kit.mjs install` (`scripts/lib/install.mjs`) makine kurulumunun tek girişidir. Kit klasörünü iki yere kaydeder: kullanıcı yapılandırması (Windows `%APPDATA%\agent-env-setup\config.json`, diğerleri `$XDG_CONFIG_HOME/agent-env-setup/config.json`, `AGENT_KIT_CONFIG` ile değişir) ve `AGENT_KIT_DIR` (Windows kullanıcı ortamı `setx`; Linux/macOS `~/.profile`, varsa `~/.bashrc` ve `~/.zshrc` içinde işaretli blok). Araç başına bayrak (`--claude --codex --kiro --antigravity`, `--all`); bayrak yoksa kullanıcı dizini ya da PATH'teki komutla algılanan araçlar, `~/.agents/skills` her zaman. Global skill'ler `project-bootstrap` ve yeni `kit-kurulum`; kit içi komutlar kurulu kitin mutlak yoluna yazılır. Linux/macOS'ta `~/.local/bin/kit` kısayolu. Tekrar çalıştırmak güvenlidir; `uninstall` kurulan her şeyi geri alır, kit klasörüne dokunmaz. `findKit` ve `verify` R25 yapılandırmayı da okur. `install.sh` (curl) ve `install.ps1` (irm) yalnız kiti klonlar ya da günceller ve `install`'a devreder; `install-global-bootstrap.ps1` ince sarmalayıcıdır. Depo npm paketine hazırdır: `package.json` adı `agent-env-setup`, `bin` `kit` ve `agent-env-setup`, `files` listesi, kurulumda kendiliğinden çalışan betik yok. npx önbelleğinden çalışan kit kalıcı klasöre kopyalanır; yeni sürüm eski kopyanın yerine geçer, git klonuna dokunulmaz. Yayımlamak (`npm publish`) kullanıcının işidir.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- Yalnız `AGENT_KIT_DIR`: Windows'ta yeni terminale kadar görünmez, kabuk profili olmayan araçlar okuyamaz; dosya her araçtan okunur.
- Skill'leri sembolik bağla kurmak: Windows'ta yönetici izni ya da geliştirici modu ister; kopya her yerde çalışır.
- npm `postinstall` ile kurmak: paket kurulurken kullanıcı dizinine yazmak beklenmedik ve çoğu ortamda kapalıdır.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Proje kiti dört yerden bulur: `sourceKit`, `AGENT_KIT_DIR`, makine yapılandırması, `~/.agent-env-setup`.
- Gemini, Qoder, Trae, CodeBuddy dizinleri artık kurulmaz (kitin tanımadığı araçlar); `~/.agents/skills` ortak klasörü onları da besler.
- npm kopyası git geçmişi taşımaz: `adopt` eski kopyaları git geçmişinden tanıyamazsa `[manual]` yazar; geliştirme için klon önerilir.
- Ek (2026-12-24): `keel` ve `kit` komutu Windows'ta da yazılır (`.cmd` ve Git Bash için uzantısız dosya). Önce yalnız npm ile geliyordu; klondan kurulan makinede belgelerin söylediği `keel session open` çalışmıyordu. Komut `scripts/keel.mjs` üzerinden bulunulan projenin kendi kit kopyasını çalıştırır; proje dışında yalnız kurulum ve yardım geçer, çünkü `kit.mjs` kendi klasörünü hedefler ve kayıt yanlış yere giderdi. PATH değiştirilmez, eksikse söylenir; başka programın aynı adlı dosyası ezilmez ve silinmez. `keel.ps1` yazılmaz: betik izni kapalı PowerShell onu seçip reddeder; bedeli, PowerShell'de boşluksuz `&` ve `|` içeren metnin `.cmd` tarafından bölünmesidir. Yeniden kurulum makine kaydındaki commit kimliğini korur.
- `tests/install.test.mjs` kurulumu sahte HOME'da ölçer; Windows ortam yazımı testte sahte fonksiyona gider.
<!-- @end -->
