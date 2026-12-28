# Keel Harness Runtime

> Related decision: [ADR 0053](adr/0053-harness-runtime.md) · Modules: `scripts/lib/harness.mjs`, `scripts/lib/pack.mjs`

Keel is no longer only a template set copied into a project (`lite` / `full`); it is also installed on the machine as a versioned package and works as a **Harness / CLI Runtime** (`thin` / `attached`) that manages both software and non-software workspaces from the outside.

---

## 1. Four-Layer Topological Hierarchy

The core principle is the separation of three roots: `engineRoot` (code and rules) ≠ `stateRoot` (process memory) ≠ `projectRoot` (target folder).

```text
[1] SOURCE AND RELEASE (only while developing Keel)
    <keel-repo>  ──npm pack──▶  keel-kit-<version>.tgz
                                       │
                        npm install -g ▼

[2] INSTALLED ENGINE — engineRoot (read-only, refreshed by release)
    keel-kit/
    ├── scripts/keel.mjs       (single CLI entry: keel)
    ├── scripts/lib/*.mjs      (verify, open, session, harness, pack...)
    ├── packs/ops-generic/     (built-in business pack, vcs: none)
    ├── skills/ & templates/   (core skills and templates)
    └── mcp/keel-server.mjs    (MCP server with cwd support)
                                       │
                         reads / writes ▼

[3] PROCESS STORE — stateRoot (persistent, ~/.keel or KEEL_STATE_DIR)
    ~/.keel/
    ├── registry.json          (projectRoot <-> workspaceId)
    ├── packs/<id>/            (external sector / business packs)
    └── workspaces/<id>/
        ├── .agents/           (queue, instructions, lessons, sessions,
        │                       capabilities, deliveries, graph, archive)
        ├── .agentwork/        (adim.json, chats, memory, worktrees)
        └── (attached only)    agent.config.json, CONTEXT.md, docs/
                                       │
                         target (cwd)   ▼

[4] TARGET WORKSPACE — projectRoot (ZERO engine files)
    <product-or-business>/
    ├── thin (default):  keel.json, short AGENTS.md, CONTEXT.md, docs/
    └── attached (zero-footprint): no Keel files at all
```

---

## 2. Who, Where, Does What?

| Actor | Where does it run? | What does it do? | Where does it write? |
|---|---|---|---|
| **Keel developer** | Keel source repo | Develops the engine, runs tests and produces the `.tgz` package. | Keel repo + package |
| **Installed `keel` CLI** | Target folder (`cwd`) | Resolves `projectRoot`, `stateRoot`, `engineRoot` and `packRoot` if present. | Process → `stateRoot`, product → `projectRoot` |
| **AI Agent** | Target folder | Reads context with `keel open` or MCP; sees `pack` + core skills. | Product code → `projectRoot`, records → `keel` |
| **Keel MCP Server** | Installed engine | Offers `keel_open`, `keel_verify`, `keel_queue`, `keel_workspaces` with the `cwd` parameter. | Read-only (writes gated by `confirm:true`) |
| **Git Hooks** | `.git/hooks/` (outside Git) | 3-line bridge: `pre-commit`, `commit-msg`, `pre-push` → `keel hook`. | Writes nothing; passes or stops |
| **CI Runner** | GitHub / Gitea Actions | Runs `keel verify --strict` from the installed package. | Exit code and report |

---

## 3. Four Core Workflows

### Flow A — Attaching a Workspace (`attach`)

```bash
# Default: thin mode (keel.json + short AGENTS.md + CONTEXT.md in the project)
keel attach <folder>

# Zero-footprint: attached mode (not a single file is written to the target)
keel attach <folder> --mode attached

# Mode switch is first-class: id + stateRoot are preserved and the repo
# footprint is converted to the target mode (thin→attached removes keel.json,
# the AGENTS.md keel block, CONTEXT.md and agent-hook keel entries; the live
# CONTEXT.md and docs/ are copied into stateRoot first). A dirty git tree is
# refused unless --allow-dirty; a managed project is state-backed-up first
# (~/.keel/backups/<timestamp>-<id>/, skip with --no-backup).
keel attach <folder> --mode attached --allow-dirty

# List all attached workspaces / detach (state backup taken first; --no-backup skips)
keel workspaces
keel detach <folder> [--purge-state] [--no-backup]
```

### Flow B — Daily Agent Session

1. The agent runs `keel open --task "<request>"` in the target folder.
2. The installed engine finds the `stateRoot` folder via `cwd`; returns the queue, instructions, lessons, session and `verify` summary; discovers core and pack skills.
3. `keel queue add`, `keel instruction add`, `keel session start`, `keel lesson add` outputs are written under `stateRoot/.agents/`; `git status` in the target repo stays clean.

### Flow C — Test Evidence, Commit or Delivery

- **Software (`vcs: git`):** `keel step run -- <test>` writes evidence into `stateRoot/.agentwork/adim.json`; during `keel checkpoint` or `git commit` the `.git/hooks/` bridge runs the gates via `keel hook`.
- **Business / Operations (`vcs: none`):** No Git needed; after `keel verify` → 0 FAIL an approved delivery record is kept with `keel deliver --summary "<summary>" --approved-by "<approver>"`.

### Flow D — Keel Version Update (Local `npm pack`)

```bash
# Produce a new version package in the Keel source repo
npm pack

# Install globally on the machine (records under stateRoot stay untouched)
npm install -g ./keel-kit-<version>.tgz
```

Because target projects carry no engine copy, there is no 90+ file `upgrade` diff.

---

## 4. Lossless Migration from Legacy `lite` / `full` Projects (`--migrate`)

Existing `lite` and `full` projects keep working without breaking the `stateRoot === projectRoot` rule. To migrate:

```bash
# 1) Preview first without touching anything
keel attach <old-project> --migrate --dry-run

# 2) Apply on a clean git tree
keel attach <old-project> --migrate
```

What migration does:

- `.agents/` process records (`queue.md`, `instructions.md`, `lessons.md`, `sessions*`, `capabilities.json`, `toolbox.json`, `archive/` etc.) and `.agentwork/` are moved losslessly under `stateRoot`.
- Engine files with `owner: "keel"` in `.agents/keel.lock.json` and `.githooks/` are cleaned; a hand-edited engine file is backed up to `stateRoot/migrated-backup/` before deletion.
- Project-specific `skills/`, `tools/`, `src/`, `CONTEXT.md` and `docs/` are preserved.
- `keel.json` is produced keeping `agent.config.json` settings; the `keel:begin/end` block in `AGENTS.md` shrinks to the thin harness block.
- A 3-line thin bridge is installed under `.git/hooks/` and the old `core.hooksPath = .githooks` setting is cleared.

---

## 5. Feature Group to Layer Mapping

| # | Feature Group | Commands | Engine (`engineRoot`) | Process (`stateRoot`) | Target (`projectRoot`) |
|---|---|---|---|---|---|
| 1 | Session & Handover | `open`, `session`, `close`, `context`, `session-retro` | Commands and rules | `sessions.json`, `claims`, `logs/`, `memory/` | Code & git worktree |
| 2 | Work & Memory | `instruction`, `queue`, `decision`, `lesson`, `chat`, `archive` | Schema and logic | `queue.md`, `instructions.md`, `lessons.md`, `chats/` | `docs/decisions.md` (`thin`) |
| 3 | Verification & Gates | `verify`, `step`, `checkpoint`, `committer`, `encoding`, `load` | `audit.rules` + engine | `adim.json`, `encoding-baseline.json` | Scanned files |
| 4 | Hooks, Branch & Delivery | `hook`, `sprint`, `release`, `deliver` | Hook and delivery gates | `sprints.json`, `deliveries.md` | `.git/hooks/` bridge, branch/tag |
| 5 | Docs & Graph | `ask`, `fill`, `adr`, `doc-check`, `docs-site`, `index`, `graph` | 15 templates + schema | `graph.json` cache | `docs/`, `CHANGELOG.md` (`thin`) |
| 6 | Mode, Packs & Capabilities | `mode`, `discover`, `packs`, `capability`, `recon`, `agent` | Modes + 16 stack packs | `capabilities.json` | `keel.json` (`thin`) |
| 7 | Factory & Generators | `new-skill`, `extend-skill`, `new-team`, `team`, `new-template` | Generators | Team registry (`attached`) | Project-specific skill (`thin`) |
| 8 | Tool Discipline | `toolbox`, `shotocr.mjs` | Helpers | `toolbox.json` | `tools/` |
| 9 | Harness & Domain Pack | `attach`, `detach`, `workspaces`, `pack`, `install`, `upgrade` | Harness & Pack engine | `registry.json`, `packs/` | `keel.json` (`thin`) / none (`attached`) |
| 10 | Self-Verification | `alignment-test`, `flow-test`, `rebuild`, `npm test` | Keel source repo | Temporary test area | — |
| 11 | MCP & Plugin | `mcp/keel-server.mjs`, `plugin.json` | MCP server | Read via `cwd` | Target `cwd` |

---

## 6. Sector-Specific Domain Packs and Non-Software Businesses (`vcs: none`)

The Keel core knows no sector names; it only recognizes two basic engine modes (`vcs: "git"` and `vcs: "none"`) and the `pack.json` contract. Sector or business rules live outside as a separate **Domain Pack**:

```bash
# List built-in and user packs (e.g. ops-generic)
keel pack list

# Produce and verify a new sector / business pack
keel pack init "Emergency Logistics" --domain logistics --vcs none
keel pack verify emergency-logistics

# Attach to a business folder that needs no Git and record an approved delivery
keel attach <business-folder> --pack emergency-logistics
keel open --task "New supplier quote"
keel verify
keel deliver --summary "Supplier quote approved" --approved-by "Operations Manager"
```

The end-to-end discovery, pack production and verification flow for a new business is run by `skills/harness-architect/SKILL.md`. Built-in reference pack: `packs/ops-generic/`.

---

## 7. New PC Setup, Configuration (`setup`) and Backup (`export` / `import`)

### Interactive or Parameterized Setup (`keel setup`)

```bash
# Interactive (with questions)
keel setup

# Parameterized (CI or one-command setup; chat hooks are opt-in — off unless enabled)
keel setup --default-mode thin --lang auto --committer-name "Full Name" --committer-email "name@example.com"
keel setup --chat-hooks            # opt in: zero-wait chat dump recording in the background
keel setup --no-chat-hooks         # default; chat hooks (Stop/PreCompact/SessionEnd `sohbet|chat hook`) are stripped from agent hook files on the next reconcile/attach and never reinstalled; the SessionStart `open --hook` session hook is unaffected
keel chat hook --bg                # 0ms detached call from the agent hook (Stop/PreCompact/SessionEnd)

# Restore both settings and backup after a format
keel setup --from-backup ./keel-backup --non-interactive
```

### Full Machine or Per-Project Backup

```bash
# Full machine backup (all workspaces + custom packs + registry + settings)
keel export --all --out ./keel-backup

# Single project backup (only that project's state + its custom pack if any)
keel export <project-folder> --out ./project-backup

# Restore on a new PC (binding to a different folder path)
keel import ./keel-backup
keel import ./project-backup --project <new-project-path>
```

---

## 8. Multi-Client / Subagent Parallel Orchestration

Different AI clients (Devin, Claude Code, Antigravity, Codex) or multiple sessions in the same client can work in parallel on the same queue without collision:

```bash
# The orchestrator splits work and distributes it to sessions (also lands in the target session's mailbox)
keel queue add "API endpoints" --p P1
keel queue add "UI screens" --p P1
keel queue assign Q-001 --session devin-1 --agent devin --scope "src/api/" --note "Keep the REST schema"

# The second session claims its own free work from the queue (conflicting claims are rejected)
keel queue claim Q-002 --session claude-1 --scope "src/ui/"

# Each session closes or releases only its own work without touching others'
keel queue done --session devin-1 --note "tests green"
keel queue release Q-002 --note "postponed"
```
