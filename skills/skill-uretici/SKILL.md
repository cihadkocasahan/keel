---
name: skill-uretici
description: "Projede tekrar eden bir iş, projeye özel bir kural ya da birlikte çalışan roller için Keel standardında yeni skill, türev skill veya ekip üretir ve kaydeder; 'skill oluştur', 'bunu skill yap', 'ekip kur', 'şu skilli projeye uyarla' dendiğinde kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-12-12
  based_on: skill-creator (Anthropic), keel-yonetimi, templates/skill.md, templates/team.md
---

# Skill ve Ekip Üretici — projeye kendi yeteneğini Keel standardıyla eklemek

> Şablon: `templates/skill.md` · Üretim: `scripts/keel.mjs new-skill` · Standart: [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) (YAML frontmatter: `name`, `description`)

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Aynı iş bu projede ikinci kez elle anlatılıyorsa (tekrar eden adım yetenek olmalı)
- Projeye özel bir kural, araç ya da kapı ajanlara kalıcı öğretilecekse
- Keel'deki bir skill bu projede farklı uygulanacaksa (türev skill)
- Birden çok rol birlikte bir çıktı üretecekse (ekip)
- Proje tarifi yeni bir yetenek gerektiriyorsa
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Kullanıcının isteği ve işin bu projedeki örnekleri
- `AGENTS.md` ve `CONTEXT.md` (proje kuralları, aktif iş)
- Var olan `skills/` ve `teams/` (aynı işi yapan yetenek var mı)
- Keel skill şablonu ve şeması (`templates/skill.md`, `.agents/schemas/skill.json`), ekip için `templates/team.md`
- Keel'deki skiller (türev için temel): künyedeki Keel yolu
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Önce ara: `skills/` ve `teams/` içinde aynı işi yapan yetenek varsa yenisini üretme; ya onu kullan ya türevini üret. Tekrar eden şey bir prosedür değil bir betikse skill değil araç üret: `node scripts/keel.mjs toolbox new <ad>` (`arac-disiplini`).
2. Türü seç: tek iş → skill; Keel'deki bir skillin projeye uyarlanması → türev; birden çok rol ve kapı → ekip.
3. Adı kısa ve küçük harfli seç (slug otomatik üretilir); açıklamaya ne yaptığını ve hangi cümlelerle tetiklendiğini yaz.
4. Cevapları bir JSON dosyasına yaz (alanlar: TITLE, DESCRIPTION, WHEN, INPUTS, STEPS, OUTPUTS, CHECKLIST, ANTI, SOURCES, REFS) ve etkileşimsiz üret: `node scripts/keel.mjs new-skill "<Ad>" --answers <json> --non-interactive`.
5. Türev için: `node scripts/keel.mjs extend-skill <temel> "<Ad>" --context "<neden>" --delta "<fark maddeleri>" --non-interactive`; temel skill projede yoksa Keel'de aranır.
6. Ekip için: önce üye skilleri üret, sonra `node scripts/keel.mjs new-team "<Ad>" --members a,b --non-interactive`; üye eklemek için `new-skill "<Ad>" --team <ekip>`.
7. Üretilen dosyada yalnız anchor blokları (`<!-- @id:... -->`) içini düzelt; yeniden üretmek için cevap dosyasını değiştirip `--force` ile tekrar çalıştır.
8. Tür kaydını kontrol et: proje skilli `.agents/rules/` altındaki skills.local.rules dosyasına `capability` olarak otomatik yazılır; satır yoksa ekle.
   Kuralın nedenini aynı satırda kısaca yaz; nedeni bilinmeyen kuralı sonraki ajan yanlışlıkla geri alır.
   Kontrol listesine yaşanmış bir hata varsa "Sık atlanan:" diye bir satır ekle; tahminle doldurma, yoksa yazma.
9. Ekip kapılarını koş: `node scripts/keel.mjs team <ekip> --run` (kapılar TEAM.md §5'ten okunur, sonuç ekip defterine yazılır).
   Dışarıdan alınan skill'i kurmadan önce `node scripts/keel.mjs capability scan <klasör>` ile tara. Açıklama eklendi ya da değiştiyse `capability try skill` ile yeni bir ajanın doğru seçtiğini ölç.
10. Bitirmeden `node scripts/keel.mjs index` ve `node scripts/keel.mjs verify --strict` çalıştır; skill bağlantıları için gerekiyorsa `node scripts/link-skills.mjs --project . --targets agents`.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- `skills/<slug>/SKILL.md` (ya da `teams/<ekip>/members/<slug>/SKILL.md`)
- Türev skillde `## 0. Türetim` ve `## 9. Bu projede geçerli olanlar` bölümleri
- Ekipte `teams/<slug>/TEAM.md` ve üye tablosu
- skills.local.rules satırı ve güncel `INDEX.md`
- Kısa rapor: ne üretildi, neden, hangi komutla
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Aynı işi yapan skill yoktu (ya da türev seçildi)
- [ ] Frontmatter'da `name` ve tetikleyici cümleli `description` var
- [ ] Adımlar ölçülebilir; her adım ne yapılacağını söylüyor
- [ ] Tür kaydı var (capability)
- [ ] `verify --strict` 0 FAIL, `index --check` güncel
- [ ] Ekipse kapılar TEAM.md §5'te ve `team --run` sonucu yazıldı
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Şablonsuz, elle sıfırdan SKILL.md yazmak (standart ve denetim dışı kalır)
- Keel'deki skilli projede kopyalayıp değiştirmek (türev üret; Keel güncellemesi kopyayı ezmez ama farkı kaybettirir)
- Tek seferlik iş için skill üretmek
- Gizli bilgi, şifre ya da kişisel veri yazmak
- Keel'in kendi dosyalarını (`.agents/bin/`) projede değiştirmek
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
- Anthropic skill-creator ve Agent Skills standardı (SKILL.md frontmatter: name, description)
- Keel skill şablonu ve şeması
- Dış kaynak listesi: `skills/README.md` → "Dış kaynaklar" (agentskills.io spec ve skill-creation rehberleri, agent-plugins.org, topluluk depoları)
<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
- `AGENTS.md` (proje kuralları)
- `.agents/rules/terminology.md` (skill, ekip, türev terimleri)
<!-- @end -->
