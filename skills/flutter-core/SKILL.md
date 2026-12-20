---
name: flutter-core
description: "Flutter ve Dart kodu yazar ve inceler: widget ağacını küçük ve saf tutma, durumu tek yerde yönetme, platform kanalı sözleşmesi, l10n, dart analyze ve flutter test kapısı, sürüm APK/IPA derlemesi. Flutter ekranı, Dart paketi ya da platform kanalı yazılırken, incelenirken veya refactor edilirken kullanılır."
metadata:
  version: 0.1.1
  updated: 2026-12-17
  based_on: "(kök skill)"
---

# Flutter Core — sade widget, tek durum kaynağı, kanıtlı derleme

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Yeni Flutter ekranı, widget ya da Dart paketi yazılırken
- Platform kanalı (MethodChannel/EventChannel) eklenirken ya da değişirken
- Flutter PR'ı incelenirken, büyük ekran dosyası bölünürken
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `pubspec.yaml` (SDK sınırı, bağımlılıklar), `analysis_options.yaml`
- Projenin durum yönetimi seçimi (Provider, Riverpod, Bloc, ChangeNotifier …) ve klasör düzeni (`lib/`)
- Varsa tasarım kaynağı (mock, token dosyası) ve `l10n.yaml`
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Ekranı küçük widget'lara böl; bir dosya tek ekran ya da tek bileşen taşısın (300 satırı geçen ekran bölünür).
2. Durum tek kaynakta: widget yalnız okur ve olay bildirir; iş mantığı ve G/Ç widget'ın dışında (repository/servis).
3. `build` saf kalsın: yan etki, ağ çağrısı, `setState` zinciri yok; uzun liste `ListView.builder`.
4. Platform kanalında sözleşmeyi tek yerde yaz (kanal adı, metot, argüman ve dönüş tipi); Dart ve yerel tarafı aynı commit'te değiştir, hata kodlarını eşle.
5. Kullanıcı metni `l10n` ARB dosyasından; sabit metin widget içine gömülmez.
6. Kapılar: `dart format --set-exit-if-changed .`, `flutter analyze` 0 sorun, `flutter test` yeşil; sürümde `flutter build apk --release` (gerekirse `--split-per-abi`) ve iOS'ta `flutter build ipa`.
7. Sürüm boyutu ve gizleme (`--obfuscate --split-debug-info`, sembolleri sakla): `release-boyut` skill'i.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Değişen `lib/` dosyaları ve `test/` altında widget/birim testleri
- Temiz analyze ve test çıktısı; sürümse derlenen paket yolu
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] `flutter analyze` ve `flutter test` yeşil
- [ ] `build` içinde yan etki yok; `BuildContext` async boşluktan sonra `mounted` kontrolüyle kullanılıyor
- [ ] Platform kanalı sözleşmesi iki tarafta aynı
- [ ] Yeni metinler ARB dosyasında, iki dilde
- [ ] Açık ve koyu tema, büyük yazı boyutunda taşma yok
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Binlerce satırlık tek ekran dosyası ve dev durum sınıfı
- Widget içinden doğrudan veritabanı ya da platform çağrısı
- `print` ile hata ayıklama artığı bırakmak
- Sürüm derlemesini test geçmeden almak
<!-- @end -->
