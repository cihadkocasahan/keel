<!-- template: adr | schema: adr | üretim: scripts/fill.ps1 -Schema adr -Out docs/adr/NNNN-slug.md -->
# ADR 0017 — Proje dal stratejisi seçimi

- **Tarih:** 2026-12-12
- **Durum:** Kabul edildi; alan, kurulum, denetim, hizalama ve sprint kapanışı uygulandı (2026-12-12)

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Kit tek dal kuralı taşıyordu: R8 (`develop` = günlük iş, `master` = milestone kapanınca merge + tag, `main` yok). Bu kural kitin kendi deposu için doğru, ancak kitin ürettiği her projeye aynı biçimde dayatılıyordu. Kullanıcı SDLC kapsamında farklı dal kararlarını projede seçebilmek istedi: küçük ve tek geliştiricili işlerde trunk tabanlı akış, sürüm dalı gereken işlerde gitflow. Seçim hiçbir yerde kayıtlı değildi; `init --git` hep `master` + `develop` kuruyor, `align --normalize-branches` hep `develop` açıyor, `verify` dalları hiç bilmiyordu. Sprint kapanışında hangi dala merge edilip nereye tag atılacağı da bu seçime bağlı olacak (sprint open/close adımı).
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Projenin dal stratejisi künyede tek alanla tutulur: `agent.config.json` → `branchStrategy`. Değerler: `develop-master` (varsayılan; bugünkü R8), `trunk` (tek dal `master`, kısa ömürlü dal aynı gün birleşir, sürüm `master` üzerinde tag), `gitflow` (`develop` + `feature/*`; kapanışta `release/<sürüm>` → `master` merge + tag → `develop` geri merge; `hotfix/*` `master`'dan). Hiçbir strateji `main` kullanmaz. Seçim kurulumda yapılır: `kit.mjs init --branch-strategy <ad>`; yeniden üretim tarifi cevap dosyasında `BRANCH_STRATEGY` verebilir; seçim yoksa künyedeki değer, o da yoksa varsayılan yazılır. Değer kilitteki init cevaplarına da girer. `init --git` stratejinin dallarını kurar ve iş dalına geçer. `align` raporu ve `--normalize-branches` stratejinin dallarını izler. `verify` R34 (`branch-strategy`) geçersiz değeri FAIL, seçimle çelişen dalı (trunk'ta `develop`) WARN sayar; eksik dal ve `main` yalnız `open` ve `align` raporunda bilgi olarak görünür, çünkü `checkpoint` sıkı denetimle çalışır ve eski projeleri durdurmamalı. Mantık tek modülde: `scripts/lib/branch.mjs`. Lite projelerde eksik R34 satırı 0.35.0 göçüyle `audit.rules` dosyasına eklenir.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
1) R8'i tek kural olarak bırakmak: kullanıcının istediği seçimi vermez. 2) Stratejiyi yalnız `AGENTS.md` metninde anlatmak: makine okuyamaz, kurulum ve kapanış komutları ona uyamaz. 3) Eksik dalı `verify` WARN'ı yapmak: `checkpoint` sıkı denetimde WARN'ı kırmızı saydığından `develop` dalı olmayan her eski proje commit atamaz hâle gelirdi. 4) Trunk'ta `main` kullanmak: ekosistemde yaygın, ancak kitin `main` yok kuralını ve mevcut projeleri böler; dal adı ayrı bir alan olarak ileride eklenebilir.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
Olumlu: dal kararı projede kayıtlı ve makine okur; kurulum, hizalama, denetim ve açılış özeti aynı kaynaktan okur; `kit.mjs sprint close` merge ve tag hedefini buradan alır (develop-master: `master`'a merge + tag; trunk: `master` üzerinde tag; gitflow: `release/sprint-NNN` → `master` + tag → `develop` geri merge). Uzak depoya push yapılmaz. Olumsuz: üç akışın her birinin kapanış adımı ayrı test ister; `trunk` ve `gitflow` projelerinde yönetilen bloktaki genel metin ajanı künyeye bakmaya yönlendirir, proje özel metin taşımaz. Geri dönüş maliyeti düşük: alan yoksa davranış bugünküyle aynıdır.
<!-- @end -->
