---
name: shell-bash
description: "Bash/POSIX kabuk betiği yazar ve inceler: set -euo pipefail, tırnaklanmış değişkenler, güvenli geçici dosya, taşınabilirlik ve shellcheck kapısı. Kurulum, derleme, CI veya bakım betiği yazılırken ya da incelenirken kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-12-12
  based_on: "(kök skill)"
---

# Shell (Bash) — güvenli betik

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- `.sh` betiği, CI adımı ya da Makefile tarifi yazılırken
- Kabuk betiği hata verdiğinde ya da incelenirken
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Hedef kabuk (bash mı, POSIX `sh` mı) ve işletim sistemleri (Linux, macOS, Git Bash)
- Betiğin girdileri (argüman, ortam değişkeni) ve dokunduğu yollar
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. İlk satırlar: `#!/usr/bin/env bash` ve `set -euo pipefail` (POSIX `sh` için `set -eu`).
2. Her değişkeni tırnakla (`"$dosya"`); dizi için `"${dizi[@]}"`.
3. Geçici dosya `mktemp` ile, temizlik `trap 'rm -rf "$tmp"' EXIT` ile.
4. Argümanı doğrula, kullanım satırını yaz; hata mesajı stderr'e (`>&2`) ve sıfırdan farklı çıkış kodu.
5. Silme ve taşıma komutlarında değişkenin boş olmadığını denetle (`: "${hedef:?boş olamaz}"`).
6. `shellcheck` çalıştır (kuruluysa); betiği temiz bir ortamda bir kez dene.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Çalıştırılabilir (`chmod +x`) betik
- Temiz shellcheck çıktısı
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] `set -euo pipefail` var
- [ ] Değişkenler tırnaklı
- [ ] `rm -rf` boş değişkenle çalışamaz
- [ ] Sır komut satırına ya da loga basılmıyor
- [ ] shellcheck temiz
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- `curl … | sh` ile doğrulamadan uzak betik çalıştırmak
- `ls` çıktısını döngüde ayrıştırmak (glob kullan)
- `eval` ile kullanıcı girdisi çalıştırmak
- macOS'ta olmayan GNU bayrağına (`sed -i` farkı) güvenmek
<!-- @end -->
