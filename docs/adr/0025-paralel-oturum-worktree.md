<!-- template: adr | schema: adr | üretim: node scripts/kit.mjs adr new --title "<başlık>" [--answers <json>] (numara ve liste kendiliğinden) -->
# ADR 0025 — Paralel oturumlar için worktree ve kısa ömürlü dal

- **Tarih:** 2026-12-12
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Kitte paralel oturumlar (ADR 0015) aynı çalışma klasöründe ve aynı dalda çalışıyordu; birbirinden yalnız dosya kapsamı kilidiyle ayrılıyordu. Oturum kaydı `.agents/sessions.json` çalışma ağacına bağlıydı: ayrı klon ya da git worktree'deki oturum ötekini görmüyordu. Oturum yalnız o anki dalın adını not ediyordu, kendi dalı ve birleştirme adımı yoktu, herkes iş dalına doğrudan commit atıyordu. `checkpoint` tüm ağaçta `verify --strict` koştuğu için bir oturumun yarım işi ötekinin commit'ini durdurabiliyordu. `INDEX.md` gibi üretilen ortak dosyayı kapsamına almayan oturum commit atamıyordu. `sprint close` ve `align --normalize-branches` aktif oturum varken ortak ağaçta dal değiştirebiliyordu. Dal stratejisi (ADR 0017) oturumlarla hiç bağlı değildi.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Paralel oturum kendi git worktree'sinde ve kısa ömürlü dalında çalışır. `session start` başka aktif oturum varken (ya da `--isolate` ile) `.zwork/worktrees/<ajan>-<kısa kimlik>` altında bir çalışma ağacı ve `feature/<ajan>-<kısa kimlik>` dalı açar; dal, projenin dal stratejisinin iş dalından açılır (develop-master ve gitflow: `develop`, trunk: `master`). Tek oturumda ağaç açılmaz; `--no-isolate` kapatır. Oturum kaydı ve kilidi tektir: bağlı worktree'den çağrılan komutlar kaydı ana çalışma ağacındaki projeden okur (`scripts/lib/worktree.mjs` → `coordRoot`). Kapsam kilidi yerinde kalır ve birleştirme çakışmasına karşı erken uyarı işi görür. İzole oturum `checkpoint`'i yalnız kendi ağacında atar, commit oturumun dalına gider, kapılar o ağaçta koşar. Oturum içindeki commit'te `INDEX.md` kapısı koşmaz ve izole oturum `INDEX.md` seçemez; aynı ağaçtaki son oturum kapanırken (`session end`, izole oturumda birleştirmeden sonra) INDEX tazelenir ve yalnız o dosya commit edilir. `session end --merge` önce temiz ağaç ister, iş dalının yenilerini oturum dalına birleştirir, `verify --strict` koşar (`--skip-gates` atlar), kilit altında iş dalına `--no-ff` birleştirir (iş dalı hangi ağaçta çıkışlıysa orada, hiçbirinde değilse geçici ağaçta), ağacı ve birleşmiş dalı siler, kaydı `merge` alanıyla kapatır. Çakışmada birleştirmeyi geri alır, çakışan dosyaları yazar, oturumu açık bırakır (çıkış 2); zorla birleştirme yoktur. `--merge` olmadan `end` ağacı ve dalı bırakır; devralan `session start --from-handoff` ile aynı ağaçta sürer. Aktif oturum varken `sprint close` sürüm adımına geçmez, `align --normalize-branches` dal değiştirmez. Uzak depoya push yapılmaz.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
1) Her paralel oturum için ayrı klon: kayıt ve kilit klonlar arasında paylaşılamaz, birleştirme uzak depo üzerinden yapılmak zorunda kalır; kit push yapmaz. 2) Aynı ağaçta yalnız oturum başına dal: git aynı ağaçta tek dal çıkışına izin verir, oturumlar birbirinin dalını değiştirirdi. 3) Kaydı `.git/agent-kit/` altına taşımak: tüm okuyucuların (context, retro, checkpoint, milestone) yolunu ve eski projelerin kaydını değiştirirdi; ana ağaçtaki `.agents/sessions.json` aynı etkiyi geri uyumlu verir. 4) Oturum dalını iş dalına rebase etmek: geçmişi yeniden yazar, devralınan dalda tehlikeli; birleştirme commit'i güvenli ve izlenebilir. 5) Her zaman izole etmek: tek ajanlık sıradan işte gereksiz ağaç ve dal üretirdi.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
Olumlu: paralel oturumlar birbirinin yarım işinden etkilenmez; aynı dosyayı iki oturum ayrı dallarda değiştirirse çakışma birleştirmede açıkça yakalanır ve oturum açık kalır; birleştirme stratejinin iş dalına gider, sprint kapanışı aktif oturum varken dal değiştirmez; tek oturumun akışı değişmez. Olumsuz: izole ağaçta git dışı yerel dosyalar (skill köprüleri, `node_modules`) yoktur, gerekiyorsa ağaçta yeniden kurulur; ayrı klonlardaki (bulut) oturumlar birbirini hâlâ görmez, uzak dal ve push ayrı bir karardır; `CHANGELOG.md` ve devir dosyaları oturum commit'ine girmez, oturumlar kapandıktan sonra yazılır. Geri dönüş maliyeti düşük: `--no-isolate` eski davranıştır, kayıt biçimi yalnız alan ekler (`worktree`, `base`, `isolated`, `merge`).
<!-- @end -->
