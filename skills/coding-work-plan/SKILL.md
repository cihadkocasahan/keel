---
name: coding-work-plan
description: "Bir kodlama hedefini doğrulanabilir dilimlere böler: kapsam sınırı, bağımlılık sırası, risk, dosya dokunuşu ve dilim başına doğrulama komutu üretir; yeni özellik veya refactor başlamadan önce, sıra/tahmin belirsizken kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-11-16
  based_on: "(kök skill)"
---

# Kodlama İş Planı — dilim, bağımlılık, doğrulama

> Şablon: `templates/skill.md` · Üretim: `node scripts/kit.mjs new-skill` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Kullanıcı "şu özelliği ekle" dediğinde, ilk kod satırından önce
- Spec ve kabul kriterleri hazır ama sıra/kapsam belirsizken
- İş tek oturuma sığmayacak kadar büyüdüğünde
- Refactor, migration veya dış servis entegrasyonu gibi geri dönüşü olan işlerde
- Tahmin istendiğinde (boyut + kritik yol)
- Birden çok ajan/oturum arasında iş bölünecekken
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Hedef: kullanıcı isteği veya `docs/spec.md` + kabul kriterleri
- `CONTEXT.md` (aşama, açık sorular) ve `docs/handoff.md`
- Repo haritası: `AGENTS.md` §4, mevcut `scripts/`, test düzeni
- Kısıtlar: süre, ekip boyu, dış servis, veri göçü, geriye uyumluluk
- Başlangıç ölçümü: `node scripts/kit.mjs verify` ve test çıktısı
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Hedefi tek cümleye indir; **kapsam dışı** listesini ayrı yaz. İkisi çelişiyorsa `[?]` ile işaretle ve `CONTEXT.md` → Açık sorular'a ekle.
2. Her kabul kriterini çalıştırılabilir doğrulama komutuna çevir (`cargo test <ad>`, `node scripts/kit.mjs verify`, HTTP isteği). Komut yazılamıyorsa kriter doğrulanamaz: kriteri yeniden yaz.
3. Dilimleri **dikey** kes: her dilim veri → mantık → arayüz → test hattını uçtan uca çalıştırsın. Katman katman yatay kesme.
4. Bağımlılık grafiğini çıkar: her dilim için "önce bitmesi gerekenler"; kritik yolu ve paralel koşabilecek dilimleri işaretle.
5. Her dilimde beş alanı doldur: dokunulacak dosyalar, çıktı artefaktı, doğrulama komutu, risk, boyut (S ≤ yarım gün, M ≤ 2 gün, L = bölünecek).
6. L boyutundaki dilimi böl; bölünemiyorsa neden bölünemediğini ve riskini yaz.
7. İlk dilimi **yürüyen iskelet** yap: uçtan uca en ince çalışan yol; sonraki dilimler onu kalınlaştırsın.
8. Riskleri sırala (teknik bilinmez > dış servis > veri göçü > arayüz); en yüksek riski en erken dilime al veya ayrı spike olarak çıkar.
9. Kapıları yaz: her dilim sonunda `node scripts/kit.mjs verify` + test + commit; kırmızıysa sonraki dilime geçilmez.
10. Planı kalıcılaştır: her dilim için `node scripts/kit.mjs ask story` → `node scripts/kit.mjs fill story --out docs/stories/STORY-00N.md`; sıra `CONTEXT.md` → "Sıradaki adım".
11. Planı devret: `docs/handoff.md`'ye ilk dilim + doğrulama komutu; açık sorular `CONTEXT.md` → Açık sorular.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Dilim tablosu: dilim no, dosyalar, çıktı, doğrulama komutu, risk, boyut, bağımlılık
- `docs/stories/STORY-00N.md` — dilim başına bir story (kabul kriterleri + bağımlılık + bitirme kriteri)
- `CONTEXT.md` → "Sıradaki adım": numaralı dilim sırası ve ilk komut
- `docs/handoff.md`: ilk dilim ve doğrulama komutu
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Hedef tek cümle; kapsam dışı listesi yazılı
- [ ] Her kabul kriterinin çalıştırılabilir doğrulama komutu var
- [ ] Her dilim dikey kesit (tek başına uçtan uca çalışır)
- [ ] Her dilimde dosya + çıktı + doğrulama + risk + boyut dolu
- [ ] L boyutlu dilim yok (ya da bölünememe gerekçesi yazılı)
- [ ] İlk dilim yürüyen iskelet
- [ ] En yüksek risk en erken dilimde veya ayrı spike
- [ ] Dilim başına story dosyası üretildi
- [ ] `CONTEXT.md` ve `docs/handoff.md` güncel
- [ ] `node scripts/kit.mjs verify` → 0 FAIL (plan sonrası repo durumu)
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Yatay kesim ("önce tüm modeller, sonra tüm uçlar") — hiçbir dilim tek başına çalışmaz
- Doğrulama komutu olmayan kriteri plana almak
- Ölçüsüz ifade kullanmak ("gerekirse", "uygun şekilde") — yerine ölçülebilir koşul yaz
- L dilimini "sonra böleriz" diye bırakmak
- Tahmini "yaklaşık" diye geçmek; S/M/L + kritik yol yaz
- Planı sohbette bırakmak: `CONTEXT.md` + story dosyası yazmamak
- Kapsam dışını yazmamak (iş sınırsız büyür)
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
1. Kitin kendi akışı — `.agents/workflows/lifecycle.md` §2 plan + `.agents/rules/terminology.md` ("dilim" resmî terimi) — dilim tanımı ve kapılar
2. github/spec-kit — https://github.com/github/spec-kit — bağımlılık sıralı iş şablonu ve aşamalı akış
3. OpenSpec — https://github.com/Fission-AI/OpenSpec — proposal/tasks ayrımı ve değişiklik yaşam döngüsü
4. Shape Up (Basecamp) — https://basecamp.com/shapeup — iştah (appetite), kapsam budama, dikey kesit
5. BMAD-METHOD — https://github.com/bmad-code-org/BMAD-METHOD — planlama/analiz persona akışı
6. SkillHub kataloğu (yerel) — `agent-team-orchestration`, `majiayu000-rust-dev` — iş bölme ve sıra pratikleri (2026-11-16)
<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
- `.agents/workflows/lifecycle.md`
- `templates/story.md` · `.agents/schemas/story.json`
- `.agents/personas/architect.md`
<!-- @end -->
