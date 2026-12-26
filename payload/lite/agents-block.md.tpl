## 1. Oturum Açılışı (Session Openup)

1. **İlk komut:** `keel session open --task "<kullanıcının isteği>"`. Çıktıdaki `Stack / Skill / Ekip / Mod / Eksik` satırını ilk cevabına **aynen** koy; `Denetim` BAŞARISIZ ise yeni işe başlamadan onu düzelt.
2. Sonra orkestratörü izle: [skills/keel-akis/SKILL.md](skills/keel-akis/SKILL.md). Duruma uyan skill'i §3 dizininden seç ve onun adımlarını uygula. Bu dosya yalnız kurallar ve dizindir; ayrıntı skill'lerdedir.
3. Aracın skill'leri kendiliğinden yüklemiyorsa (ya da emin değilsen) seçtiğin `skills/<ad>/SKILL.md` dosyasını açıp oku; skill'i okumadan adımını tahminle yapma.
4. Eksik bilgiyi uydurma: `[?]` ile işaretle ve `CONTEXT.md` → Açık sorular'a yaz.

## 2. Değişmez kurallar

- **Single Source of Truth:** Çalışma kökü yalnız bu proje klasörüdür.
- **Dil Ayrımı (Kod İngilizce):** Kullanıcıya görünen metin ve dokümanlar Türkçe; kod, test dosyaları, betikler, dosya/klasör adları, tanımlayıcılar, komutlar ve commit mesajları istisnasız İngilizce yazılır.
- **Sır Yazma:** Token, parola, API anahtarı, `.creds`/`.env` içeriği asla commitlenmez ve dokümana/loga yazılmaz.
- **Doğrulamasız Bitiş Yok:** `node .agents/bin/keel.mjs verify` 0 FAIL ve `node .agents/bin/keel.mjs doc-check` temiz olmadan iş bitmiş sayılmaz; kod/kontrat değişince doküman aynı adımda güncellenir (`docs-sync`); `checkpoint` doküman ya da `--no-docs "<neden>"` olmadan kodu commitlemez.
- **Her Adım Commit:** Biten her adım `node .agents/bin/keel.mjs checkpoint` ile kapılardan geçip commitlenir (`checkpoint-commit`).
- **Dal stratejisi:** `agent.config.json` → `branchStrategy` (ADR 0017); dal açıp birleştirmeden önce `dal-stratejisi`. `main` dalı kullanılmaz.
- **Paralel Koordinasyon:** Başka ajanla çalışırken kapsamı `node .agents/bin/keel.mjs session start` ile al, `session end` ile bırak (`session-openup`, `session-close`).
- **Orkestrasyon (Ekip / Subagent / Loop):** [.agents/workflows/orchestration.md](.agents/workflows/orchestration.md) ve `teams/project-delivery/TEAM.md`: 2+ bağımsız modülde alt ajan (derinlik max 2), `Review`/`Release` için bağımsız inceleyici (`implementer != reviewer`), hatada 2 tekrar kilitli doğrulama döngüsü.
- **Kullanıcı Profili ve İsterler:** `.agents/user-profile.md` içindeki tarz ve öncelikleri (`P0`/`P1`) işe başlarken oku; yeni tercih veya ister gelince güncelle.
- **Kesintisiz Bitir, Kısa Yaz:** Teknik adımda onay isteme; uçtan uca bitir, doğrula, kısa raporla. Yalnız geri alınamaz işlem, kapsam değişikliği ya da iş kararında tek soru sor.
- **Talimat Defteri:** Talimatı işe başlamadan `keel.mjs instruction add` ile yaz; her commit açık bir `T-…` anar (`correct`, `reopen`).
- **Adım Atlanmaz:** Kod `keel.mjs step run -- <test>` kanıtı, yeni özellik README/kılavuz ister; seçimleri `step approve` ile kaydet. Eksikler: `step check`.
- **Karar Kaydı:** Ajanın verdiği her değerlendirme/karar `keel.mjs decision add --class ajan --what "<ne> → <sonuç>"` ile `docs/decisions.md`'ye yazılır; kayıt yoksa karar yoktur. Kullanıcıyı ilgilendiren yapısal karar ajana ait değildir, sorulur.
- **Odak Kilidi ve İş Sırası:** Tek aktif iş; bitmeden başka konuya geçme ("elindekini durdur" denmedikçe). Araya giren istek `keel.mjs queue add "<iş>" --p P0|P1|P2` (belirsizse `--later`); iş bitince sırayı yeniden düzenle (`odak-sira`). Kod commit'i `Q-…` ya da `SPR-…` anar.
- **Sürüm:** Sen öner (`keel.mjs release`), kullanıcı onaylar.
- **Kodlama:** UTF-8; ASCII dışı `.ps1` BOM'lu. Bozulmayı R36 durdurur (`keel.mjs encoding`).
- **Araç Disiplini:** Betik yazmadan önce: MCP aracı → Keel komutu → projenin kayıtlı aracı (`keel.mjs toolbox`) → stack aracı → yeni araç Node'da. İhtiyaç ikinci kez gelirse `keel.mjs toolbox new` ile kalıcı araca çevir (`arac-disiplini`).
- **Kendi Kendini Genişletme:** Tekrar eden iş, kural ya da rol için SKILL.md'yi `skill-uretici` ile üret; runtime ihtiyacında `.agents/adapters/<runtime>.md` ekle, `.agents/adapters/README.md` tablosuna işle.

## 3. Komutlar

Skill dizini (orkestratör `keel-akis`; her skill `skills/<ad>/SKILL.md`):

| Ne zaman | Skill | Ana komut (`node .agents/bin/` önekiyle) |
|---|---|---|
| Oturum başı, devir alındı, "nerede kaldık" | `session-openup` | `keel session open --task "<istek>"` · `keel.mjs session start` |
| Yeni istek, araya giren söz, "sıradaki ne" | `odak-sira` | `keel.mjs queue` · `queue add` · `queue done` |
| Betik yazmadan önce, tekrar eden iş | `arac-disiplini` | `keel.mjs toolbox` · `toolbox new` · `toolbox scan` |
| Bir adım bitti, commit, milestone | `checkpoint-commit` | `keel.mjs checkpoint --message "<özet>" --files <a,b>` |
| İş/oturum bitiyor, devir | `session-close` | `keel.mjs close` |
| Skill, plugin, MCP, ekip, hook gerekli mi | `proje-tarifi` | `keel.mjs capability list` |
| Sohbeti kaydet | `sohbet-kaydi` | `keel.mjs chat save --name <konu>` |
| `open` "Keel hizası" geride, yükseltme isteği | `keel-upgrade` | `keel.mjs upgrade --dry-run` |
| Kod/kontrat değişti, doküman, ADR | `docs-sync` | `keel.mjs doc-check` · `keel.mjs adr new --title` · `keel.mjs docs-site build` |
| Sprint planı, açma, kapama | `sprint-plan` | `keel.mjs fill sprint` · `keel.mjs sprint close <NNN> --dry-run` |
| Dal açma, birleştirme, sürüm | `dal-stratejisi` | `keel.mjs release` · `keel.mjs sprint close <NNN> --dry-run` |
| Tekrar eden iş, yeni skill/ekip | `skill-uretici` | `keel.mjs new-skill` · `keel.mjs new-team` · `keel.mjs team` |
| Tarif eksik; ürün kararları, alternatifler, mod | `proje-tarifi` → `kesif-gorusmesi` | `keel session open` · `keel.mjs discover` |
| Yükseltme sonrası `Denetim` FAIL/WARN, `[manual]`, kırılan | `upgrade-onarim` | `keel.mjs conform --fix` · `keel.mjs verify` |
| Keel standardına / tek dile uyum | `uyum-denetimi` | `keel.mjs conform` |
| Dile/teknolojiye özgü kod | stack paketi skill'i (open → Skill: satırı) | `keel.mjs packs` |
| `verify` kırmızı, kalite denetimi | `audit-triage` · `quality-review` | `keel.mjs verify --strict` |

`open` raporundaki `Skill:` satırı işe uyan stack ve proje skill'lerini ayrıca verir. Tüm komutlar: `node .agents/bin/keel.mjs help`. Windows'ta aynı komutlar `.agents\bin\*.ps1` sarmalayıcılarıyla da çalışır.

```bash
keel session open --task "<istek>"
node .agents/bin/keel.mjs verify

# Stack doğrulaması: bu dosyanın proje bölümünde
```

## 6. Bitirme kriteri

- [ ] İlgili test/derleme/lint komutları yeşil.
- [ ] `CONTEXT.md`, `CHANGELOG.md` ve gerekiyorsa `docs/handoff.md` güncel.
- [ ] `node .agents/bin/keel.mjs verify` → `0 FAIL`.
- [ ] Oturum kimliğiyle devir kaydı yazıldı ve kapsam serbest bırakıldı.
