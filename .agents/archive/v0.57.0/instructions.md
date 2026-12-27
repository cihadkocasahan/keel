# Talimat arşivi — v0.57.0

## T-20261226-10 · bitti

- **Tarih:** 2026-12-26
- **Söylenen:** mcp guncelle, md default EN TR ikincil olsun, dokumanlari yeni ozellikler ve yollarla senkronize et
- **Anlaşılan:** mcp/keel-server.mjs (os.homedir + keel_open/keel_queue/keel_step_check) ve mcp/README.md guncelle; kok README.md EN kanonik + README.tr.md TR ikincil + R39/R40 baslik uyumu; docs/ bayat yollar (docs/chats, .agents/archive) ve eksik ozellikler (verify.ignore, arsiv budamasi, yeni skill'ler) senkronize et
- **Plan:** Tarama -> mcp/ guncelle -> README EN/TR + doc-check -> docs/ senkron -> Ubuntu Docker full npm test + verify + checkpoint
- **Bitti ölçütü:** verify --strict 0 FAIL, Ubuntu Docker full npm test 0 fail, mcp-smoke TAMAM, checkpoint TAMAM
- **Mod:** tek ajan — tek kapsam
- **Sonuç:** Updated mcp/keel-server.mjs (os.homedir + keel_open/keel_queue/keel_step_check, 13 tools) and mcp/README.md (EN); switched root README.md to EN canonical (R39/R40 Getting Started + Documentation) and README.tr.md to TR secondary; synced docs/calisma-duzeni.md with English data paths, verify.ignore, and archive pruning
- **Kanıt:** verify --strict 0 FAIL/0 WARN, mcp-smoke TAMAM, mcp-protocol + install + topology PASS, Ubuntu Docker full npm test 404/404
