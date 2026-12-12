# Test fikstürleri

Kitin eski sürümleriyle kurulmuş projeler; `kit.mjs adopt` ve `kit.mjs upgrade` testleri (`tests/adopt.test.mjs`) bunları geçici bir kopyada yükseltir. Fikstürü elle değiştirme: tanınma, kitin Git geçmişindeki baytlarla birebir eşleşmeye dayanır.

| Klasör | Kuran kit | Not |
|---|---|---|
| `lite-0.34.0/` | 0.34.0 (`67e4fff`), `init-project.ps1 -Profile lite -Stack generic` | kilit dosyası çıkarıldı: kilitsiz eski proje |
