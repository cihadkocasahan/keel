---
name: pascal-fpc
description: "Free Pascal ve Lazarus kodu yazar ve inceler: derleyici kipi ({$mode objfpc}{$H+}), LCL formları, lazbuild/fpc derlemesi, fpcunit testi ve Delphi ile çift derleyici uyumu. Pascal birimi, Lazarus projesi veya FPC konsol programı üzerinde çalışılırken kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-12-12
  based_on: "Awesome-Delphi-AI (cihadkocasahan) — lazarus-spec-kit, pascal-skills-faa, LSP bölümü"
---

# Pascal (FPC/Lazarus) — taşınabilir Object Pascal

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- `.pas`/`.pp`/`.lpr`/`.lpi`/`.lfm` dosyası değiştirilirken
- Lazarus/FPC derleme hatası çözülürken
- Kod hem Delphi hem FPC ile derlenecekse
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- FPC sürümü ve hedef (Windows/Linux/macOS, 32/64 bit)
- Proje dosyası (`.lpi`) ve derleme yolu: `lazbuild <proje>.lpi` ya da `fpc <program>.lpr`
- Test: fpcunit (`consoletestrunner`) projesi
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Birim başında kipi açık yaz: `{$mode objfpc}{$H+}` (Delphi uyumu gerekiyorsa `{$mode delphi}`); proje genelinde tek kip.
2. Çift derleyici kodu `{$IFDEF FPC}` … `{$ELSE}` … `{$ENDIF}` ile ayır; Delphi'ye özgü birimleri (`System.SysUtils`) FPC karşılığına (`SysUtils`) eşle.
3. Kaynak yönetimi: `try ... finally Obj.Free; end;`; LCL bileşeninde sahip (`Owner`) varsa ayrıca serbest bırakma.
4. Dosya kodlaması: Lazarus kaynakları UTF-8 (BOM'suz) varsayar; LCL dizeleri UTF-8'dir, Windows API'ye geçerken dönüştür.
5. `.lfm` ile `.pas` birlikte değişir; bileşen ve olay adları eşleşmeli.
6. Derle ve test et: `lazbuild` uyarısız, fpcunit çıktısı yeşil.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Derlenen birimler ve form dosyaları
- Yeşil fpcunit çıktısı
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Her birimde derleyici kipi var
- [ ] Çift derleyici farkları `IFDEF` ile ayrık
- [ ] Her `Create` için `Free` (ya da sahip) var
- [ ] `lazbuild`/`fpc` uyarısız
- [ ] Testler yeşil
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Kipi birimden birime değiştirmek
- Delphi'ye özgü sözdizimini (ör. satır içi `var`) FPC kipinde kullanmak
- Boş `except` ile hatayı yutmak
- Üretilmiş `lib/` ve `backup/` klasörlerini commitlemek
<!-- @end -->

## 7. Kaynaklar
<!-- @id:SOURCES @required:false -->
Liste: Awesome-Delphi-AI — https://github.com/cihadkocasahan/Awesome-Delphi-AI (araçları kurmadan önce kullanıcıya sor).
1. lazarus-spec-kit — FreePascal/Lazarus için kural, skill ve steering seti.
2. pascal-skills-faa — Delphi/Lazarus çift derleyici akışı için Claude Code skill'leri.
3. pascal-language-server (genericptr) — FPC için LSP; ajan ve editör kod zekâsı.
4. StaticCodeAnalyser — Delphi ve Free Pascal için AST/DFM denetimi.
<!-- @end -->
