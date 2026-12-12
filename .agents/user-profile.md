# Kullanıcı Profili, Tarz ve Aktif İsterler — agent-env-setup

> Bu dosya proje-özeldir. Ajanlar oturum açılışında (`node scripts/kit.mjs context open`) bunu okur; yeni bir tercih veya öncelik geldiğinde günceller.

## 1. Tarz ve İletişim Tercihleri
- **Dil ve ton:** Türkçe, kısa ve doğrudan; gereksiz açıklama veya tekrar yok.
- **Karar biçimi:** Kullanıcı "sen bilirsin / uygula" dediğinde oyalanmadan tasarla, uygula, doğrula ve commit et.

## 2. Kırmızı Çizgiler (Unutma)
- Ajanların "üşenip/unutup" atladığı adımları (`TEAM.md`, subagent/swarm, loop, oturum kilidi, milestone handoff) `init-project` / `align-project` / `sync-context` içine otomatik yerleştir.
- Git standardı: `develop` (günlük iş) + `master` (milestone merge + tag); `main` açılmaz.
- Çapraz platform paritesi: Windows'a özel kodlarda Unix alternatifi/stub bırak.
- Daldan dala atlama yok: farklı konuda yeni istek gelirse elindeki işi bitirmeden geçme; `kit.mjs queue add` ile sıraya al (ADR 0023), elindekini bitirip sırayı yeniden düzenle, sonra geç.
- Aynı ihtiyaç için tekrar tekrar betik yazma: önce MCP, kit komutu ve kayıtlı araç (`kit.mjs toolbox`); ikinci kez gelen iş kalıcı araca çevrilir.

## 3. Aktif İsterler ve Öncelikler
- **[P0]** Evrensel kit: tüm AI platformlarında (`lite`/`full`) ekip, orkestrasyon, oturum takibi, milestone handoff ve kullanıcı profili otomatik çalışsın.

## 4. Bekleyen Kuyruk (Sıraya Alınanlar)
- İş sırası artık `.agents/queue.md` dosyasında (`kit.mjs queue`, ADR 0023).
