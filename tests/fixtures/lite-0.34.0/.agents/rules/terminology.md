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

### Kit
- **Resmî:** kit (agent-env-setup)
- **Tanım:** Ajanların çalışma düzenini tanımlayan dosya bütünü; projelere kopyalanır.
- **Kullanılmaz:** framework, şablon seti, iskelet (tek başına)
- **Nerede:** `AGENTS.md`, `README.md`

### Dilim
- **Resmî:** dilim
- **Tanım:** Doğrulanabilir tek iş birimi; `lifecycle.md` plan adımının çıktısı.
- **Kullanılmaz:** task, görev paketi, adım (plan içinde)
- **Nerede:** `.agents/workflows/lifecycle.md`, `CONTEXT.md`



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





### Kit kilidi
- **Resmî:** kit kilidi (`.agents/kit.lock.json`)
- **Tanım:** Projeye kitin hangi sürümünden hangi dosyanın hangi içerikle (SHA-256) yazıldığının kaydı; yükseltme dokunulmamış dosyayı buradan tanır.
- **Kullanılmaz:** kart (kart `agent.config.json`'dır), kit listesi, lock (Türkçe metinde tek başına)
- **Nerede:** `.agents/kit.lock.json`, `node scripts/kit.mjs status`, ADR 0016

### Sapma
- **Resmî:** sapma (drift)
- **Tanım:** Kit dosyasının projede kilitteki içerikten farklı olması veya silinmesi; yükseltme bunu ezmez, elle karar ister.
- **Kullanılmaz:** bozulma, kopya geride (o, kit sürümünün eski olmasıdır)
- **Nerede:** `node scripts/kit.mjs status`, `kit.mjs open` → Kit kilidi satırı

### Delegasyon ağacı
- **Resmî:** delegasyon ağacı
- **Tanım:** Ana ajanın alt ajanlara devrettiği iş ağacı; sınırı ekip sözleşmesi çizer, örneğini çalışma zamanı kurar (derinlik 2).
- **Kullanılmaz:** ajan hiyerarşisi, alt ajan zinciri, agent tree
- **Nerede:** `TEAM.md` §4, ADR 0012






## Yasaklı ifadeler

- "TODO", "daha sonra doldurulacak", "TBD" — yerine `[?]` + `CONTEXT.md` → Açık sorular.
- "gerekirse", "uygun şekilde", "best practice" — yerine ölçülebilir koşul yaz.
- Türkçe metin içinde İngilizce başlık (dosya/komut adları hariç).
