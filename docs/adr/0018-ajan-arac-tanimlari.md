<!-- template: adr | schema: adr | üretim: scripts/fill.ps1 -Schema adr -Out docs/adr/NNNN-slug.md -->
# ADR 0018 — Ajan araçlarının tanımları kit tarafından kurulur

- **Tarih:** 2026-12-12
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Kit tek kaynak olarak `AGENTS.md` ve `skills/` tutar (ADR 0001); her ajan aracı bunları kendi yerinden okur. Claude Code `.agents/skills` okumaz, `.claude/skills` ister; Kiro `.kiro/skills`; Codex, Antigravity ve Devin `.agents/skills`. Claude Code ve Codex'in `SessionStart` hook'u var (`.claude/settings.json`, `.codex/hooks.json`; düz stdout bağlama girer). Bu tanımlar şimdiye kadar elle (`link-skills.mjs`) ya da hiç kurulmuyordu; kurulmuş projede biri silinince fark edilmiyordu. Kullanıcı kit ve ürünlerinde araçlara özel tanımların da hizalanmasını istedi.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
`scripts/lib/tools.mjs` araç tablosunu tutar ve iki yüzey kurar: (1) skill köprüsü: `skills/`'e sembolik bağ (Windows'ta junction) `.claude/skills`, `.agents/skills`, `.kiro/skills`; makineye özel, `.gitignore`'a girer; gerçek dizin ve başka yere giden bağ ezilmez. (2) Oturum açılış hook'u: Claude Code ve Codex için `SessionStart` → `node <bin>/kit.mjs open --hook` (`<bin>` lite'ta `.agents/bin`, full ve kitte `scripts`); var olan ayara dokunmadan girdi eklenir, yalnız kitin girdisi (`kit.mjs open`) güncellenir, okunamayan JSON elle bırakılır. `open --hook` çıkışı hep 0 verir, oturumu durdurmaz. Kurulum (lite, full) ve her `upgrade`/`adopt` bunu sürümden bağımsız hizalama adımı olarak çalıştırır (`reconcile.mjs`, planda `[hizala]`); `open`'ın `Kit hizası` satırı eksik tanımı da sayar. Proje `agent.config.json` → `agentTools` ile araç listesini daraltabilir. Kiro ve Antigravity `AGENTS.md`'yi kendisi okur; hook biçimleri araştırmada doğrulanmadığı için dosya üretilmez. Kit deposu da aynı tanımları taşır.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
Her araç için kopya talimat dosyası (`CLAUDE.md`, `.kiro/steering`): ADR 0001'e aykırı, iki kaynak sapar. Köprüleri commit etmek: Windows junction'ı git'te taşınmaz, makineye özeldir. Hook'u yalnız belgede anlatmak: elle kurulur, silinince fark edilmez. Kiro hook'u üretmek: biçim doğrulanmadı, yanlış dosya sessizce çalışmaz.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
Yeni ve yükseltilen her proje Claude Code ve Codex'te oturum açılışında açılış raporunu ve kit hizasını kendiliğinden görür (Codex'te proje güvenilir olmalı). Skill'ler her araçta tek kaynaktan görünür. Hook komutu proje kökünden çalışır; araç alt klasörde açılırsa hook düşer ama oturum sürer. Yeni araç eklemek `TOOLS` tablosuna bir satırdır. `link-skills.mjs` aynı fonksiyonu kullanır, elle kurmak için kalır.
<!-- @end -->
