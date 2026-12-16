---
name: react-ui
description: "React arayüz bileşeni yazar ve inceler: tek sorumluluklu bileşen, durumun doğru yerde tutulması, hook kuralları, erişilebilirlik ve test. React/Next/Vite projesinde bileşen, form veya sayfa yazılırken ya da incelenirken kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-12-12
  based_on: "typescript-core, html-core"
---

# React UI — bileşen ve durum düzeni

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Yeni React bileşeni, form veya sayfa yazılırken
- Gereksiz yeniden çizim, hook uyarısı veya durum hatası çözülürken
- React PR'ı incelenirken
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Çatı ve sürüm (React, Next.js, Vite), yönlendirici ve veri katmanı (fetch, React Query vb.)
- Projenin stil yöntemi (CSS modülü, Tailwind, styled) ve bileşen kitaplığı
- Test aracı (Vitest/Jest + Testing Library, Playwright)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Bileşeni tek işe indir; veri çekme ile görünümü ayır (kapsayıcı + sunum ya da hook).
2. Durumu onu kullanan en alt ortak ebeveynde tut; türetilebilen değeri durum yapma, render sırasında hesapla.
3. Hook kuralları: yalnız üst seviyede çağır; `useEffect` yalnız dış sistemle eşitleme içindir, bağımlılık dizisini eksiksiz yaz.
4. Listelerde kararlı `key` (dizin değil, kimlik) kullan.
5. Erişilebilirlik: anlamsal HTML (`button`, `label`, `nav`), görünür odak, form alanına etiket, görsele `alt`.
6. Davranışı kullanıcı gözüyle test et (Testing Library ile rol/metin üzerinden); projenin lint, tip ve test betiklerini çalıştır.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Bileşen dosyaları, stil ve testleri
- Yeşil lint, tip ve test çıktısı
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Türetilmiş değer için ayrı durum yok
- [ ] `useEffect` içinde durum zinciri (effect → setState → effect) yok
- [ ] Tıklanabilir her şey `button` ya da `a`; klavyeyle kullanılabiliyor
- [ ] `key` kararlı
- [ ] Testler rol ve metinle yazılmış, uygulama ayrıntısına bağlı değil
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- `div` üzerine `onClick` ile düğme yapmak
- Kullanıcıdan gelen HTML'i `dangerouslySetInnerHTML` ile temizlemeden basmak
- Her şeyi global duruma (context/store) taşımak
- Performans için ölçmeden `useMemo`/`useCallback` serpiştirmek
<!-- @end -->
