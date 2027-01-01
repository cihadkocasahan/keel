# Adaptör: <Runtime Adı>

> Şablon — kendi runtime'ın için `.agents/adapters/<runtime>.md` olarak kopyala ve `README.md` tablosuna ekle.

## 1. Runtime Kimliği ve Otomatik Yükleme

- **Çalışma ortamı:** `<ad ve sürüm>`
- **Kök yönlendirme dosyası (varsa):** `<AGENTS.md ve bu dosyaya işaret eden yol>`
- **Yetenek keşfi:** `<çalışma ortamının okuduğu dizinler ve keşfi doğrulama komutu>`
- **Otomatik Hook / Steering Mekanizması:** `<varsa dosya yolu veya yok>`
- **Sohbet kaydı:** `<otomatik | hatırlatmalı | yok>` — `<hangi olayda yazılır, ham kaydın yolu nereden gelir; yok ise nedeni>`

## 2. Bu Runtime'a Özel İhtiyaçlar ve Kısıtlar

- `<örn. subagent izinleri, worktree davranışı, shell farkları>`

## 3. Subagent / Swarm / Loop Eşlemesi (`.agents/workflows/orchestration.md`)

- **Alt ajan ve paralel yürütme:** `<mevcut araç ve kapsam aktarımı>`
- **Bağımsız inceleme:** `<inceleyiciye revizyon ve kabul ölçütlerini aktarma yolu>`
- **Doğrulama Döngüsü (Loop):** `<örn. test + node scripts/keel.mjs verify yeşil olana kadar; 2 tekrar kilidi>`
- **Kısıt / Sınır:** `<örn. derinlik max 3 (çırak açmaz), implementer != reviewer>`

## 4. Bilinen Ortam Tuzakları

- `<keşfedilen hata, encoding, timeout veya araç uyumsuzluğu>`

## 5. Diğer Agent'lara Notlar

- `<diğer oturumların bilmesi gereken koordinasyon bilgisi>`
