# AGENTS.md — Eski Lite

Bu dosya bu projeye giren **her AI ajanın** ilk okuduğu sözleşmedir.

## 1. Oturum Açılışı (Session Openup)

İşe başlamadan ve devir alırken [.agents/workflows/orchestration.md](.agents/workflows/orchestration.md) kurallarını uygula.

1. `AGENTS.md` ve `CONTEXT.md` dosyalarını oku.
2. **İlk komut:** `node scripts/kit.mjs open --task "<kullanıcının isteği>"`. Çıktıdaki `Stack / Skill / Ekip / Mod / Eksik` satırını ilk cevabına **aynen** koy; `Skill: yok` diyorsa skill uydurma (`skills/README.md`). `Denetim` BAŞARISIZ ise yeni işe başlamadan onu düzelt.
3. Çıktıdaki `Platform` satırının gösterdiği adaptörü oku; platform belirlenmediyse `.agents/adapters/README.md` tablosundan kendininkini seç (yoksa `_template.md` ile ekle — kopya talimat dosyası üretme).
4. Eksik bilgiyi uydurma: `[?]` ile işaretle ve `CONTEXT.md` → Açık sorular'a yaz. Alt ajan aracın yoksa seri ilerle ve bunu raporda yaz.
5. Bitirmeden önce `node scripts/kit.mjs verify` (`scripts\verify.ps1` ile aynı denetim). Node yoksa ölçemediğini risk olarak yaz; "doğrulandı" deme.
6. Paralel çalışma veya devir varsa `scripts/session.ps1 -Action List` ve `git status --short` ile kapsamı kontrol et (ayrıntı: orkestrasyon §2).

## 2. Değişmez kurallar

- **Single Source of Truth:** Çalışma kökü yalnız bu proje klasörüdür.
- **Branch + Commit:** `develop` = günlük iş; `master` = milestone kapanınca merge + tag (`main` dalı kullanılmaz).
- **Sır Yazma:** Token, parola, API anahtarı, `.creds`/`.env` içeriği asla commitlenmez ve dokümana/loga yazılmaz.
- **Paralel Koordinasyon:** Başlamadan `scripts\session.ps1 -Action Start -Agent "<ad>" -Scope "<kapsam>"` çalıştır; bitince `-Action End` ile kapat.
- **Kendi Kendini Genişletme:** Runtime'ına özel ihtiyacın varsa `.agents/adapters/<runtime>.md` oluştur ve `.agents/adapters/README.md` tablosuna işle.
- **Orkestrasyon (Ekip / Subagent / Loop):** `.agents/workflows/orchestration.md` ve `teams/project-delivery/TEAM.md` zorunludur: 2+ bağımsız modülde subagent/swarm (derinlik max 2), `Review`/`Release` için bağımsız inceleyici (`implementer != reviewer`), hata durumunda 2 tekrar kilidili doğrulama döngüsü uygula; milestone kapanışında `scripts\checkpoint.ps1 -All -Milestone "<ad>" -Message "<özet>"` ile otomatik handoff arşivle.
- **Kullanıcı Profili ve İsterler:** `.agents/user-profile.md` içindeki tarz ve öncelikleri (`P0`/`P1`) işe başlarken oku; yeni bir tercih veya ister geldiğinde güncelle (sohbet bölünse de kaybolmasın).
- **Doğrulamasız Bitiş Yok:** `scripts\verify.ps1` FAIL vermeden ve `scripts\doc-check.ps1` ile kod-doküman senkronu kontrol edilmeden iş "bitti" sayılmaz. Hedefte dokümantasyon düzeni mutlaka seçilir (varsayılan standart: `mkdocs` → `scripts\docs-site.ps1 -Action Init`; özel düzen varsa `AGENTS.md`'ye yazılır). Kod/kontrat değişince ilgili `docs/*.md` sayfası güncellenir (`mkdocs.yml` varsa `scripts\docs-site.ps1 -Action Build`). Dokümana yalnız diskte var olan yollar ve ölçülmüş çıktılar yazılır.
- **Kesintisiz Bitir, Kısa Yaz:** Teknik adımlarda onay isteme veya işi yarım bırakıp sorma; uçtan uca bitir, doğrula ve sonucu kısa raporla (uzun anlatımla context şişirme). Yalnız geri alınamaz yıkıcı işlem, kapsam değişikliği veya iş kararı varsa tek soru sor.
- **Odak Kilidi (Daldan Dala Atlama Yok):** Aktif iş bitip doğrulanmadan farklı konuda yeni istek gelirse elindekini yarım bırakma; yeni isteği `.agents/user-profile.md` → `Bekleyen Kuyruk` altına öncelik sırasıyla (`P0`/`P1`/`P2`) not et, mevcut işi bitirip sonra kuyruktan devam et (kullanıcı açıkça "elindekini durdur" demedikçe).

## 3. Komutlar

```powershell
# Açılış raporu + denetim (tek bağımlılık: Node; PowerShell gerekmez)
node scripts/kit.mjs open --task "<istek>"
node scripts/kit.mjs verify
node scripts/kit.mjs status   # kit dosyalarında sapma (kilit: .agents/kit.lock.json)

# Oturum açılış özeti (ayrıntılı, PowerShell)
powershell -ExecutionPolicy Bypass -File scripts\sync-context.ps1 -Mode Open

# Dizin + bütünlük/doğruluk denetimi
powershell -ExecutionPolicy Bypass -File scripts\index.ps1
powershell -ExecutionPolicy Bypass -File scripts\verify.ps1

# Oturum kapanış kontrolü
powershell -ExecutionPolicy Bypass -File scripts\sync-context.ps1

# Stack doğrulaması (generic)
# Projenin build / test komutlarini buraya ekle
```

## 4. Proje Bölümü & Skill Referansları

- **Stack:** `generic`
- **Tür:** `generic`
- **Kaynak Kit:** `agent-env-setup` (`$env:AGENT_KIT_DIR\scripts\sync-kit.ps1 -External .` ile güncellenir)
- **Skill seçimi:** `node scripts/kit.mjs open` proje (`skills/`) ve makinedeki global skill dizinlerini tarar, işe uyanı raporlar. Listede olmayan skill'i varsayma; uyan yoksa `Skill: yok` yaz (ayrıntı: `skills/README.md`).
- Proje özelinde tekrarlayan işler için `skills/<skill>/SKILL.md` ekle; platform dizinlerine köprü: `node scripts/link-skills.mjs`.
- `.agents/project-workflow.json` içindeki ekip ve doğrulama adımlarını işe başlamadan oku.

## 6. Bitirme kriteri

- [ ] İlgili test/derleme/lint komutları yeşil.
- [ ] `CONTEXT.md`, `CHANGELOG.md` ve gerekiyorsa `docs/handoff.md` güncel.
- [ ] `scripts\verify.ps1` → `0 FAIL`.
- [ ] Oturum kimliğiyle devir kaydı yazıldı ve kapsam serbest bırakıldı.