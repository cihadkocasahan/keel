---
name: arac-disiplini
description: "Bir iş için betik ya da komut yazmadan önce hangi aracın kullanılacağını belirler: önce oturumdaki MCP araçları, sonra Keel komutları, projenin kayıtlı araçları (keel.mjs toolbox), stack'in kendi aracı; yeni araç gerekirse Node. Aynı ihtiyaç için tekrar tekrar ps1/py/js yazılmasını fark edip kalıcı araca çevirir. Betik yazmadan önce, aynı işi ikinci kez yaparken ve oturum kapanışında kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-12-12
  based_on: keel-akis, ADR 0015, ADR 0023
---

# Araç Disiplini — rastgele betik yok, tekrar eden iş araca

> Orkestratör: `skills/keel-akis/SKILL.md`. Kayıt `.agents/toolbox.json` (yoksa ilk `toolbox new` ya da `toolbox add` oluşturur), komut `node scripts/keel.mjs toolbox`. Tek dil hedefi Node (ADR 0015).

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Bir dosyayı işlemek, veri dönüştürmek, dış sisteme erişmek ya da bir denetim yapmak için betik yazmadan önce
- Aynı ihtiyacı bu oturumda ya da önceki oturumlarda ikinci kez çözmek üzereyken
- Projede ps1, py, js, sh karışık betikler gördüğünde
- Oturum kapanışında (bu oturumda yazılan geçici betikler)
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Oturumun araç listesi (MCP sunucuları, bağlayıcılar)
- `node scripts/keel.mjs help` ve `node scripts/keel.mjs toolbox` çıktısı (araç sırası + kayıtlı araçlar + stack komutları)
- `node scripts/keel.mjs toolbox scan` (kayıtsız, çift dilli, karışık dilli betikler)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. **Araç sırası** (ilk uyanı kullan; atladığın basamağı bir cümleyle gerekçelendir):
   1. Oturumdaki MCP aracı ya da bağlayıcı: dış sistem (GitHub, veritabanı, tarayıcı, dosya sistemi, bilet) için betikle API çağırma.
   2. Keel komutu: `node scripts/keel.mjs help` (doğrulama, doküman, oturum, commit, sıra, sürüm…).
   3. Projenin kayıtlı aracı: `node scripts/keel.mjs toolbox` listesi; çalıştır: `toolbox run <ad> [argümanlar]`.
   4. Stack'in kendi aracı: derleme, test, lint, paket betikleri (npm scripts, cargo, go, dotnet, pytest…).
   5. Hiçbiri yoksa: tek seferlik iş için tek satır kabuk komutu. Bir dosyaya betik gerekiyorsa Node (`.mjs`) yaz.
2. **Dil:** yeni araç Node'dadır. PowerShell yalnız aynı adlı Node betiğine devreden ince Windows sarmalayıcısıdır. Python, shell ya da başka dil yalnız projenin stack'i oysa ve Node bu işi yapamıyorsa; nedenini kayıttaki açıklamaya yaz.
3. **Tekrarı fark et:** betik yazmadan önce sor: "Bunu (ya da benzerini) daha önce yazdım mı?" `toolbox` listesine, `tools/` klasörüne ve `git log --oneline -- tools scripts` geçmişine bak. Aynı ihtiyaç ikinci kez geliyorsa geçici betik yazma:
   - `node scripts/keel.mjs toolbox new <ad> --desc "<ne yapar, ne zaman>"` → `tools/<ad>.mjs` iskeleti; işi oraya yaz, argümanla genelleştir.
   - Var olan iyi bir betik zaten varsa: `node scripts/keel.mjs toolbox add <ad> --file <yol> --desc "..."`.
   - Benzer iki araç varsa birleştir; birini kayıttan çıkar (`toolbox remove <ad>`).
4. **İş bir betik değil bir prosedürse** (adımlar, kararlar, kontrol listesi) araç değil skill üret: `skill-uretici`.
5. **Kapanışta tara:** `node scripts/keel.mjs toolbox scan`. Kayıtsız betik tekrar kullanılacaksa kaydet, tek seferlikse sil; çift dilli olanı Node'da birleştir; karışık dil bulgusunu `CONTEXT.md` → açık iş olarak not et (dokunduğunda taşınır).
6. Yeni ya da değişen aracı commitle (`checkpoint-commit`); `tools/` ve `.agents/toolbox.json` projenindir, Keel yükseltmesi dokunmaz.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Kullanılan aracın adı ve basamağı (MCP / Keel / proje aracı / stack / yeni)
- Gerekirse `tools/<ad>.mjs` ve `.agents/toolbox.json` kaydı
- `toolbox scan` sonucu (0 temiz, 2 bulgu)
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Betik yazmadan önce MCP, Keel komutu ve kayıtlı araçlar denendi
- [ ] İkinci kez gelen ihtiyaç kalıcı araca çevrildi, açıklaması yazıldı
- [ ] Yeni araç Node'da; başka dil gerekçeli
- [ ] Kapanışta `toolbox scan` bulgusu kalmadı ya da not edildi
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Elde ne varsa onunla (ps1, py, js) rastgele betik yazmak
- MCP aracı ya da Keel komutu varken aynı işi betikle yapmak
- Aynı ihtiyaç için her oturumda yeni bir geçici betik yazmak
- Keel'in dosyalarını (`.agents/bin/`, Keel skill'leri) proje aracı yapmak için değiştirmek
<!-- @end -->

## 7. Referanslar
<!-- @id:REFS @required:false -->
- `skills/skill-uretici/SKILL.md` (prosedür → skill)
- `skills/uyum-denetimi/SKILL.md` (tek dil ve standart)
<!-- @end -->
