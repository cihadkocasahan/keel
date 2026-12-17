---
name: typescript-core
description: "TypeScript kodu yazar ve inceler: strict tip ayarı, any yerine daraltma, modül sınırları, tsc/eslint ve test kapısı. TypeScript modülü, Node servisi veya kütüphanesi yazılırken, incelenirken ya da JS'ten TS'e geçerken kullanılır."
metadata:
  version: 0.1.1
  updated: 2026-12-17
  based_on: "javascript-core"
---

# TypeScript Core — strict ve sade tipler

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- `.ts`/`.tsx` dosyası yazılırken veya incelenirken
- `tsc` tip hatası çözülürken
- JavaScript modülü TypeScript'e taşınırken
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `tsconfig.json` (özellikle `strict`, `module`, `moduleResolution`, `target`)
- `package.json` betikleri (`build`, `test`, `lint`, `typecheck`) ve paket yöneticisi (npm, pnpm, yarn, bun)
- Değişecek modülün dışa açtığı tipler
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. `strict: true` varsay; kapalıysa açmayı öner ama projenin ayarını kendi başına değiştirme.
2. Sınırda (HTTP, dosya, kullanıcı girdisi) gelen veriyi `unknown` al ve doğrula (projede varsa zod/valibot); içeride tipli taşı.
3. `any` yerine birleşim tipi, tip koruyucu (`typeof`, `in`, ayırt edici alan) ve jenerik kullan; `as` dönüşümünü gerekçesiz yazma.
4. Durum makinesini ayırt edici birleşimle (`{ kind: 'ok' } | { kind: 'err' }`) modelle; `switch` sonunda `never` ile eksiksizliği zorla.
5. Async akışta her `Promise`'i bekle veya bilinçli olarak `void` ile işaretle; hatayı `try/catch` ile bağlamıyla yeniden fırlat.
6. Kapılar: `npx tsc --noEmit` (ya da projenin `typecheck` betiği), lint ve test betiği yeşil olsun.
7. Üretim paketi ve boyut (küçültme, kaynak haritası, kod bölme, paket analizi): `release-boyut` skill'i.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Değişen `.ts` dosyaları ve testleri
- Temiz `tsc --noEmit`, lint ve test çıktısı
- Public tip değiştiyse kısa not (kırıcı mı?)
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Yeni `any`, `@ts-ignore` veya `!` (non-null) yok; varsa gerekçeli
- [ ] Dış girdi doğrulanıyor
- [ ] Yakalanmamış Promise yok
- [ ] Dışa açık tipler kararlı; kırıcı değişiklik not edildi
- [ ] `tsc`, lint ve test yeşil
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Tip hatasını `as any` ile susturmak
- `enum` yerine yeterli olan string birleşim tipini karmaşıklaştırmak
- Aynı tipi iki yerde elle kopyalamak (türet: `Pick`, `Omit`, `ReturnType`)
- Üretilmiş `.d.ts` veya `dist/` dosyasını elle düzenlemek
<!-- @end -->
