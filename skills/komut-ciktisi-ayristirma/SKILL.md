---
name: komut-ciktisi-ayristirma
description: "Yapıştırılan ya da dosya olarak verilen terminal/cmd/PowerShell çıktısını (pnputil, ipconfig, systeminfo, tasklist, netstat, wmic, driverquery, dism, ls -l, ps, df) JSON, CSV veya Markdown tablosuna çevirir; kayıtlara ayırır, süzer, özetler. Kullanıcı komut çıktısını analiz etmek, tabloya dökmek veya 'komut çıktısı', 'çıktıyı ayrıştır', 'tabloya çevir' dediğinde kullan; çıktıyı elle satır satır okumak yerine önce bu skill'i çalıştır."
metadata:
  version: 0.1.0
  updated: 2026-12-21
  based_on: "cmd-output-parser (Anthropic skill-creator çıktısı, Node'a taşındı)"
---

# Komut Çıktısı Ayrıştırma

> Şablon: `templates/skill.md` · Üretim: `scripts/kit.mjs new-skill` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)

Ham terminal çıktısını yapısal veriye çevirir. Girdi: yapıştırılmış metin, yüklenen metin dosyası ya da ekran görüntüsünden birebir alınan metin.

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Kullanıcı cmd/PowerShell/Linux komut çıktısını yapıştırdığında veya dosya verdiğinde
- `pnputil`, `ipconfig /all`, `systeminfo`, `tasklist`, `netstat -ano`, `driverquery`, `dism`, `ls -l`, `ps aux`, `df -h` gibi komut çıktısını tabloya/JSON'a çevirmek, süzmek, karşılaştırmak veya özetlemek istendiğinde
- Kullanıcı "komut çıktısı", "çıktıyı ayrıştır", "tabloya çevir", "JSON yap" dediğinde — "parse" kelimesi geçmese bile
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Ham çıktı metni (yapıştırma, `.txt` dosyası veya görüntüden transkripsiyon)
- İstenen biçim: `json` (varsayılan), `csv`, `md`; kullanıcı belirtmediyse sorulmaz, json verilir
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Metni al. Girdi görüntüyse metni birebir yaz (hizalama korunur, tablo ayrıştırması buna bağlıdır) ve geçici bir `.txt` dosyasına kaydet.
2. Ayrıştırıcıyı çalıştır (proje kökünden):
   `node skills/komut-ciktisi-ayristirma/scripts/parse-cmd-output.mjs <dosya> --format json`
   Seçenekler: `--mode auto|kv|table|csv` (varsayılan `auto`), `--format json|csv|md`, `--output DOSYA`. Dosya yerine stdin de okunur.
3. Sonucu özgün metinle karşılaştır: kayıt sayısı ve birkaç değer tutmalı. `auto` yanlış biçim seçtiyse açık `--mode` ile tekrarla.
4. Sonucu istenen biçimde ver. Küçük sonuçlar sohbette; büyükler `docs/` ya da geçici çıktı dosyasına yazılıp yolu bildirilir.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Yapısal kayıt listesi (JSON varsayılan; CSV/Markdown istenebilir)
- `stderr`'e `[mode=..., records=N]` özeti düşer; bu normaldir, hata değildir
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Kayıt sayısı ve örnek değerler özgün çıktıyla uyuşuyor
- [ ] Yanlış `auto` algılama varsa `--mode` açıkça verilmiş
- [ ] Anahtarlar çıktıdaki gibi korunmuş (yerelleştirilmiş çıktı çevrilmemiş)
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Komut çıktısını elle regex/grep ile satır satır çekmek — önce ayrıştırıcıyı çalıştır
- Anahtar adlarını çevirmek ya da "düzeltmek" (çıktı Türkçe/İngilizce karışık olabilir, olduğu gibi bırak)
- Çok satırlı tablo hücreleri olan çıktıyı zorlamak; veri kayıplıysa `/fo csv` ya da `/fo list` çıktısı iste
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
- `D:\Downloads\cmd-output-parser.skill` (Claude skill-creator çıktısı) — mantık Node'a taşındı; Python bağımlılığı ve Claude'a özgü yollar (`/mnt/skills`, `/home/user`) kaldırıldı
<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
- `scripts/parse-cmd-output.mjs` — ayrıştırıcı (kv / sabit genişlikli tablo / csv)
- Desteklenen biçimler: `Key: Value` blokları (pnputil, ipconfig, systeminfo, `driverquery /fo list`, wmic list), `====`/`----` ayraçlı ya da ayraçsız sütunlar (tasklist, netstat, `ls -l`, `ps aux`, `df -h`, lsblk), virgüllü CSV (`/fo csv`)
- Köprü satırlar (`X:\>komut`, `PS C:\>`) ve `Key:` bölüm başlıkları (Ethernet adapter ...) otomatik atlanır/ayrılır; yinelenen anahtarlar liste olur; `ipconfig` noktalı liderler temizlenir
<!-- @end -->
