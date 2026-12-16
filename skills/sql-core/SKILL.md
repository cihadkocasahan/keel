---
name: sql-core
description: "SQL sorgusu, şema ve göç (migration) yazar ve inceler: parametreli sorgu, ileri-geri göç, dizin ve sorgu planı, işlem (transaction) sınırları. Veritabanı şeması değişirken, sorgu yazılırken veya yavaş sorgu incelenirken kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-12-12
  based_on: "(kök skill)"
---

# SQL Core — güvenli sorgu ve göç

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Tablo, sütun veya dizin eklenirken ya da değiştirilirken
- Uygulama koduna sorgu yazılırken
- Yavaş sorgu ya da kilitlenme incelenirken
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Veritabanı ve sürümü (PostgreSQL, SQLite, SQL Server, MySQL, Firebird)
- Göç aracı (projenin kendi aracı, Flyway, Alembic, sqlx, Prisma vb.) ve mevcut göç dizisi
- Tablo boyutları ve sorgu sıklığı (biliniyorsa)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Şema değişikliğini yeni bir göç dosyası olarak yaz; uygulanmış göçü düzenleme. Geri alma (down) adımı ya da gerekçesi olsun.
2. Büyük tabloda kilitleyen değişikliği böl: önce boş değerli sütun ekle, veriyi doldur, sonra kısıt ekle.
3. Uygulama sorgularında yalnız parametre kullan (`$1`, `?`, `@p`); metin birleştirme ile SQL kurma.
4. `SELECT *` yerine gereken sütunları yaz; filtre ve birleşim sütunlarına dizin düşün, `EXPLAIN` ile planı kontrol et.
5. Birlikte değişen yazmaları tek işlemde yap; işlemi kısa tut.
6. Göçü boş veritabanında baştan sona ve mevcut veriyle bir test ortamında çalıştır; testleri koş.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Yeni göç dosyası (ve gerekiyorsa geri alma)
- Parametreli sorgular
- Yavaş sorgu için plan notu
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Uygulanmış göç değiştirilmedi
- [ ] Kullanıcı girdisi SQL metnine eklenmiyor
- [ ] Yeni filtre/birleşim sütununda dizin düşünüldü
- [ ] Kilitleyen değişiklik büyük tabloda bölündü
- [ ] Göç temiz veritabanında çalıştı
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Üretim veritabanında elle şema değiştirmek
- Veriyi silen göçü yedeksiz ve onaysız çalıştırmak
- N+1 sorgu (döngüde tek tek sorgu)
- Para için kayan noktalı tip kullanmak
<!-- @end -->
