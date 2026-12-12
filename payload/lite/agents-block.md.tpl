## 1. Oturum Açılışı (Session Openup)

İşe başlamadan ve devir alırken [.agents/workflows/orchestration.md](.agents/workflows/orchestration.md) kurallarını uygula.

1. `AGENTS.md` ve `CONTEXT.md` dosyalarını oku.
2. **İlk komut:** `node .agents/bin/kit.mjs open --task "<kullanıcının isteği>"`. Çıktıdaki `Stack / Skill / Ekip / Mod / Eksik` satırını ilk cevabına **aynen** koy; `Skill: yok` diyorsa skill uydurma (`skills/README.md`). `Denetim` BAŞARISIZ ise yeni işe başlamadan onu düzelt.
3. Çıktıdaki `Platform` satırının gösterdiği adaptörü oku; platform belirlenmediyse `.agents/adapters/README.md` tablosundan kendininkini seç (yoksa `_template.md` ile ekle — kopya talimat dosyası üretme).
4. Eksik bilgiyi uydurma: `[?]` ile işaretle ve `CONTEXT.md` → Açık sorular'a yaz. Alt ajan aracın yoksa seri ilerle ve bunu raporda yaz.
5. Bitirmeden önce `node .agents/bin/kit.mjs verify`. Node yoksa ölçemediğini risk olarak yaz; "doğrulandı" deme.
6. Paralel çalışma veya devir varsa `node .agents/bin/kit.mjs session list` ve `git status --short` ile kapsamı kontrol et (ayrıntı: orkestrasyon §2).

## 2. Değişmez kurallar

- **Single Source of Truth:** Çalışma kökü yalnız bu proje klasörüdür.
- **Dal stratejisi:** `agent.config.json` → `branchStrategy` (ADR 0017). `develop-master` (varsayılan): `develop` = günlük iş, `master` = sprint/milestone kapanınca merge + tag. `trunk`: tek dal `master`, kısa ömürlü dallar aynı gün birleşir, sürüm `master` üzerinde tag. `gitflow`: `develop` + `feature/*`, kapanışta `release/<sürüm>` → `master` merge + tag → `develop` geri merge, `hotfix/*` `master`'dan. Hiçbirinde `main` kullanılmaz. Dal açıp birleştirmeden önce stratejiyi oku; `open` eksik dalı gösterir.
- **Sır Yazma:** Token, parola, API anahtarı, `.creds`/`.env` içeriği asla commitlenmez ve dokümana/loga yazılmaz.
- **Paralel Koordinasyon:** Başlamadan `node .agents/bin/kit.mjs session start --agent "<ad>" --scope "<kapsam>"` çalıştır; bitince `session end --id <kimlik>` ile kapat.
- **Kendi Kendini Genişletme:** Runtime'ına özel ihtiyacın varsa `.agents/adapters/<runtime>.md` oluştur ve `.agents/adapters/README.md` tablosuna işle.
- **Orkestrasyon (Ekip / Subagent / Loop):** `.agents/workflows/orchestration.md` ve `teams/project-delivery/TEAM.md` zorunludur: 2+ bağımsız modülde subagent/swarm (derinlik max 2), `Review`/`Release` için bağımsız inceleyici (`implementer != reviewer`), hata durumunda 2 tekrar kilidili doğrulama döngüsü uygula; milestone kapanışında `node .agents/bin/kit.mjs checkpoint --all --milestone "<ad>" --message "<özet>"` ile otomatik handoff arşivle.
- **Projeye Skill ve Ekip:** Tekrar eden iş, projeye özel kural ya da birlikte çalışan roller için elle SKILL.md yazma; `skills/skill-uretici/SKILL.md` adımlarıyla kit standardında üret (`new-skill`, `extend-skill`, `new-team`, `team`).
- **Kullanıcı Profili ve İsterler:** `.agents/user-profile.md` içindeki tarz ve öncelikleri (`P0`/`P1`) işe başlarken oku; yeni bir tercih veya ister geldiğinde güncelle (sohbet bölünse de kaybolmasın).
- **Doğrulamasız Bitiş Yok:** `node .agents/bin/kit.mjs verify` FAIL vermeden ve `node .agents/bin/kit.mjs doc-check` ile kod-doküman senkronu kontrol edilmeden iş "bitti" sayılmaz. Hedefte dokümantasyon düzeni mutlaka seçilir (varsayılan standart: `mkdocs` → `node .agents/bin/kit.mjs docs-site init`; özel düzen varsa `AGENTS.md`'ye yazılır). Kod/kontrat değişince ilgili `docs/*.md` sayfası güncellenir (`mkdocs.yml` varsa `node .agents/bin/kit.mjs docs-site build`). Dokümana yalnız diskte var olan yollar ve ölçülmüş çıktılar yazılır.
- **Kesintisiz Bitir, Kısa Yaz:** Teknik adımlarda onay isteme veya işi yarım bırakıp sorma; uçtan uca bitir, doğrula ve sonucu kısa raporla (uzun anlatımla context şişirme). Yalnız geri alınamaz yıkıcı işlem, kapsam değişikliği veya iş kararı varsa tek soru sor.
- **Odak Kilidi (Daldan Dala Atlama Yok):** Aktif iş bitip doğrulanmadan farklı konuda yeni istek gelirse elindekini yarım bırakma; yeni isteği `.agents/user-profile.md` → `Bekleyen Kuyruk` altına öncelik sırasıyla (`P0`/`P1`/`P2`) not et, mevcut işi bitirip sonra kuyruktan devam et (kullanıcı açıkça "elindekini durdur" demedikçe).

## 3. Komutlar

```powershell
# Açılış raporu + denetim (tek bağımlılık: Node; PowerShell gerekmez)
node .agents/bin/kit.mjs open --task "<istek>"
node .agents/bin/kit.mjs verify
node .agents/bin/kit.mjs status   # kit dosyalarında sapma (kilit: .agents/kit.lock.json)

# Kit yükseltmesi: open "Kit hizası" bekleyen değişiklik ya da "Kit güncellemesi" diyorsa veya kullanıcı isterse;
# "kit klasörü bilinmiyor" diyorsa kullanıcıya kit klasörünü sor, AGENT_KIT_DIR=<kit> ile tekrarla. Önce plan, sonra uygula;
# [manual] satırlarını çöz (.kit-new'i dosyayla birleştir, sonra sil), verify ile bitir, ayrı commit at.
node .agents/bin/kit.mjs upgrade --dry-run

# Projeye skill / türev / ekip (skills/skill-uretici/SKILL.md)
node .agents/bin/kit.mjs new-skill "<Ad>" --answers <json> --non-interactive
node .agents/bin/kit.mjs extend-skill <temel> "<Ad>" --non-interactive
node .agents/bin/kit.mjs new-team "<Ad>" --members a,b --non-interactive

# Sprint planlama (skills/sprint-plan/SKILL.md; sprint başına docs/sprint-NNN.md)
node .agents/bin/kit.mjs ask sprint --answers .answers/sprint-001.json
node .agents/bin/kit.mjs fill sprint --answers .answers/sprint-001.json --out docs/sprint-001.md
node .agents/bin/kit.mjs sprint open 001
node .agents/bin/kit.mjs sprint close 001 --dry-run   # sonra --dry-run olmadan: kapılar, milestone commit, merge + tag

# Oturum: ayrıntılı açılış, kayıt, adım commit'i (kapılar + handoff), kapanış
node .agents/bin/kit.mjs context open
node .agents/bin/kit.mjs session start --agent "<ad>" --scope "<kapsam>"
node .agents/bin/kit.mjs checkpoint --message "<özet>" --files <a,b>
node .agents/bin/kit.mjs session end --id <kimlik> --summary "<özet>" --next "<sıradaki>"
node .agents/bin/kit.mjs context close

# Dizin + doküman denetimi
node .agents/bin/kit.mjs index
node .agents/bin/kit.mjs doc-check

# Windows'ta aynı komutlar .agents\bin\*.ps1 sarmalayıcılarıyla da çalışır.

# Stack doğrulaması: bu dosyanın proje bölümünde
```

## 6. Bitirme kriteri

- [ ] İlgili test/derleme/lint komutları yeşil.
- [ ] `CONTEXT.md`, `CHANGELOG.md` ve gerekiyorsa `docs/handoff.md` güncel.
- [ ] `node .agents/bin/kit.mjs verify` → `0 FAIL`.
- [ ] Oturum kimliğiyle devir kaydı yazıldı ve kapsam serbest bırakıldı.
