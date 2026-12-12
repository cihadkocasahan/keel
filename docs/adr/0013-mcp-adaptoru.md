# ADR 0013 — Kit yönetimi MCP adaptörü: scriptler tek kaynak, MCP gözlem yüzeyi

- **Tarih:** 2026-11-16
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Hedef zincir: yeni proje aç → oturumda projeyi anlat → kite bağlan → kit ihtiyacı karşılıyorsa projeye özel yapıyı kur, karşılamıyorsa önce kiti genişlet (şablon/skill/ekip) → sonra projeye özel talimat, hook, skill ve platform bileşenlerini üret. Bugün bu zincir, ajanın oturum içinde `scripts/*.ps1` komutlarını tek tek çağırmasıyla yürüyor; her istemci (Claude Code, Zed, Codex) araçları farklı yoldan keşfediyor. MCP, araçları standart bir yüzeyle sunar; ancak MCP tek başına zinciri yürütmez — çağıran yine ajandır.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
MCP sunucusu `mcp/kit-server.mjs` olarak eklendi: stdio taşıma, **bağımlılıksız Node**, salt-okunur altı araç (`kit_status`, `kit_verify`, `kit_index_check`, `kit_skills`, `kit_teams`, `kit_bootstrap`) ve dört kaynak (`AGENTS.md`, `CONTEXT.md`, `INDEX.md`, `skills.rules`). Kural: **scriptler tek kaynak**; MCP yalnız çağırır ve çıktıyı UTF-8'e sabitler. Yazma işlemleri (`new-project`, `new-skill`, `sync-kit`) bu sürümde MCP'ye açılmadı; yazan adımlar istemci ajanın onayıyla script üzerinden yürür. Zincir sırası değişmedi: `kit_bootstrap` → (eksikse) kiti genişlet → `init-project` → platform adaptörleri; MCP bu adımların durumunu okunur kılar.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
1) MCP'ye yazma araçları vermek: istemci farkında olmadan dosya üretir, altı alanlı devir ve kapılar atlanır; reddedildi. 2) Sunucuyu PowerShell ile yazmak: stdio JSON-RPC ve eşzamanlı istekler için Node tek dosyada daha güvenli. 3) MCP'yi hiç eklememek: her istemciye ayrı entegrasyon (Claude Code hook, Zed context server, Codex config) yazmak gerekir; bakım çoğalır.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
Olumlu: tek standart yüzey; platformdan bağımsız; salt-okunur olduğu için risk düşük; Türkçe çıktı bozulmuyor. Olumsuz: MCP yalnız gözlem/ölçüm sağlar — zinciri yürütmek, dosya yazmak ve kapıları çalıştırmak hâlâ ajanın işi; ayrıca iki dil (PowerShell + Node) birlikte bakılır (Node tarafı tek dosya, bağımlılık yok). Geri dönüş maliyeti düşük: `mcp/` silinir, scriptler aynen çalışır.
<!-- @end -->
