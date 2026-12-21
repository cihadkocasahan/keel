<p align="center">
  <img src="assets/logo.svg" alt="Keel" width="160">
</p>

<h1 align="center">Keel</h1>

<p align="center">
  <b>A shared working kit and factory for projects developed with agentic AI.</b><br>
  A structure where any agent knows where to start, which template to fill, and when work is "done".
</p>

<p align="center">
  <a href="README.md">Türkçe</a> ·
  <a href="LICENSE">MIT</a> ·
  Node.js ≥ 18
</p>

---

## What is Keel?

Keel is a **kit** and **factory** designed so that **any agent** entering a folder (Claude Code, Codex, Copilot, Gemini CLI, Cursor, Devin…) can work without extra explanation:

- **Kit** — hosts the working order: agent contract (`AGENTS.md`), rules, personas, templates, skills, teams, verification scripts.
- **Factory** — projects are derived from this kit and live outside it; a single command can clone the kit itself into a new "sub-kit".

Core idea: *documents are never written by hand — they are produced via template + Q&A + machine verification.* The `@id` anchors in templates are checked by `kit.mjs verify`, so a "filled-looking but empty" document cannot be produced.

## Quick start

```bash
# 1) Install the kit on your machine (once; Node 18+, no PowerShell needed)
node scripts/kit.mjs install --claude --codex

# 2) Open a new project — lite profile
node scripts/kit.mjs init "Order Service" --path D:/projects/order-service --stack rust --git

# 3) Open a session at the project root
node scripts/kit.mjs context open --compact
```

One-line install (Linux/macOS/Windows):

```bash
KEEL_KIT_REPO=<git-url> curl -fsSL <raw-url>/install.sh | sh -s -- --all
$env:KEEL_KIT_REPO="<git-url>"; irm <raw-url>/install.ps1 | iex
```

Details: [Installation](#installation) · [Commands](#commands)

## What does it do?

| Need | Command |
|---|---|
| Open a new project | `kit.mjs init "<Name>" --path <dir> --stack <stack> --git` |
| Align an existing project | `kit.mjs align <dir> --dry-run` → `--apply` |
| Propagate kit updates | `kit.mjs upgrade <project> --dry-run` → apply · `kit.mjs sync --external <project>` |
| Generate a skill / team | `kit.mjs new-skill "<Name>"` · `kit.mjs new-team "<Name>"` |
| Design a new doc template | `kit.mjs new-template designer/briefs/<pack>.json` |
| Spawn a sub-kit | `kit.mjs new-kit "<Name>"` |
| Machine audit | `kit.mjs verify` → work is not done until **0 FAIL** |
| Session open/close | `skills/session-bootstrap` → `session-openup` · `session-close` |

## Four + one loops

1. **Library** — "I need a skill/team for X" → `new-skill`, `new-team`, `new-skills`
2. **Design** — "I need a new doc type" → brief JSON → template + schema (`new-template`)
3. **Factory** — "clone this machine" → `new-kit` (the kit copy produces its own templates/projects)
4. **Project** — "open a project in domain X" → `init` / `align` + `ask → fill → verify` doc pipeline
5. **Refresh** — fix at kit root, propagate via `upgrade`/`sync` to all projects

## Why this structure?

There is no single official universal template; established layers exist and Keel combines them:

| Layer | Reference | Keel counterpart |
|---|---|---|
| Agent entry contract | [AGENTS.md](https://agents.md/) | `AGENTS.md` + `templates/project-agents.md` |
| Living state | de-facto practice | `CONTEXT.md`, `docs/handoff.md`, `CHANGELOG.md` |
| Process skeleton | [GitHub Spec Kit](https://github.github.com/spec-kit) | `.agents/workflows/lifecycle.md` |
| Standard/persona injection | Agent OS, BMAD | `.agents/personas/`, `.agents/rules/` |
| Template + elicitation | BMAD elicit | `.agents/schemas/` + `kit.mjs ask/fill` |
| Capability packaging | [Agent Skills](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) | `skills/`, `teams/*/members/` |
| Decision records | ADR | `docs/adr/` |

## Repository layout

```
AGENTS.md            agent contract — first file every agent reads
CONTEXT.md           living state — read at open, write at close
.agents/             rules (verify TSV), personas, workflows, schemas, queue
templates/           anchored markdown templates (PRD, spec, architecture…)
skills/              capabilities (SKILL.md) — base + stack packs
teams/               teams (TEAM.md + members/)
payload/             payload sent to projects: payload.json + lite/*.tpl
scripts/             kit.mjs + lib/ — single entry for all commands
designer/            template design layer (briefs/) + generation pipeline
docs/adr/            the kit's own decision records
migrations/          version migrations · tests/ — kit tests (node --test)
assets/              logo and static assets
```

Each project root carries `agent.config.json` (identity card): which kit, which version, which templates produced it — so `upgrade` knows what may change without touching the project's own documents.

## Document pipeline

```
.agents/schemas/X.json ──ask──▶ .answers/X.json ──fill──▶ docs/X.md
        (questions)             (answers)          (anchored output)
```

Answers are stored under `.answers/`; `fill` can be re-run without asking again. Verification via `kit.mjs verify`: schema–template parity, required anchors, terminology, encoding.

## Installation

The kit is installed once; agent tools and projects find it wherever it lives (`KEEL_KIT_DIR` → `~/.keel` → source folder, in order). Node 18+, no extra dependencies.

```bash
node scripts/kit.mjs install --claude --codex   # pick tools (or --all, --dry-run)
node scripts/kit.mjs install --list             # installed tools
node scripts/kit.mjs uninstall                  # roll back
```

What gets recorded: config (`%APPDATA%\keel\config.json` / `~/.config/keel/config.json`), `KEEL_KIT_DIR` env var, `project-bootstrap` + `kit-kurulum` skills into each tool's user skill folder, and `~/.local/bin/kit` on Linux/macOS.

## Commands

```bash
node scripts/kit.mjs help                 # all commands
node scripts/kit.mjs verify --strict      # full audit
node scripts/kit.mjs packs                # stack packs
node --test "tests/*.test.mjs"            # kit tests
```

Commands are single-language, in Node; PowerShell is not required (`*.ps1` files are Windows wrappers only).

## Notes

- **Language:** user-facing text is Turkish, code/commands/commits are English (R4).
- **Path independence:** all paths are relative; renaming or moving the kit folder keeps everything working.
- **License:** [MIT](LICENSE)

---

<p align="center"><sub>Türkçe: <a href="README.md">README.md</a> · English: this file</sub></p>
