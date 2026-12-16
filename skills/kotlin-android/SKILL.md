---
name: kotlin-android
description: "Android için Kotlin kodu yazar ve inceler: manifest izinleri ve bileşenleri, BroadcastReceiver/Service ömrü, coroutine ile arka plan işi, Gradle yapılandırması, JUnit birim testleri ve testDebugUnitTest kapısı. Android yerel katmanı, Flutter eklentisi ya da platform kanalının Kotlin tarafı yazılırken veya incelenirken kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-12-16
  based_on: "(kök skill)"
---

# Kotlin Android — izin, ömür ve test kapısı

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Android yerel kodu (Activity, Receiver, Service, ContentProvider) yazılırken
- Flutter platform kanalının Kotlin tarafı değişirken
- Manifest izni, varsayılan uygulama rolü ya da Gradle ayarı değişirken
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `android/app/build.gradle(.kts)` (minSdk, targetSdk, bağımlılıklar) ve `AndroidManifest.xml`
- Hedef Android sürümlerinin izin ve arka plan kısıtları
- Dart tarafındaki kanal sözleşmesi (Flutter projesinde)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Her izni gerekçesiyle ekle; çalışma zamanı izni isteyen akışı ve reddedilme durumunu tasarla.
2. Bileşen ömrüne uy: Receiver kısa sürer (uzun iş `goAsync` ya da WorkManager), Service ön plan kuralına uyar.
3. Arka plan işi coroutine ile; ana iş parçacığında disk ve ağ yok. Kapsamı (`lifecycleScope`, `viewModelScope`) bileşene bağla.
4. Saf mantığı Android sınıflarından ayır (sınıflandırma, ayrıştırma); JUnit ile cihazsız test edilebilsin.
5. Kanal tarafında hata kodunu Dart'la eşle; null ve tip dönüşümünü sınırda yap.
6. Kapılar: `./gradlew :app:testDebugUnitTest` yeşil, `./gradlew lint` yeni uyarı yok; Windows'ta kilit sorunu için `--rerun-tasks` yerine `clean<Görev>` kullan.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Değişen Kotlin dosyaları, manifest ve Gradle farkı
- Birim test çıktısı; izin değiştiyse gerekçe notu
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Yeni izin manifestte ve gerekçesi dokümanda
- [ ] Ana iş parçacığında G/Ç yok
- [ ] Saf mantık JUnit ile test edildi
- [ ] Kanal sözleşmesi Dart tarafıyla aynı
- [ ] `testDebugUnitTest` yeşil
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- `GlobalScope` ile sahipsiz coroutine
- Receiver içinde uzun süren iş
- Gerekçesiz geniş izin (ör. kullanılmayan kamera, konum)
- Sırrı (API anahtarı) kaynak koda ya da `strings.xml`'e yazmak
<!-- @end -->
