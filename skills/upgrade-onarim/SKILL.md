---
name: upgrade-onarim
description: "Keel yükseltmesinden (upgrade/adopt) sonra kalanları çözer: [manual] satırları ve arşivdeki eski sürümle birleştirme, 'Denetim' satırındaki FAIL/WARN, eski .ps1 komut yolları, kırık referans ve bayat INDEX. upgrade çıkış 3 verdiğinde, 'Denetim: N FAIL' yazdığında ya da yükseltme sonrası bir şey kırıldığında kullanılır."
metadata:
  version: 0.2.0
  updated: 2026-12-16
  based_on: keel-upgrade, audit-triage, ADR 0020, ADR 0028
---

# Upgrade Onarım — yükseltme sonrası denetim ve onarım

> Orkestratör: `skills/keel-akis/SKILL.md`. Yükseltmenin kendisi `keel-upgrade`'dedir; bu skill yükseltmenin bıraktığını kapatır. Kök neden aramak `audit-triage`'ın işidir.

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- `upgrade` / `adopt` çıkış kodu 3 ya da son satırı `Denetim: N FAIL, M WARN kaldı`
- Yükseltme çıktısında `[manual]` satırı ya da projede `*.keel-new`, `AGENTS.md.Keel-old` dosyası var
- Yükseltmeden sonra bir komut, referans ya da doküman bağlantısı kırıldı
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Yükseltme çıktısındaki `[onarım]`, `[denetim]`, `[manual]` satırları
- `node scripts/keel.mjs conform` çıktısı (uyum bulguları)
- `node scripts/keel.mjs status` çıktısı (kilide göre sapma)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Güvenli onarımı makineye bırak: `node scripts/keel.mjs conform --fix`. Proje metinlerindeki `.ps1` komutlarını `node scripts/keel.mjs <komut>` biçimine çevirir ve bayat `INDEX.md`'yi yeniden üretir. Keel'in dosyalarına dokunmaz.
2. Her `[manual]` satırı için: dosyanın projedeki eski hali `.agentwork/archive/<zaman>-<eski>-to-<yeni>/` altındadır (`ARCHIVE.md` listeler). Farkı (`git diff --no-index <arşiv>/<dosya> <dosya>`) incele, projenin kendi eklerini projeye ait yere (proje bölümü, proje skill'i, `docs/`) taşı. Eski sürümlerden kalmış `*.keel-new` dosyası varsa sıradaki `upgrade` onu arşive alır.
3. `AGENTS.md.Keel-old` varsa eski Keel bölümüdür: içindeki projeye özel kuralları `keel:end` işaretinin altındaki proje bölümüne taşı, dosyayı sil. Keel bölümünü (`keel:begin`…`keel:end`) elle değiştirme.
4. `Keel'den kaldırıldı … arşive taşındı` satırı: Keel bu dosyayı artık taşımıyor. Projede hâlâ kullanılıyorsa (bir betik, CI ya da doküman çağırıyorsa) kullanan yeri `node scripts/keel.mjs <komut>` karşılığına çevir; gerçekten gerekiyorsa arşivden projeye ait bir yere geri al.
5. `[denetim]` satırları: `verify` FAIL/WARN için kural kimliğiyle `audit-triage`'ı uygula; `doc-check` satırı kırık bağlantıdır, hedefi düzelt ya da bağlantıyı kaldır; `ps1` satırı adım 1'in çeviremediği serbest metindir, elle çevir.
6. Tekrar ölç: `node scripts/keel.mjs verify` 0 FAIL, `node scripts/keel.mjs conform` uyumlu, `node scripts/keel.mjs status` temiz, `node scripts/keel.mjs doc-check` temiz.
7. Onarımı ayrı commit'le (`checkpoint-commit`): `chore: repair after agent Keel upgrade`. Çözemediğini `CONTEXT.md` → Açık sorular'a yaz ve raporla.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- `[manual]` farkları incelenmiş, `.Keel-old` dosyası kalmamış, kırmızısı kapanmış proje
- Ayrı onarım commit'i; çözülemeyenler için açık soru
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] `conform --fix` koştu
- [ ] `[manual]` farkları arşivden incelendi, `AGENTS.md.Keel-old` yok
- [ ] `verify` 0 FAIL, `conform` uyumlu, `status` temiz
- [ ] Onarım ayrı commit'te
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Arşivdeki eski hali okumadan Keel dosyasının üstüne geri kopyalamak (bir sonraki yükseltme yine ezer; projeye özel kısım projeye ait yere gider)
- Keel dosyasını projede elle düzeltip geçmek: bir sonraki yükseltme yine `[manual]` verir; düzeltme Keel'e gider
- Kırmızıyı susturmak için kuralı ya da testi kapatmak
<!-- @end -->

## 7. Referanslar
<!-- @id:REFS @required:false -->
- `skills/keel-upgrade/SKILL.md`, `skills/audit-triage/SKILL.md`, `skills/uyum-denetimi/SKILL.md`
<!-- @end -->
