---
name: swift-ios
description: "iOS için Swift kodu yazar ve inceler: uygulama uzantıları (ör. mesaj filtresi) ve paylaşılan App Group, Info.plist ve yetkiler, async/await ile eşzamanlılık, XCTest ve xcodebuild test kapısı. iOS yerel katmanı, uzantı ya da Flutter platform kanalının Swift tarafı yazılırken veya incelenirken kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-12-16
  based_on: "(kök skill)"
---

# Swift iOS — uzantı sınırları, yetki ve test kapısı

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- iOS uygulama uzantısı (Message Filter, Share, Widget …) yazılırken
- Flutter platform kanalının Swift tarafı değişirken
- Info.plist anahtarı, yetki (entitlement) ya da App Group değişirken
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `ios/Runner.xcodeproj` (hedefler, dağıtım hedefi), `Info.plist`, `.entitlements`
- Uzantının bellek ve süre sınırları, ağ erişimi kuralları
- Dart tarafındaki kanal sözleşmesi (Flutter projesinde)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Uzantıyı ayrı hedef olarak kur; uygulama ile veriyi yalnız App Group kapsayıcısı üzerinden paylaş.
2. Uzantının sınırına uy: hafif bellek, kısa süre, kullanıcı verisini cihazdan çıkarmama.
3. Saf mantığı (sınıflandırma, ayrıştırma) uzantıdan bağımsız bir modülde tut; XCTest ile test et.
4. Eşzamanlılık `async/await` ve `@MainActor` ile; arayüz güncellemesi ana aktörde.
5. Kanal tarafında hata ve tip dönüşümünü sınırda yap; Dart sözleşmesiyle aynı commit'te değiştir.
6. Kapılar: `xcodebuild test -scheme <şema> -destination 'platform=iOS Simulator,name=<cihaz>'` yeşil; Windows makinede iOS derlemesi yapılamaz, bunu risk olarak yaz.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Değişen Swift dosyaları, plist ve yetki farkı
- XCTest çıktısı ya da derlenemediyse gerekçesi
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Uzantı ile uygulama yalnız App Group üzerinden konuşuyor
- [ ] Yeni yetki ve plist anahtarı gerekçeli
- [ ] Saf mantık XCTest ile test edildi
- [ ] Kanal sözleşmesi Dart tarafıyla aynı
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Uzantıdan ağ üzerinden kullanıcı verisi göndermek
- Zorla açma (`!`) ile çökmeye açık kod
- Ana iş parçacığını bloklayan senkron G/Ç
<!-- @end -->
