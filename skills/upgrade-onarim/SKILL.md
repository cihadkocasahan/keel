---
name: upgrade-onarim
description: "Kit yükseltmesinden (upgrade/adopt) sonra kalanları çözer: [manual] satırları ve arşivdeki eski sürümle birleştirme, 'Denetim' satırındaki FAIL/WARN, eski .ps1 komut yolları, kırık referans ve bayat INDEX. upgrade çıkış 3 verdiğinde, 'Denetim: N FAIL' yazdığında ya da yükseltme sonrası bir şey kırıldığında kullanılır."
metadata:
  version: 0.2.0
  updated: 2026-12-16
  based_on: kit-upgrade, audit-triage, ADR 0020, ADR 0028
---

# Upgrade Onarım — yükseltme sonrası denetim ve onarım

> Orkestratör: `skills/kit-akis/SKILL.md`. Yükseltmenin kendisi `kit-upgrade`'dedir; bu skill yükseltmenin bıraktığını kapatır. Kök neden aramak `audit-triage`'ın işidir.

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- `upgrade` / `adopt` çıkış kodu 3 ya da son satırı `Denetim: N FAIL, M WARN kaldı`
- Yükseltme çıktısında `[manual]` satırı ya da projede `*.kit-new`, `AGENTS.md.kit-old` dosyası var
- Yükseltmeden sonra bir komut, referans ya da doküman bağlantısı kırıldı
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Yükseltme çıktısındaki `[onarım]`, `[denetim]`, `[manual]` satırları
- `node scripts/kit.mjs conform` çıktısı (uyum bulguları)
- `node scripts/kit.mjs status` çıktısı (kilide göre sapma)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Güvenli onarımı makineye bırak: `node scripts/kit.mjs conform --fix`. Proje metinlerindeki `.ps1` komutlarını `node scripts/kit.mjs <komut>` biçimine çevirir ve bayat `INDEX.md`'yi yeniden üretir. Kitin dosyalarına dokunmaz.
2. Her `[manual]` satırı için: dosyanın projedeki eski hali `.agentwork/archive/<zaman>-<eski>-to-<yeni>/` altındadır (`ARCHIVE.md` listeler). Farkı (`git diff --no-index <arşiv>/<dosya> <dosya>`) incele, projenin kendi eklerini projeye ait yere (proje bölümü, proje skill'i, `docs/`) taşı. Eski sürümlerden kalmış `*.kit-new` dosyası varsa sıradaki `upgrade` onu arşive alır.
3. `AGENTS.md.kit-old` varsa eski kit bölümüdür: içindeki projeye özel kuralları `kit:end` işaretinin altındaki proje bölümüne taşı, dosyayı sil. Kit bölümünü (`kit:begin`…`kit:end`) elle değiştirme.
4. `kitten kaldırıldı … arşive taşındı` satırı: kit bu dosyayı artık taşımıyor. Projede hâlâ kullanılıyorsa (bir betik, CI ya da doküman çağırıyorsa) kullanan yeri `node scripts/kit.mjs <komut>` karşılığına çevir; gerçekten gerekiyorsa arşivden projeye ait bir yere geri al.
5. `[denetim]` satırları: `verify` FAIL/WARN için kural kimliğiyle `audit-triage`'ı uygula; `doc-check` satırı kırık bağlantıdır, hedefi düzelt ya da bağlantıyı kaldır; `ps1` satırı adım 1'in çeviremediği serbest metindir, elle çevir.
6. Tekrar ölç: `node scripts/kit.mjs verify` 0 FAIL, `node scripts/kit.mjs conform` uyumlu, `node scripts/kit.mjs status` temiz, `node scripts/kit.mjs doc-check` temiz.
7. Onarımı ayrı commit'le (`checkpoint-commit`): `chore: repair after agent kit upgrade`. Çözemediğini `CONTEXT.md` → Açık sorular'a yaz ve raporla.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- `[manual]` farkları incelenmiş, `.kit-old` dosyası kalmamış, kırmızısı kapanmış proje
- Ayrı onarım commit'i; çözülemeyenler için açık soru
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] `conform --fix` koştu
- [ ] `[manual]` farkları arşivden incelendi, `AGENTS.md.kit-old` yok
- [ ] `verify` 0 FAIL, `conform` uyumlu, `status` temiz
- [ ] Onarım ayrı commit'te
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Arşivdeki eski hali okumadan kit dosyasının üstüne geri kopyalamak (bir sonraki yükseltme yine ezer; projeye özel kısım projeye ait yere gider)
- Kit dosyasını projede elle düzeltip geçmek: bir sonraki yükseltme yine `[manual]` verir; düzeltme kite gider
- Kırmızıyı susturmak için kuralı ya da testi kapatmak
<!-- @end -->

## 7. Referanslar
<!-- @id:REFS @required:false -->
- `skills/kit-upgrade/SKILL.md`, `skills/audit-triage/SKILL.md`, `skills/uyum-denetimi/SKILL.md`
<!-- @end -->
