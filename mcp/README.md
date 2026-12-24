# mcp/ — Keel'in MCP yüzeyi

Salt-okunur adaptör: araçlar `scripts/*.ps1` komutlarını çağırır, kendi mantığını taşımaz (ADR 0013).
Scriptler tek kaynaktır; MCP yalnız gözlem ve ölçüm sağlar.

## Çalıştırma

```powershell
node mcp/keel-server.mjs        # stdio, newline-delimited JSON-RPC
```

## Araçlar

| Araç | Ne döner |
|---|---|
| `keel_status` | sürüm + şablon/şema/skill/ekip/komut/kopya sayıları (JSON) |
| `keel_verify` | `verify -Strict` çıkış kodu + son satırlar |
| `keel_index_check` | `INDEX.md` güncel mi (0/1) |
| `keel_skills` | skill listesi: ad, tür (`component`/`capability`), açıklama |
| `keel_teams` | ekip listesi + açıklamalar |
| `keel_bootstrap` | platform izleri + yapı öğelerinin var/yok durumu |
| `keel_init_project` | **yazma** — yeni proje (`confirm:true`), sonra projede `verify -Strict` |
| `keel_sync` | **yazma** — Keel'i kopyalara taşır (`confirm:true`) |
| `keel_index` | **yazma** — `INDEX.md` üretir (`confirm:true`), sonra `-Check` |

## Kaynaklar

`Keel://AGENTS.md` · `Keel://CONTEXT.md` · `Keel://INDEX.md` · `Keel://skills.rules`

## İstemci yapılandırması

Claude Code — proje kökünde `.mcp.json`:

```json
{ "mcpServers": { "Keel": { "command": "node", "args": ["mcp/keel-server.mjs"] } } }
```

Zed — `settings.json` (şema sürüme göre değişebilir):

```json
{
  "context_servers": {
    "Keel": { "command": { "path": "node", "args": ["mcp/keel-server.mjs"], "env": {} } }
  }
}
```

Codex — `~/.codex/config.toml`:

```toml
[mcp_servers.Keel]
command = "node"
args = ["mcp/keel-server.mjs"]
```

## Kopyalarda

`mcp/` Keel-malıdır: `sync-keel` her proje/Keel kopyasına `mcp/keel-server.mjs` dosyasını taşır.
Yani proje klasörü tek başına açıldığında da sunucu dosyası oradadır; eksik olan tek şey istemci yapılandırmasıdır.

## İstemci kendisi tanımlamaz

Hiçbir istemci `mcp/` klasörünü kendiliğinden keşfetmez; her istemciye bir satır yapılandırma gerekir (yukarıdaki örnekler).
MCP yoksa Keel yine çalışır: ajan `scripts/*.ps1` komutlarını doğrudan çağırır; MCP yalnız standart yüzey ve ölçüm sağlar.

## Sınır

Yazma araçları `confirm: true` olmadan **yan etki üretmez**; her yazma `docs/team/mcp-ledger.json`'a (yerel, gitignore) kaydedilir.
`keel_init_project` yalnız `projects/` altına yazar; dışına çıkan yol reddedilir.
Yine de onay akışı istemcide ajan tarafından alınmalı — `confirm` sunucu tarafında asgari garantidir (ADR 0014).

## Protokol sürümleri

- **2026-07-28:** el sıkışma yok; istemci `server/discover` ile başlar, her istek `_meta` içinde sürümünü ve yeteneğini taşır. Bilinmeyen sürüme `-32022` ve desteklenen liste döner.
- **2024-11-05:** `initialize` ile bağlanan eski istemciler aynı biçimde çalışır.

Test: `tests/mcp-protocol.test.mjs`.
