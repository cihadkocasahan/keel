---
name: delphi-core
description: "Delphi (Object Pascal, VCL/FMX) kodu yazar ve inceler: dosya kodlaması ve CRLF koruma, DFM/PAS eşleşmesi, try/finally ile kaynak yönetimi, msbuild/dcc derlemesi ve DUnitX testi. Delphi biriminde, formunda veya projesinde değişiklik yapılırken kullanılır."
metadata:
  version: 0.1.1
  updated: 2026-12-17
  based_on: "Awesome-Delphi-AI (cihadkocasahan) — Legacy Workflows, AST/DFM, Testing bölümleri"
---

# Delphi Core — eski kodu bozmadan değiştirmek

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- `.pas`, `.dfm`/`.fmx`, `.dpr`, `.dproj` dosyası değiştirilirken
- Delphi derleme hatası çözülürken ya da birim refactor edilirken
- Delphi PR'ı incelenirken
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Delphi sürümü (Delphi 7–2007 ANSI, 2009+ Unicode) ve hedef platform (Win32/Win64, FMX)
- Dosya kodlaması: ANSI kod sayfası (Türkçe için çoğunlukla cp1254) mı, UTF-8 BOM'lu mu; satır sonu CRLF
- Derleme yolu: `msbuild <proje>.dproj /p:Config=Release` ya da `dcc32`/`dcc64`; test projesi (DUnitX/DUnit)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Düzenlemeden önce kodlamayı tespit et ve koru: ANSI dosyayı UTF-8'e çevirerek kaydetme, CRLF'yi LF yapma. Araç kodlamayı bozuyorsa önce bir köprü kullan (aşağıda Kaynaklar).
2. Form değişikliğinde `.pas` ile `.dfm`/`.fmx` birlikte değişir: olay işleyicisi adı ve bileşen adı iki dosyada aynı kalmalı; `.dfm` metin biçiminde değilse ikiliyi elle düzenleme.
3. Nesne yaşam döngüsü: oluşturduğun her nesneyi `try ... finally Obj.Free; end;` ile serbest bırak; sahibi (`Owner`) olan bileşeni ayrıca serbest bırakma.
4. Hata: `except on E: Exception do` ile yalnız bildiğin hatayı yakala; boş `except` yazma, gerekiyorsa `raise` ile yeniden fırlat.
5. Unicode sürümlerde `string`/`Char` UTF-16'dır; dosya ve ağ G/Ç için `TEncoding` açık ver (`TEncoding.UTF8`, `TEncoding.GetEncoding(1254)`).
6. Derle ve test et: projenin msbuild/dcc komutu uyarısız, DUnitX test projesi yeşil. Arayüz değiştiyse elle ya da GUI otomasyonuyla ekranı doğrula.
7. Dağıtım derlemesi: Release yapılandırması ve boyut kararları (`release-boyut` skill'i).
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Kodlaması ve satır sonu korunmuş `.pas`/`.dfm` değişiklikleri
- Uyarısız derleme ve yeşil test çıktısı
- Kodlama veya form değişikliği için kısa not
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Dosya kodlaması ve CRLF değişmedi (diff'te tüm satırlar değişmiş görünmüyor)
- [ ] Her `Create` için `Free` (ya da sahip) var
- [ ] Boş `except` yok
- [ ] `.pas` ve `.dfm` adları eşleşiyor
- [ ] Derleme uyarısız, testler yeşil
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- ANSI birimi UTF-8 olarak kaydedip Türkçe karakterleri bozmak
- `with` bloğu eklemek (kapsam belirsizleşir)
- Global değişken ve form örneği (`Form1`) üzerinden iş mantığı
- `.dproj` ve `.res` dosyalarını gereksiz yere commitlemek ya da elle bozmak
<!-- @end -->

## 7. Kaynaklar
<!-- @id:SOURCES @required:false -->
Liste: Awesome-Delphi-AI — https://github.com/cihadkocasahan/Awesome-Delphi-AI (araçları kurmadan önce kullanıcıya sor).
1. Kodlama köprüleri: mcp-file-tools (ANSI/Windows-1252/UTF-8 dosyayı ajan için güvenle düzenler), claude-delphi (cp1254, CRLF, DFM korumalı Claude Code hook'ları), EncodingFixTool (karışık kodlamayı UTF-8 BOM + CRLF'ye çevirir).
2. Analiz: StaticCodeAnalyser (Delphi/FPC için 200+ AST/DFM denetimi, SARIF çıktısı), DelphiAST, delphi-forms-parser (VCL/FMX form dosyası için AST).
3. Kod zekâsı: delphi-lookup (sembol indeksi ve LSP), DelphiLSP tabanlı editör eklentileri.
4. Test: Autopilot for Delphi (çalışan VCL/FMX formunu MCP veya DUnitX ile sürer).
5. Skill ve kural setleri: delphi-ai-skills (Daniele Teti), delphi-dev (Delphi stil rehberi, SOLID), Claude-Tools-for-Delphi, delphi-legacy-skills.
<!-- @end -->
