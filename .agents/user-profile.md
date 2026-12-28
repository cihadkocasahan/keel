# Kullanıcı Profili, Tarz ve Aktif İsterler — Keel

> Bu dosya proje-özeldir. Ajanlar oturum açılışında (`node scripts/keel.mjs context open`) bunu okur; yeni bir tercih veya öncelik geldiğinde günceller.

## 1. Tarz ve İletişim Tercihleri
- **Dil ve ton:** Türkçe, kısa ve doğrudan; gereksiz açıklama veya tekrar yok.
- **Karar biçimi:** Kullanıcı kararı ajana bıraktığında oyalanmadan tasarla, uygula, doğrula ve commit et.

## 2. Kırmızı Çizgiler (Unutma)
- Ajanların "üşenip/unutup" atladığı adımları (`TEAM.md`, subagent/swarm, loop, oturum kilidi, milestone handoff) `init-project` / `align-project` / `sync-context` içine otomatik yerleştir.
- Git standardı: `develop` (günlük iş) + `master` (milestone merge + tag); `main` açılmaz.
- Çapraz platform paritesi: Windows'a özel kodlarda Unix alternatifi/stub bırak.
- Daldan dala atlama yok: farklı konuda yeni istek gelirse elindeki işi bitirmeden geçme; `keel.mjs queue add` ile sıraya al (ADR 0023), elindekini bitirip sırayı yeniden düzenle, sonra geç.
- Aynı ihtiyaç için tekrar tekrar betik yazma: önce MCP, Keel komutu ve kayıtlı araç (`keel.mjs toolbox`); ikinci kez gelen iş kalıcı araca çevrilir.
- Keel deposunda yerel makinedeki proje/klasör adlarından bahsetme; gerekiyorsa keel workspace `id`'si ya da oturum `session id`'si kullan ("harici thin proje" gibi genel ifade de olur).

## 3. Aktif İsterler ve Öncelikler
- **[P0]** Evrensel Keel: tüm AI platformlarında (`lite`/`full`) ekip, orkestrasyon, oturum takibi, milestone handoff ve kullanıcı profili otomatik çalışsın.

## 4. Bekleyen Kuyruk (Sıraya Alınanlar)
- İş sırası artık `.agents/queue.md` dosyasında (`keel.mjs queue`, ADR 0023).
