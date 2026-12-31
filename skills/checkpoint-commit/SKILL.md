---
name: checkpoint-commit
description: "Her biten adımı kapılardan geçirip commitler: verify, index, handoff denetimi, seçili dosyalar, İngilizce mesaj ve bellek notu tek komutta (checkpoint). Paralel oturumda kapsamlı commit, milestone kapanışında tek arşiv. 'Commit at', 'adımı kaydet', 'milestone kapat' dendiğinde ve her dilim bitişinde kullanılır."
metadata:
  version: 0.5.0
  updated: 2026-12-23
  based_on: keel-akis, .agents/workflows/orchestration.md §2 ve §7
---

# Checkpoint Commit — adım commit'i

> Orkestratör: `skills/keel-akis/SKILL.md`. Commit elle `git commit` ile değil `checkpoint` ile atılır; kapılar orada koşar.

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Bir adım, dilim ya da düzeltme bittiğinde (her adım ayrı commit)
- Milestone veya sprint kapanışında (sprint için `sprint close` bunu kendisi çağırır)
- Keel hizalamasından gelen değişiklikleri ayrı commit'e almak gerektiğinde
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `git status --short` (yalnız bu adımın dosyaları seçilir)
- Varsa oturum kimliği (`session start` çıktısı)
- Adımın İngilizce tek satır özeti
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Adımın testini/derlemesini `node scripts/keel.mjs step run -- <komut>` ile koş; kırmızıysa commit yok. Kod içeren feat, fix, refactor ve perf commit'i bu kanıtı ister; gerçekten test yoksa `--no-tests "<neden>"`. Commit'i `--instruction T-…` ile bağla (tek açık talimat kendiliğinden bağlanır); kapalı talimata commit bağlanmaz: aynı iş sürüyorsa `instruction reopen T-… --note`, ayrı istekse `instruction add`. Kod işi ayrıca sıradaki bir işe ya da açık sprint'e bağlanır (ADR 0041): aktif iş ve sprint `Work:` satırına kendiliğinden yazılır, başkası için `--work Q-NNN`, küçük iş için `--trivial "<neden>"` (en çok 100 kod satırı; `feat` kodunda geçmez, kodda test kanıtı yine istenir; ADR 0054). Aynı hata iki kez birebir tekrarlanırsa dur, kanıtı yaz, tek soru sor (orkestrasyon §3).
2. Kod/kontrat değiştiyse aynı adımda dokümanı güncelle (`docs-sync`), `CHANGELOG.md` → `[Unreleased]` satırını ekle ve bu dosyaları `--files` listesine koy.
3. Önce dene: `node scripts/keel.mjs checkpoint --message "<feat|fix|docs|chore>: <özet>" --files <a,b> --dry-run`.
4. Committer guard (ADR 0034): commit'ten önce etkin git kimliği denetlenir. Ajan adı ya da eksik kimlik varsa makine kaydı (`keel.mjs committer --name --email` ile bir kez sorulur) depo yerel config'ine yazılır; kayıt da yoksa commit durur. `KEEL_ALLOW_AGENT_COMMITTER=1` yalnız acil geçiştir, rutin kullanma. Kayıtlı kimlikten farklı bir insan adında commit durur: kullanıcıya sor, onayı `keel.mjs committer --approve --by <kullanıcı>` ile yaz; kendin onaylama.
5. Sonra commit: aynı komut `--dry-run` olmadan. Komut sırayla `verify` → `index` → handoff denetimi → doküman kapısı → commit → bellek notu çalıştırır; kapı kırmızıysa commit atmaz. `--files` ile seçici commit'te `verify` yalnız seçilen dosyaların bulgularını ölçer (ADR 0035): seçilmeyen kirli dosyanın hatası bu commit'i durdurmaz; kusur seçilen dosyadaysa (WARN dahil) durur. `--all` tüm depoyu ölçer. Doküman kapısı yalnız seçilen dosyalara bakar: seçilen dokümanda kırık yol, kod var doküman yok, kod içeren `feat`/`fix`'te `CHANGELOG.md` yok. Doküman gerçekten gerekmiyorsa `--no-docs "<neden>"` (gerekçe commit gövdesine girer). Adım bir talimat defteri kaydına dayanıyorsa `--instruction T-…` ver: kimlik defterde olmalı, commit gövdesine `Talimat:` satırı yazılır; CHANGELOG satırının sonuna da `(T-…)` ekle. `CONTEXT.md` seçilirse devir notu (`docs/handoff.md`) eşitlenip commit'e eklenir. Commit gövdesine izlenebilirlik trailer'ları otomatik yazılır (ADR 0033): `Session: <oturum kimliği|none>`, `Agent: <ajan>` (oturum ajanı ya da `AI_AGENT`), aktif iş varsa `Work: Q-NNN`; `git log --grep "Session: <kimlik>"` oturumun commit'lerini verir, oturumsuz commit `Session: none` ile açık kalır.
6. Paralel oturumdaysan kapsamını ver: `--session-id <kimlik>`; dosya listesi uzunsa `--files-from <liste>`. İzole oturumda komutu kendi çalışma ağacında çalıştır (başka ağaçtan reddedilir); commit oturumun dalına gider. Oturum ağaçta tekse `CHANGELOG.md` ve `INDEX.md` kapsam istemeden commit'e girer; `feat`/`fix` kodunda `CHANGELOG.md` zorunludur. Ağacı başka oturum da kullanıyorsa ya da oturum izoleyse ikisi de girmez: kod için `--no-docs "<neden>"` ya da kapsamındaki `docs/` dosyası; `INDEX.md` son oturum kapanırken tazelenir. `CONTEXT.md` ve devir dosyaları her durumda kapanışta yazılır. Kapsam yetmezse oturumu kapatma: `session heartbeat --id <kimlik> --scope <yol,...>` ekler.
7. Milestone kapanışı: `node scripts/keel.mjs checkpoint --all --milestone "<ad>" --message "<özet>"` (tek arşiv ve devir kaydı).
8. Keel hizalaması bekleyen dosyaları kendi işinle karıştırma: ayrı `chore: align project with agent Keel` commit'i (orkestrasyon §7).
9. `git status --short` temiz mi bak; kalan dosya bu adımın değilse dokunma.
10. Commitlenen adım aktif işi bitirdiyse `node scripts/keel.mjs queue done --note "<kanıt>"`; sırayı yeniden düzenleyip sıradakine geç (`odak-sira`).
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Kapılardan geçmiş tek commit (mesaj İngilizce, Conventional Commits: `type(scope): summary` — tipler `feat|fix|chore|docs|refactor|test|perf|ci|build|style|revert`; gövdede "why")
- Konu ile karar/iş bağı: ADR'ye dayanan işte `… (ADR 00NN)`, sprint diliminde `… (SPR-NNN)` ya da `(sprint-NNN)`, talimat defteri kaydında `--instruction T-…` (gövdeye `Talimat:` satırı yazılır). Eşleştirme `keel.mjs graph` ve ADR/sprint listelerinde yapılır; denetim bu referanslara bakar.
- Güncel `INDEX.md` ve bellek notu (`.agentwork/memory`, varsa mem0)
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Test/derleme yeşil
- [ ] `checkpoint` kapıları geçti (verify 0 FAIL)
- [ ] Yalnız bu adımın dosyaları committe
- [ ] `CHANGELOG.md` güncel
- [ ] Neyi atladım: bu değişiklik neyi bozabilir, belge ve test dışında ne eksik?
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- `git add -A` ile başka ajanın dosyalarını almak
- Kırmızı kapıyla `--no-verify` commit atmak
- Birden çok adımı tek dev commit'e yığmak
- Sır içeren dosyayı commitlemek
- Commit mesajına/gövdesine ajan imzası ya da trailer'ı eklemek (`Generated with …`, `Co-Authored-By: <ajan>`; R13, ADR 0034)
<!-- @end -->

## 7. Referanslar
<!-- @id:REFS @required:false -->
- `.agents/workflows/orchestration.md` §2 (seçici commit) ve §7 (Keel commit'i)
<!-- @end -->
