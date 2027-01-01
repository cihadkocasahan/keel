# İş sırası

> Odak ve öncelik kaydı (ADR 0023, `skills/odak-sira/SKILL.md`). Komut: `node scripts/keel.mjs queue`.
> Elle de düzenlenebilir; satır biçimi: `- [P1] iş · eklendi 2026-12-12`. Tek aktif iş; yeni istek sıraya girer, aktif bitmeden ona geçilmez (R9).

<!-- queue:last-id 135 -->

## Aktif

<!-- tek iş; doğrulanıp bitmeden başka konuya geçilmez -->

## Sırada

<!-- öncelik P0 > P1 > P2; her iş bitince sırayı mevcut duruma göre yeniden düzenle -->

## Değerlendirilecek

<!-- arada söylenenler: zamanı gelince sıraya al ya da gerekçeyle bırak -->

## Bitti

<!-- son 50 -->
- [x] Q-135 payload'a workstyle.mjs ekle (lite kurulumda open.calisma import hatasi) · eklendi 2027-01-01 · bitti 2027-01-01
- [x] Q-134 delegasyon derinligi 3: ADR 0057 + orchestration/adapters/terminology guncelleme · eklendi 2027-01-01 · bitti 2027-01-01
- [x] Q-133 workstyle auto modu: ajan iş bazında orkestratör kararı versin · eklendi 2027-01-01 · bitti 2027-01-01
- [x] Q-132 Kalıcı çalışma tarzı: orkestratör modu (ADR 0056) · eklendi 2027-01-01 · bitti 2027-01-01 · not: workstyle + open satiri + orchestration 1b; d6c22fc
- [x] Q-127 Atlanan 15 bagli projeyi calisma agaci temizlenince yukselt: keel upgrade --all --dry-run, sonra proje proje · eklendi 2026-12-31 · bitti 2027-01-01 · not: 15 proje 0.64.1'e yukseltildi; fix-links 7 kirli repoda kullanici degisiklikleri yuzunden bekliyor
- [x] Q-131 keel update: npm github: kisayolu baglanti hatasinda SSH'ye dusup yaniltici 'Permission denied (publickey)' veriyor; git+https adresi ve bir yeniden deneme · eklendi 2026-12-31 · bitti 2027-01-01 · not: git+https spec + tek retry; 898a460
