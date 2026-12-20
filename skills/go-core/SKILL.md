---
name: go-core
description: "Go kodu yazar ve inceler: küçük paketler, açık hata dönüşü ve sarmalama, context ile iptal, goroutine sızıntısı önleme, go vet/test -race kapısı. Go paketi, servisi veya CLI'ı yazılırken, incelenirken ya da refactor edilirken kullanılır."
metadata:
  version: 0.1.1
  updated: 2026-12-17
  based_on: "(kök skill)"
---

# Go Core — sade ve eşzamanlı güvenli Go

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Yeni Go paketi, HTTP servisi veya CLI yazılırken
- Go PR'ı incelenirken
- Yarış (race) ya da goroutine sızıntısı ayıklanırken
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `go.mod` (modül yolu, Go sürümü)
- Projenin lint aracı (varsa golangci-lint) ve test düzeni
- Değişecek paketin dışa açtığı API
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Paketi tek sorumluluğa indir; arayüzü kullanan tarafta ve küçük tanımla.
2. Her hatayı kontrol et; bağlam ekleyerek sar (`fmt.Errorf("okuma: %w", err)`), karşılaştırmada `errors.Is`/`errors.As`.
3. G/Ç yapan ve uzun süren fonksiyon ilk argüman olarak `ctx context.Context` alsın; iptale uysun.
4. Her goroutine'in nasıl biteceği belli olsun (`context`, kapanan kanal, `sync.WaitGroup`, `errgroup`); paylaşılan durumu kilitle ya da kanalla taşı.
5. Kaynağı açtığın yerde `defer` ile kapat.
6. Kapılar: `gofmt -l .` boş, `go vet ./...`, varsa `golangci-lint run`, `go test -race ./...` yeşil.
7. Dağıtım derlemesi ve boyut: `release-boyut` skill'i (`-trimpath -ldflags="-s -w"`).
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Değişen `.go` dosyaları ve tablo tabanlı testler
- Temiz vet/lint ve `-race` test çıktısı
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] `_ = err` ile yok sayılan hata yok
- [ ] Kütüphane kodunda `panic` yok
- [ ] Her goroutine'in bitişi belli
- [ ] `go vet` ve `go test -race` yeşil
- [ ] `go.mod`/`go.sum` güncel (`go mod tidy`)
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Gereksiz arayüz ve soyutlama (tek uygulamalı arayüz)
- Paket düzeyi değiştirilebilir global durum
- `init()` içinde yan etki
- Hata mesajını büyük harfle ya da noktalama ile bitirmek
<!-- @end -->
