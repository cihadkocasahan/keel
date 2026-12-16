---
name: javascript-core
description: "JavaScript ve Node kodu yazar ve inceler: ES modülleri, async/await hata yönetimi, bağımlılık ve kilit dosyası düzeni, node --test veya projenin test aracı. JS modülü, Node betiği ya da CLI yazılırken veya incelenirken kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-12-12
  based_on: "(kök skill)"
---

# JavaScript Core — modern JS ve Node

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- `.js`/`.mjs`/`.cjs` dosyası yazılırken veya incelenirken
- Node betiği, CLI ya da küçük servis yazılırken
- Bağımlılık eklenirken veya güncellenirken
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `package.json` (`type`, `engines`, betikler) ve kilit dosyası (`package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`)
- Hedef çalışma ortamı: Node sürümü ya da tarayıcı
- Projenin test ve lint araçları
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Modül biçimine uy: `type: module` ise `import`/`export`; CommonJS projeye ESM karıştırma.
2. Async kodu `async/await` ile yaz; her hatayı ya yakala ya da çağırana bilinçli olarak bırak. Ana giriş noktasında yakalanmamış hata süreci sıfırdan farklı kodla bitirsin.
3. Dosya yolunu `node:path` ve `import.meta.url` (ESM) ile kur; çalışma dizinine güvenme.
4. Bağımlılığı projenin paket yöneticisiyle ekle ve kilit dosyasını commitle; küçük iş için standart kütüphaneyi (`node:fs`, `node:test`) tercih et.
5. Test: projede araç yoksa `node --test`; varsa onun betiği (`npm test`).
6. Lint/format betiği varsa çalıştır; yoksa mevcut kod biçimini koru.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Değişen JS dosyaları ve testleri
- Güncel `package.json` ve kilit dosyası
- Yeşil test ve lint çıktısı
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] `==` yerine `===`; `var` yok
- [ ] Yakalanmamış Promise ve sessizce yutulan `catch` yok
- [ ] Kullanıcı girdisi `eval`, `Function` ya da kabuk komutuna (`exec`) eklenmiyor
- [ ] Kilit dosyası güncel ve commitli
- [ ] Testler yeşil
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- `npm install` ile kilit dosyasını gereksiz yere yeniden yazmak (CI'da `npm ci`)
- Paket ekleyip `postinstall` betiğini okumadan güvenmek
- Global durum ve modül yüklenirken yan etki
- `node_modules` içini elle düzenlemek
<!-- @end -->
