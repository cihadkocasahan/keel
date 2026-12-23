<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0042 — Sohbet kaydı: hook ile döküm, eski özet denetimi, araca göre düzey

- **Tarih:** 2026-12-23
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Sohbet dökümü yalnız checkpoint ve kapat sırasında yazılıyordu; commit atmadan kapanan ya da bağlamı sıkıştırılan oturumun son bölümü kayda girmiyordu. Özet denetimi yalnız boş bölüme bakıyordu: sabah yazılmış özet, saatlerce süren sonraki konuşmayı içermediği hâlde geçti ve eksik ancak kullanıcı sorunca görüldü. Ayrıca alt ajan raporları dökümde kullanıcı mesajı gibi duruyordu.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Ortak iş (okuma, maske, yazma, özet denetimi) tek yerde kalır; araca göre değişen tek şey kaydın düzeyi ve hook dosyasıdır.

- **Hook:** `Stop`, `PreCompact` ve `SessionEnd` olaylarında `kit.mjs sohbet hook` dökümü `.agentwork/sohbet/` altına yazar. Model çağırmaz, çıktı vermez, çıkışı hep 0'dır. Hata dosyaya yazılır, açılış raporu gösterir. `KEEL_SOHBET=0` kapatır.
- **Düzey:** her araç `otomatik`, `hatırlatmalı` ya da `yok` düzeyindedir; hem `tools.mjs` hem adaptör dosyası yazar, test ikisini karşılaştırır. Claude Code ve Codex otomatik; Kiro, Devin ve Antigravity hatırlatmalı.
- **Özet:** hook özet yazamaz. Özet, işlenen son kullanıcı mesajının zamanını taşır (`sohbet islendi`). Daha yeni mesaj varsa `kapat` ve sürüm durur; `sohbet yeni` yalnız işlenmemiş mesajları gösterir. Özet değişmeden işlendi demek gerekçe ister.
- **Alt ajan:** raporu dökümde `Alt ajan` başlığıyla durur, kullanıcı mesajı sayılmaz.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
- **Yalnız yeni satırları eklemek:** 9 MB kayıtta tam yazım 1 saniye sürdü ve arka planda koşar; ekleme mantığı yarım yazımda döküm bozar. Çok büyük kayıtta `Stop` yazımı 5 dakikada bire iner.
- **Özeti modelle otomatik yazdırmak:** her yanıtta token harcar ve kit model çağırmaz.
- **Yalnız Claude Code'u desteklemek:** Codex aynı olayları ve kayıt yolunu veriyor.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
- Olumlu: yarım kalan oturum da kayıtlıdır; eski özet kapanıştan ve sürümden geçmez.
- Olumsuz: Codex yeni hook'u kullanıcı onaylayana kadar atlar. Sürümden önce özetin de güncellenmesi gerekir.
- Sınır: Codex kayıt biçimini kararlı arayüz saymaz; okunamazsa açılış raporu uyarır. Hatırlatmalı araçta özetin eskiliği ölçülemez, yalnız boş özet yakalanır. Özetin doğru olduğunu kod ölçemez.
<!-- @end -->

## 5. Bağlar
<!-- @id:REFS @required:false -->
- Q-027, ADR-0018, ADR-0036, ADR-0038
<!-- @end -->

## Ek (2026-12-23): maskeleme

İnceleme, dökümde açık kalan sırlar buldu: ön ekli anahtarlar (`DB_PASSWORD`), JSON anahtarları, `Bearer` değeri, bazı servis belirteçleri ve kullanıcı adıyla aynı parola. Kalıplar genişletildi, değer artık bulunduğu yerde gizlenir. Maskeleme bilinen kalıpları tanır; düz cümle içinde geçen parolayı yakalayamaz. Döküm bu yüzden varsayılan olarak yalnız yereldedir.
