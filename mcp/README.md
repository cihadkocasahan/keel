# mcp/ — Keel MCP Surface

Thin stdio MCP adapter over `node scripts/keel.mjs` (ADR 0013, ADR 0015).
`scripts/keel.mjs` is the single source of truth; the MCP server delegates all commands to it and carries no duplicate business logic.

## Running

```bash
node mcp/keel-server.mjs        # stdio, newline-delimited JSON-RPC
```

## Tools

| Tool | Mode | Returns |
|---|---|---|
| `keel_status` | read-only | Version + template/schema/skill/team/command/copy counts (JSON) |
| `keel_verify` | read-only | `verify --strict` exit code + tail lines (optional `cwd`) |
| `keel_index_check` | read-only | Whether `INDEX.md` is up to date (`0`/`1`) |
| `keel_skills` | read-only | Skill catalog: `name`, `kind` (`component`/`capability`), `description` |
| `keel_teams` | read-only | Team catalog + descriptions |
| `keel_open` | read-only | Session opening report (`open [--task <text>]`, optional `cwd`) |
| `keel_queue` | read-only | Active work item and prioritized queue (`queue list [--json]`, optional `cwd`) |
| `keel_step_check` | read-only | Step, selection, and evidence compliance (`step check`, optional `cwd`) |
| `keel_workspaces` | read-only | Lists all registered harness workspaces (`thin` & `attached`) |
| `keel_workspace_info` | read-only | Resolves harness metadata (`mode`, `projectRoot`, `stateRoot`, `docsRoot`) for `cwd` |
| `keel_bootstrap` | read-only | Platform markers + structure presence check |
| `keel_workflow_status` | read-only | Lists or inspects workflow runs (`scripts/workflow.mjs`) |
| `keel_init_project` | **write** | Scaffolds a new project under `projects/` (`confirm: true`), then runs `verify --strict` |
| `keel_sync` | **write** | Syncs Keel to project/keel copies (`confirm: true`) |
| `keel_index` | **write** | Regenerates `INDEX.md` (`confirm: true`), then runs `index --check` |

## Resources

`keel://AGENTS.md` · `keel://CONTEXT.md` · `keel://INDEX.md` · `keel://skills.rules`

For harness workspaces (`thin`/`attached`), pass optional `cwd` to `keel_open`, `keel_verify`, `keel_queue`, and `keel_step_check`, or inspect registrations via `keel_workspaces` and `keel_workspace_info`.

## Client Configuration

Claude Code — `.mcp.json` at project root:

```json
{ "mcpServers": { "keel": { "command": "node", "args": ["mcp/keel-server.mjs"] } } }
```

Zed — `settings.json`:

```json
{
  "context_servers": {
    "keel": { "command": { "path": "node", "args": ["mcp/keel-server.mjs"], "env": {} } }
  }
}
```

Codex — `~/.codex/config.toml`:

```toml
[mcp_servers.keel]
command = "node"
args = ["mcp/keel-server.mjs"]
```

## In Project Copies

`mcp/` is Keel-owned: `sync` and `init --profile full` carry `mcp/keel-server.mjs` into full copies.
Clients do not auto-discover `mcp/`; add one client configuration entry above. Without MCP, agents call `node scripts/keel.mjs` directly with identical behavior.

## Safety Boundary

Write tools produce **no side effects** without `confirm: true`; every write is logged to `docs/team/mcp-ledger.json` (local, gitignored).
`keel_init_project` only writes under `projects/`; paths escaping `projects/` are rejected (ADR 0014).

## Protocol Versions

- **`2026-07-28`:** Stateless request/response — no handshake; client starts with `server/discover` and sends `io.modelcontextprotocol/protocolVersion` and `clientCapabilities` in `_meta`. Unknown versions return `-32022` with the supported list.
- **`2024-11-05`:** Legacy `initialize` handshake remains supported.

Tests: `tests/mcp-protocol.test.mjs` and `tests/mcp-smoke.mjs`.
