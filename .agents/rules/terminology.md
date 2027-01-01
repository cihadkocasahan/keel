# Terminoloji Sözlüğü

`AGENTS.md` R5 bağlayıcıdır: resmî terimi kullan, yasaklıyı yazma. Yeni terim eklerken aşağıdaki kart formatını kopyala.

## Kart formatı

```markdown
### Terim
- **Resmî:** kullanılacak yazım
- **Tanım:** tek cümle
- **Kullanılmaz:** yasaklı eş anlamlılar
- **Nerede:** hangi doküman/klasör
```

## Çekirdek terimler

### Keel
- **Resmî:** Keel (Keel)
- **Tanım:** Ajanların çalışma düzenini tanımlayan dosya bütünü; projelere kopyalanır.
- **Kullanılmaz:** framework, şablon seti, iskelet (tek başına); ajan, harness
- **Ayrım:** ajan işi yapar, harness (Claude Code, Codex, Kiro…) ajanı çalıştırır, Keel işin nasıl yapılacağını belirler ve denetler; kendisi LLM çağırmaz.
- **Nerede:** `AGENTS.md`, `README.md`

### Ürün
- **Resmî:** ürün (künyede `kind: "project"`)
- **Tanım:** Keel'den türeyen ve onun çalışma düzenini kendine uyarlayan proje; kendisi Keel değildir.
- **Kullanılmaz:** kopya, alt Keel, müşteri projesi
- **Nerede:** `agent.config.json` → `kind`

### Künye
- **Resmî:** künye (`agent.config.json`)
- **Tanım:** Klasörün kimliği: türü (`kind`: `Keel` ya da `project`), Keel sürümü ve seçimleri. Tür buradan okunur, klasör yapısından tahmin edilmez.
- **Kullanılmaz:** kart, config, ayar dosyası
- **Nerede:** `agent.config.json`

### Miras
- **Resmî:** miras
- **Tanım:** Keel'den ürüne `upgrade` ile gelen kural, skill ve kapı. Kimlik, iş sırası, talimat ve kararlar miras alınmaz.
- **Kullanılmaz:** kalıtım, kopyalama; ekip üyeliği ve türev skill için kullanılmaz
- **Nerede:** `node scripts/keel.mjs upgrade`, `.agents/keel.lock.json`

### Uyarlama
- **Resmî:** uyarlama
- **Tanım:** Ürünün miras aldığına bilerek, gerekçesiyle eklediği ya da değiştirdiği yerel kural. Gerekçesiz fark sapmadır.
- **Kullanılmaz:** özelleştirme, override (metinde)
- **Nerede:** ürünün `AGENTS.md` proje bölümü, `skills/`

### Durum
- **Resmî:** durum
- **Tanım:** Klasörde o an yapılan işin türü: Keel'i geliştirme, sıfırdan ürün kurma (`init`), üründe günlük iş, ürünü yükseltme (`upgrade`), Keel'siz projeye ekleme (`adopt`), yeni Keel türetme (`new-keel`). Kimlik değildir; kimlik yalnız Keel ya da üründür.
- **Kullanılmaz:** mod (mod proje türüdür: web, mobil, masaüstü)
- **Nerede:** `BOOTSTRAP.md`, `skills/keel-akis/SKILL.md`

### İş birimi
- **Resmî:** iş birimi
- **Tanım:** Kod commit'inin bağlandığı açık kayıt: iş sırasındaki iş (`Q-NNN`) ya da açık sprint (`SPR-NNN`). Talimat (`T-…`) ne istendiğini, iş birimi ne yapıldığını söyler.
- **Kullanılmaz:** ticket, görev
- **Nerede:** commit gövdesinde `Work:` satırı, ADR 0041

### Dilim
- **Resmî:** dilim
- **Tanım:** Doğrulanabilir tek iş birimi; `lifecycle.md` plan adımının çıktısı.
- **Kullanılmaz:** task, görev paketi, adım (plan içinde)
- **Nerede:** `.agents/workflows/lifecycle.md`, `CONTEXT.md`

<!-- @profile:full -->
### Alt dilim
- **Resmî:** alt dilim
- **Tanım:** Bir spec'in içindeki, tek doğrulama komutuyla test edilebilen en küçük uygulama birimi.
- **Kullanılmaz:** task, görev, alt adım
- **Nerede:** `templates/tasks.md`, `specs/NNN-<slug>/tasks.md`
<!-- @end-profile -->

<!-- @profile:full -->
### Türev skill
- **Resmî:** türev skill
- **Tanım:** Temel bir skill'in gövdesini devralıp projeye özel bloklar ekleyen skill; canlı bağ değil, statik kopyadır.
- **Kullanılmaz:** alt skill, child skill, miras
- **Nerede:** `<proje>/skills/`, `node scripts/keel.mjs extend-skill`
<!-- @end-profile -->

### Ekip üyesi
- **Resmî:** ekip üyesi
- **Tanım:** `TEAM.md`ye bağlanmış skill; ekip kompozisyondur, miras değildir.
- **Kullanılmaz:** alt ekip, bağlı skill
- **Nerede:** `teams/<ekip>/TEAM.md`, `teams/<ekip>/members/`

### Alt ajan
- **Resmî:** alt ajan
- **Tanım:** Ajanın tek bir iş için ayırdığı, kendi bağlamında çalışan yürütücü birim; skill değildir.
- **Kullanılmaz:** alt skill, alt agent, çocuk ajan
- **Nerede:** orkestrasyon katmanı; `teams/` ile karıştırılmaz

### Dal
- **Resmî:** dal
- **Tanım:** Aynı ekip içinde paralel yürüyen, dokunulan yolları ayrık iş kolu.
- **Kullanılmaz:** paralel task, thread, şerit
- **Nerede:** `TEAM.md` §4 (devir teslim)

### Kapı
- **Resmî:** kapı
- **Tanım:** Ekip "bitti" demeden geçilmesi gereken, komut/artefakt ve beklenen çıktı ile ölçülen kontrol.
- **Kullanılmaz:** checkpoint, onay, gate (metinde)
- **Nerede:** `TEAM.md` §5, R23

### Bütçe sınıfı
- **Resmî:** bütçe sınıfı (S/M/L)
- **Tanım:** Bir dilimin üst sınırı: S ≤3 tur/≤2 dosya, M ≤6 tur/≤5 dosya, L gerekçeli.
- **Kullanılmaz:** efor, story point
- **Nerede:** `TEAM.md` §1, `docs/handoff.md`

<!-- @profile:full -->
### Lens
- **Resmî:** lens
- **Tanım:** Denetim bulgusunun hangi bakış açısıyla üretildiği (adversarial, sınır durumu, doğrulama boşluğu, yapı, metin).
- **Kullanılmaz:** kategori, tip
- **Nerede:** `skills/audit-triage/SKILL.md` çıktısı
<!-- @end-profile -->

<!-- @profile:full -->
### Kütük
- **Resmî:** kütük
- **Tanım:** Ekip kapılarının durum kaydı; hangi adımın geçtiğini tutar ve sıra atlamayı engeller.
- **Kullanılmaz:** log, defter, ledger (metinde)
- **Nerede:** `docs/team/<ekip>.json` (yerel, commit edilmez), `node scripts/keel.mjs team`
<!-- @end-profile -->

<!-- @profile:full -->
### Keel bileşeni
- **Resmî:** Keel bileşeni
- **Tanım:** Keel'in kendi işleyişi ve bakımı için olan skill; türü `component`.
- **Kullanılmaz:** sistem skilli, iç skill
- **Nerede:** `.agents/rules/skills.rules`, `skills/`
<!-- @end-profile -->

<!-- @profile:full -->
### Kapasite
- **Resmî:** kapasite (üretilen yetenek)
- **Tanım:** Proje işinde kullanılmak üzere üretilmiş domain/süreç yeteneği; türü `capability`.
- **Kullanılmaz:** ürün skilli, iş skilli
- **Nerede:** `.agents/rules/skills.rules`
<!-- @end-profile -->

### Keel kilidi
- **Resmî:** Keel kilidi (`.agents/keel.lock.json`)
- **Tanım:** Projeye Keel'in hangi sürümünden hangi dosyanın hangi içerikle (SHA-256) yazıldığının kaydı; yükseltme dokunulmamış dosyayı buradan tanır.
- **Kullanılmaz:** künye (künye `agent.config.json`'dır), Keel listesi, lock (Türkçe metinde tek başına)
- **Nerede:** `.agents/keel.lock.json`, `node scripts/keel.mjs status`, ADR 0016

### Sapma
- **Resmî:** sapma (drift)
- **Tanım:** Keel dosyasının projede kilitteki içerikten farklı olması veya silinmesi; yükseltme bunu ezmez, elle karar ister.
- **Kullanılmaz:** bozulma, kopya geride (o, Keel sürümünün eski olmasıdır)
- **Nerede:** `node scripts/keel.mjs status`, `keel session open` → Keel kilidi satırı

### Delegasyon ağacı
- **Resmî:** delegasyon ağacı
- **Tanım:** Ana ajanın alt ajanlara devrettiği iş ağacı; sınırı ekip sözleşmesi çizer, örneğini çalışma zamanı kurar (derinlik 3: ana ajan → takım lideri/usta → çırak; çırak açmaz).
- **Kullanılmaz:** ajan hiyerarşisi, alt ajan zinciri, agent tree
- **Nerede:** `TEAM.md` §4, ADR 0012, ADR 0057

<!-- @profile:full -->
### Sprint
- **Resmî:** sprint
- **Tanım:** Alt dilimlerin hedef + kapasite (S/M/L) + kapı + demo ile gruplandığı teslim birimi.
- **Kullanılmaz:** iterasyon, koşu, döngü (planlamada)
- **Nerede:** `templates/sprint.md`, `docs/sprint-*.md`
<!-- @end-profile -->

<!-- @profile:full -->
### Anchor
- **Resmî:** anchor (`@id`)
- **Tanım:** Şablondaki bölümü makine tarafından bulunur kılan işaret.
- **Kullanılmaz:** etiket, marker, placeholder (placeholder ayrı şey)
- **Nerede:** `templates/`, `node scripts/keel.mjs fill`
<!-- @end-profile -->

<!-- @profile:full -->
### Placeholder
- **Resmî:** placeholder
- **Tanım:** Doldurulmayı bekleyen alan: `{{ANS:KEY}}` veya `(doldurulacak)`.
- **Kullanılmaz:** boşluk, TODO
- **Nerede:** `templates/`, `.agents/schemas/`
<!-- @end-profile -->

<!-- @profile:full -->
### Şema
- **Resmî:** şema (`.agents/schemas/*.json`)
- **Tanım:** Bir şablonun sorularını, anchor anahtarlarını ve çıktı yolunu tanımlayan dosya.
- **Kullanılmaz:** config, ayar dosyası
- **Nerede:** `.agents/schemas/`
<!-- @end-profile -->

<!-- @profile:full -->
### Persona
- **Resmî:** persona
- **Tanım:** Bir rolün yetki, çıktı ve yasak sınırını tanımlayan kısa dosya.
- **Kullanılmaz:** agent karakteri, bot kişiliği
- **Nerede:** `.agents/personas/`
<!-- @end-profile -->

## Ajan için okunabilir adlandırma

Metni ilk kez ve bağlamsız okuyan bir dil modeli yanlış yorumlamasın diye:

- Bir kavramın tek adı olur; aynı şeye ikinci ad verme, aynı adı iki şeye kullanma.
- Tür ile özel ad ayrı yazılır: `kind` türü söyler (`Keel`, `project`), "Keel" bir Keel'in adıdır.
- Kullanıcıya görünen metinde "Keel" ve "ürün", künye ile kodda `Keel` ve `project` yazılır.
- "Bu proje", "burası", "kök" yerine hangisi olduğunu yaz: Keel ya da ürün. Miras yüzünden ikisi birbirine benzer.
- Kural, nerede geçerli olduğunu ve uymayınca ne olduğunu söyler: uyarı mı, kapı mı.
- Hata mesajı sorunun yanında çalıştırılacak komutu verir.

## Yasaklı ifadeler

- "TODO", "daha sonra doldurulacak", "TBD" — yerine `[?]` + `CONTEXT.md` → Açık sorular.
- "gerekirse", "uygun şekilde", "best practice" — yerine ölçülebilir koşul yaz.
- Türkçe metin içinde İngilizce başlık (dosya/komut adları hariç).
