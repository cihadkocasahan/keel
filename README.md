<p align="center">
  <img src="assets/logo.svg" alt="Keel" width="160">
</p>

<h1 align="center">Keel</h1>

<p align="center">
  <b>A ready-made way of working for projects built with AI agents.</b><br>
  The agent knows where it left off, skips no step and finishes with proof; decisions stay with you.
</p>

<p align="center">
  <b>English</b> ·
  <a href="README.tr.md">Türkçe</a> ·
  <a href="LICENSE">MIT</a> ·
  Node.js ≥ 18
</p>

---

## What is Keel?

Keel is a **Keel** you install into a project: rules, templates, checklists and the commands that enforce them. Whichever agent you use (Claude Code, Codex, Kiro, Devin, Cursor), it reads the same setup, so work does not have to be explained again when a project moves from one agent to another.

You say what you want. Keel shows the agent where things stand, what to do next and what is missing, and it stops the commit when a test, a document or an approval is missing.

Every project you create inherits this setup, adapts it to its own needs and is updated with one command when the Keel improves. Keel itself is developed under the same rules.

## Why does it exist?

AI agents write code quickly, but they forget, skip steps and like to say "done". Keel exists to prevent that:

| What goes wrong | What Keel does |
|---|---|
| A new chat does not know what happened yesterday | Keeps the status and the next task in the project and shows them at the start |
| The agent misreads a request and nobody notices | Has it write down what you asked and what it understood first |
| It says "done" without running tests | Does not let code be committed without a passing test result |
| Code changes, docs stay old | Does not let a new feature through without its docs |
| It releases without asking | Requires your approval for a release |
| Every project starts its rules from scratch | Installs and updates the same setup with one command |

## Two views of Keel

Two questions are enough to understand Keel, and their answers complete each other:

| View | Question | Answer |
|---|---|---|
| [Hierarchical topology](#1-hierarchical-topology) | What sits where, and what depends on what? | Keel → computer → project → session → work |
| [Process flow](#2-process-flow) | How does a request become work, and work a release? | Open → plan → build → commit → close → release |

The topology shows the **places**, the flow shows the **movement** through them. The table that joins them is [below](#where-the-two-views-meet).

## 1. Hierarchical topology

![The Keel is installed on a computer and copied into projects; each project has sessions, each session has work](assets/topoloji.en.svg)

| Level | What it holds | Link to the level above |
|---|---|---|
| **1.&nbsp;Keel** | The originals of the rules, templates, skills and commands | The top: changes are made here first |
| **2.&nbsp;Computer** | The `keel` command, skills shared by agent tools, your commit identity | `install` sets it up from the Keel |
| **3.&nbsp;Project** | Its own copy of the Keel, plus its code, status and decisions | `init` creates it, `upgrade` refreshes it |
| **4.&nbsp;Session** | The files one agent has claimed; a separate branch and folder when working in parallel | Recorded in the project, merged back into the work branch such as `develop` |
| **5.&nbsp;Work** | The written request, the queued item and the commits linked to them | Every commit links to a request |

**A project has three owners.** This is why an upgrade does not overwrite what you wrote:

| Owner | Files | What an upgrade does |
|---|---|---|
| Keel | `.agents/bin/`, Keel skills, git hooks | Refreshes them; if you edited one, your version is archived (keeps at most the last 3 upgrade archives; unmodified retired files are removed directly) |
| Shared | The Keel block inside `AGENTS.md` | Refreshes only the block, keeps the text around it |
| Project | Code, `CONTEXT.md`, `docs/`, request ledger, work queue | Leaves them alone |

**Direction rules:**

- **Rules flow down.** A shared defect is fixed in the Keel, not in a project, and then carried to the projects.
- **Decisions win from the bottom up.** Your message outranks every file; among files, the `AGENTS.md` closest to the working folder applies.
- **A project stands on its own.** It carries its own copy of the Keel, so checks and commits work without the Keel folder.
- **The Keel can multiply.** `new-keel` creates a child Keel that produces its own projects, and Keel itself is developed under the same rules.

## 2. Process flow

![Six steps from opening to release, with what you, the agent and Keel do in each](assets/islem-akisi.en.svg)

| Step | What happens | Command |
|---|---|---|
| **1.&nbsp;Open** | The agent reads the status, unfinished work and gaps | `keel session open --task "<request>"` |
| **2.&nbsp;Plan** | What you asked and what was understood are written down, and the work is queued | `keel.mjs instruction add` · `queue add` · `queue start` |
| **3.&nbsp;Build** | Code, tests and docs change together; the test run leaves evidence | `keel.mjs step run -- <test>` |
| **4.&nbsp;Commit** | All gates are checked at once; nothing is committed while something is missing | `keel.mjs checkpoint` |
| **5.&nbsp;Close** | The request is closed, status and handoff are written, the work branch goes to the local remote | `keel.mjs close` |
| **6.&nbsp;Release** | A version is proposed; with your approval it is merged into `master` and tagged | `keel.mjs release` · `sprint close <NNN>` |

Work that fails step 4 returns to step 3. Small work may skip step 2 with a stated reason, up to 100 lines of code. Steps 1–5 run for every piece of work, step 6 only when you publish.

Three things are always yours: irreversible actions, pushing to a remote on the internet, and approving a release.

## Where the two views meet

Each step of the flow runs at a level of the topology, leaves a lasting record there and stops when something is missing:

| Step | Level | Record it leaves | What stops if it is missing |
|---|---|---|---|
| Open | Session | Opening record | A commit with no opening report in the last 24 hours |
| Plan | Work | `.agents/instructions.md`, `.agents/queue.md` | A commit not linked to a written request |
| Build | Work | Test result, updated docs | A commit without its test or docs |
| Commit | Project | A commit linked to its request and work item, `CHANGELOG.md` | A commit with a secret key, an agent identity, or daily work on the release branch |
| Close | Session → project | `CONTEXT.md`, `docs/handoff.md`, chat summary | Closing with an open request; a push that overwrites remote work or carries a secret key |
| Release | Project | Approval record, tag, `.agents/archive/<version>/` | A release without approval, tests or a required review |
| Upgrade | Keel → project | `.agents/keel.lock.json`, archive of old files | An upgrade that would write over uncommitted changes |

That is why a new chat or another agent can pick up where things stopped: the information is in a file at its level, not in the conversation.

Keel is not an agent or an AI model. It is a set of files and commands next to the tool you already use. It cannot tell whether the agent understood you or whether the tests are sufficient. The limits and the full gate list are in the [working guide](docs/calisma-duzeni.md) (Turkish).

<a id="decision-matrix"></a>

## Decision matrix

The third view: "state → decision → command". It answers the agent's "what do I do now" question in a single table:

| State | Decision | Command / skill |
|---|---|---|
| Verification red (`verify` FAIL) | Root cause first, then fix; never silence the symptom | `audit-triage` |
| Code/contract changed, step done | Test evidence and docs in the same commit | `step run -- <test>` → `checkpoint` |
| A separate request came in | Never switch before the active job; queue it | `queue add` → `queue done` when finished |
| Bug comes from the Keel, seen in a project | Fix at the Keel root, propagate via sync | `sync` / `upgrade <project>` |
| Mode, branch, pack or capability choice | Record who made the choice | `step approve <name> --by user` |
| Irreversible action or scope change | Ask one question, get approval | user |
| Unsure about something | Don't guess; mark `[?]` | `CONTEXT.md` open questions |
| Session or job ending | Handoff files, chat summary, release scope | `close` chain |
| Release requested | Agent proposes the number, user approves | `release` |
| Same need came up twice | Permanent tool, not a throwaway script | `toolbox new` |
| Working in parallel with another agent | Don't write without a scope lock | `session start --scope` |

## What does it look like?

The agent reads the state and the next step before it starts. These images are real output from a trial project with some lines left out; the messages are in Turkish:

![Opening report](assets/ornek-acilis.svg)

When the docs are missing, the commit stops and says what to do:

![A commit stopped because its docs are missing](assets/ornek-kapi.svg)

## Getting Started

```bash
# 1) Install the Keel on your machine (once; Node 18+, no PowerShell needed)
node scripts/keel.mjs install --claude --codex
#    a new terminal now also has the short command: keel session open

# 2) Open a new project — lite profile
node scripts/keel.mjs init "Order Service" --path D:/projects/order-service --stack rust --git

# 3) Get the opening report inside the project folder
node .agents/bin/keel.mjs open --task "first task"
```

One-line install (Linux/macOS/Windows):

```bash
KEEL_KEEL_REPO=<git-url> curl -fsSL <raw-url>/install.sh | sh -s -- --all
$env:KEEL_KEEL_REPO="<git-url>"; irm <raw-url>/install.ps1 | iex
```

Details: [Installation](#installation) · [Commands](#commands)

## Commands by need

| Need | Command |
|---|---|
| Open a new project | `keel.mjs init "<Name>" --path <dir> --stack <stack> --git` |
| Align an existing project | `keel.mjs align <dir> --dry-run` → `--apply` |
| Propagate Keel updates | `keel.mjs upgrade <project> --dry-run` → apply · `keel.mjs sync --external <project>` |
| Generate a skill / team | `keel.mjs new-skill "<Name>"` · `keel.mjs new-team "<Name>"` |
| Design a new doc template | `keel.mjs new-template designer/briefs/<pack>.json` |
| Spawn a sub-Keel | `keel.mjs new-keel "<Name>"` |
| Machine audit | `keel.mjs verify` → work is not done until **0 FAIL** |
| Open / close a session | `keel.mjs open --task "<request>"` · `keel.mjs close` |
| Record a request and how it was understood | `keel.mjs instruction add` · `correct` · `done` |
| See which step or choice was skipped | `keel.mjs step list` · `step check` |
| Run tests with evidence, commit through the gates | `keel.mjs step run -- <test>` · `keel.mjs checkpoint` |
| Decide on skills, plugins, MCP servers, teams, hooks, permissions, evals and more; reopened when the project changes | `keel.mjs capability list` · `decision` · `add` |
| Keep decisions and the work queue | `keel.mjs decision` · `queue` · `adr` |
| Save a chat summary and transcript; in Claude Code and Codex the transcript is written automatically | `keel.mjs chat save --name <topic>` |
| Is this the Keel or a product, in which situation, upgraded when | `keel.mjs identity` |
| Record a lesson together with its fix | `keel.mjs lesson add` · `lesson check` |
| Try the tests in a local Linux container (Docker optional) | `keel.mjs linux -- "<test>"` |
| Is the right skill picked, does the MCP server answer, does an outside skill look safe | `keel.mjs capability try skill` · `try mcp` · `scan <folder>` |
| Which ready-made tool would help (optional, Keel installs none) | `keel.mjs capability tool` |
| How much text the agent reads at the start, and is it over the limit | `keel.mjs load` |
| See unreleased work, the proposed version and missing conditions | `keel.mjs release` |
| Several agents at once | `keel.mjs session start` (scope lock, separate worktree) |

## Rules that complete the flow

New projects start with the gates on. Beside the flow above, these also apply:

- Corrected requests and reverted changes go into a lesson log together with the fix that prevents a repeat.
- When a new Keel version is out, the opening report says so in one line; you decide whether to update (`KEEL_SURUM_KONTROL=0` turns it off).
- When a version is released, closed requests and finished work move to that version's archive folder; open work stays in one place.
- Running a command shows the short checklist of the matching skill once, so the agent does not have to look for the right rule.
- Choices such as mode, branch strategy and packs record who made them; a release stops while one is missing.
- Other project names, real e-mail addresses and local paths cannot enter a repository marked public.
- Content audits (`verify` links, placeholders, i18n) skip paths listed in `.gitignore` and `.agents/verify.ignore` so vendored trees and build artifacts produce no noise.
- Base skills shipped to every project include `ortam-kurulum` (`env.mjs` environment inventory/requirements), `sistem-analiz` (`analyze.mjs` architecture collector), and `is-degerlendirmesi` (pre-task advisory block).

Pass `--no-sdlc` at setup to turn the gates off.

## Documentation

- [Working Guide](docs/calisma-duzeni.md) — end-to-end session flow, gates, archive, lessons, chat log (Turkish)
- [Updating Docs](docs/nasil-guncellenir.md) — `doc-check --strict` and MkDocs site build (Turkish)
- [Project Workflow](docs/project-workflow.md) — team assignment and acceptance loop (Turkish)
- [MCP Server](mcp/README.md) — 13 stdio tools (`keel_open`, `keel_queue`, `keel_step_check`, `keel_verify`, …) and MCP `2026-07-28` / `2024-11-05` support
- [Architecture Decision Records](docs/adr/README.md) — full ADR index

## Keel repository layout

The top level of the topology, this repository:

```
AGENTS.md            agent contract — first file every agent reads
CONTEXT.md           living state — read at open, write at close
.agents/             rules (verify TSV), personas, workflows, schemas, queue
templates/           anchored markdown templates (PRD, spec, architecture…)
skills/              capabilities (SKILL.md) — base + stack packs
teams/               teams (TEAM.md + members/)
payload/             payload sent to projects: payload.json + lite/*.tpl
scripts/             keel.mjs + lib/ — single entry for all commands
designer/            template design layer (briefs/) + generation pipeline
docs/adr/            the Keel's own decision records
modes/               project types: suggested packs, roles, gates and questions
mcp/                 MCP server that exposes the Keel commands
research/            design research
migrations/          version migrations · tests/ — Keel tests (node --test)
assets/              logo and static assets
```

Each project root carries `agent.config.json` (identity card): which Keel, which version, which templates produced it — so `upgrade` knows what may change without touching the project's own documents.

## Growing the Keel

1. **Library** — "I need a skill/team for X" → `new-skill`, `new-team`, `new-skills`
2. **Design** — "I need a new doc type" → brief JSON → template + schema (`new-template`)
3. **Factory** — "clone this machine" → `new-keel` (the Keel copy produces its own templates/projects)
4. **Project** — "open a project in domain X" → `init` / `align` + `ask → fill → verify` doc pipeline
5. **Refresh** — fix at Keel root, propagate via `upgrade`/`sync` to all projects

## Document pipeline

```
.agents/schemas/X.json ──ask──▶ .answers/X.json ──fill──▶ docs/X.md
        (questions)             (answers)          (anchored output)
```

Answers are stored under `.answers/`; `fill` can be re-run without asking again. Verification via `keel.mjs verify`: schema–template parity, required anchors, terminology, encoding.

## Why this structure?

There is no single official universal template; established layers exist and Keel combines them:

| Layer | Reference | Keel counterpart |
|---|---|---|
| Agent entry contract | [AGENTS.md](https://agents.md/) | `AGENTS.md` + `templates/project-agents.md` |
| Living state | de-facto practice | `CONTEXT.md`, `docs/handoff.md`, `CHANGELOG.md` |
| Process skeleton | [GitHub Spec Keel](https://github.github.com/spec-Keel) | `.agents/workflows/lifecycle.md` |
| Standard/persona injection | Agent OS, BMAD | `.agents/personas/`, `.agents/rules/` |
| Template + elicitation | BMAD elicit | `.agents/schemas/` + `keel.mjs ask/fill` |
| Capability packaging | [Agent Skills](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) | `skills/`, `teams/*/members/` |
| Decision records | ADR | `docs/adr/` |

## Installation

The Keel is installed once; agent tools and projects find it wherever it lives (`KEEL_HOME` → `~/.keel` → source folder, in order). Node 18+, no extra dependencies.

```bash
node scripts/keel.mjs install --claude --codex   # pick tools (or --all, --dry-run)
node scripts/keel.mjs install --list             # installed tools
node scripts/keel.mjs uninstall                  # roll back
```

### Harness / CLI mode (`thin`, `attached`, Domain Packs & backup — ADR 0053)

Install Keel globally (isolated from source repo) and configure once:

```bash
# 1) Install globally (from npm or local build)
npm install -g keel-kit
# or from a local clone:
npm run release:local

# 2) Configure defaults (interactive wizard or flags)
keel setup
keel setup --default-mode thin --lang auto --committer-name "Your Name" --committer-email "you@example.com"
```

Attach any workspace in the mode you need:

```bash
keel attach <project>                                 # thin (default: keel.json + short AGENTS.md + CONTEXT.md in repo)
keel attach <project> --mode attached                 # zero-footprint (writes zero files to target repo)
keel attach <ops-folder> --pack ops-generic           # non-git business / operations folder (vcs: none)
keel pack init "<Name>" --domain <area> --vcs none    # scaffold a custom industry/company Domain Pack
keel attach <legacy-project> --migrate --dry-run      # preview lossless migration from legacy lite/full
keel workspaces                                       # list all registered workspaces on this machine
```

Backup and move to a new PC (full machine or single project):

```bash
keel export --all --out ./keel-backup                 # export all workspaces, custom packs, registry & settings
keel export <project> --out ./project-backup          # export a single project's state
keel setup --from-backup ./keel-backup --non-interactive
keel import ./project-backup --project <new-path>     # restore into a different folder path on a new PC
```

Process state (`queue`, `instructions`, `lessons`, `sessions`, `chats`, `graph`, `deliveries`) lives under `~/.keel/workspaces/<id>/`. Full 4-layer topology, workflows and feature mapping: [Harness Runtime](docs/harness-runtime.md).

What gets recorded: config (`%APPDATA%\keel\config.json` / `~/.config/keel/config.json`), `KEEL_HOME` env var, `project-bootstrap` + `keel-kurulum` skills into each tool's user skill folder, and the `keel` and `Keel` commands into `~/.local/bin` (on Windows they work in PowerShell, cmd and Git Bash; the installer tells you if the folder is not on PATH).

**Who configures what:**

| Layer | Done by | Coverage |
| --- | --- | --- |
| Shared rules | The Keel (`AGENTS.md`) | Any tool that reads `AGENTS.md`; no extra setup |
| Global skills | `install` | Claude Code, Codex, Kiro, Antigravity, plus the shared `~/.agents/skills` folder (also read by Cursor, Zed, Copilot, Gemini CLI) |
| Tool-specific setup | The agent that opens the session | `.agents/adapters/<tool>.md`; included: Claude Code, Codex, Kiro, Antigravity, Devin. Any other tool writes its own file from `_template.md` |

The Keel refuses to run below Node 18. In projects with gates enabled, commits stop when Node is missing.

## Commands

```bash
node scripts/keel.mjs help                 # command list (details: help <command>)
node scripts/keel.mjs verify --strict      # full audit
node scripts/keel.mjs packs                # stack packs
npm test                                   # Keel tests (--test-concurrency=4, tests/isolate.mjs)
node scripts/keel.mjs linux -- npm test    # full 404-test suite in local Ubuntu Docker
```

Commands are single-language, in Node; PowerShell is not required (`*.ps1` files are Windows wrappers only).

## Notes

- **Language:** user-facing text is Turkish, code/commands/commits are English (R4).
- **Path independence:** all paths are relative; renaming or moving the Keel folder keeps everything working.
- **License:** [MIT](LICENSE)

---

<p align="center"><sub>English: this file · Türkçe: <a href="README.tr.md">README.tr.md</a></sub></p>
