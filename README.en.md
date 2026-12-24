<p align="center">
  <img src="assets/logo.svg" alt="Keel" width="160">
</p>

<h1 align="center">Keel Kit</h1>

<p align="center">
  <b>A ready-made way of working for projects built with AI agents.</b><br>
  The agent knows where it left off, skips no step and finishes with proof; decisions stay with you.
</p>

<p align="center">
  <a href="README.md">Türkçe</a> ·
  <a href="LICENSE">MIT</a> ·
  Node.js ≥ 18
</p>

---

## What is Keel?

Keel is a **kit** you install into a project: rules, templates, checklists and the commands that enforce them. Whichever agent you use (Claude Code, Codex, Kiro, Devin, Cursor), it reads the same setup, so work does not have to be explained again when a project moves from one agent to another.

You say what you want. Keel shows the agent where things stand, what to do next and what is missing, and it stops the commit when a test, a document or an approval is missing.

Every project you create inherits this setup, adapts it to its own needs and is updated with one command when the kit improves. Keel itself is developed under the same rules.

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
| [Hierarchical topology](#1-hierarchical-topology) | What sits where, and what depends on what? | Kit → computer → project → session → work |
| [Process flow](#2-process-flow) | How does a request become work, and work a release? | Open → plan → build → commit → close → release |

The topology shows the **places**, the flow shows the **movement** through them. The table that joins them is [below](#where-the-two-views-meet).

## 1. Hierarchical topology

![The kit is installed on a computer and copied into projects; each project has sessions, each session has work](assets/topoloji.en.svg)

| Level | What it holds | Link to the level above |
|---|---|---|
| **1.&nbsp;Kit** | The originals of the rules, templates, skills and commands | The top: changes are made here first |
| **2.&nbsp;Computer** | The `keel` command, skills shared by agent tools, your commit identity | `install` sets it up from the kit |
| **3.&nbsp;Project** | Its own copy of the kit, plus its code, status and decisions | `init` creates it, `upgrade` refreshes it |
| **4.&nbsp;Session** | The files one agent has claimed; a separate branch and folder when working in parallel | Recorded in the project, merged back into the work branch such as `develop` |
| **5.&nbsp;Work** | The written request, the queued item and the commits linked to them | Every commit links to a request |

**A project has three owners.** This is why an upgrade does not overwrite what you wrote:

| Owner | Files | What an upgrade does |
|---|---|---|
| Kit | `.agents/bin/`, kit skills, git hooks | Refreshes them; if you edited one, your version is archived and reported |
| Shared | The kit block inside `AGENTS.md` | Refreshes only the block, keeps the text around it |
| Project | Code, `CONTEXT.md`, `docs/`, request ledger, work queue | Leaves them alone |

**Direction rules:**

- **Rules flow down.** A shared defect is fixed in the kit, not in a project, and then carried to the projects.
- **Decisions win from the bottom up.** Your message outranks every file; among files, the `AGENTS.md` closest to the working folder applies.
- **A project stands on its own.** It carries its own copy of the kit, so checks and commits work without the kit folder.
- **The kit can multiply.** `new-kit` creates a child kit that produces its own projects, and Keel itself is developed under the same rules.

## 2. Process flow

![Six steps from opening to release, with what you, the agent and Keel do in each](assets/islem-akisi.en.svg)

| Step | What happens | Command |
|---|---|---|
| **1.&nbsp;Open** | The agent reads the status, unfinished work and gaps | `keel session open --task "<request>"` |
| **2.&nbsp;Plan** | What you asked and what was understood are written down, and the work is queued | `kit.mjs talimat add` · `queue add` · `queue start` |
| **3.&nbsp;Build** | Code, tests and docs change together; the test run leaves evidence | `kit.mjs adim kos -- <test>` |
| **4.&nbsp;Commit** | All gates are checked at once; nothing is committed while something is missing | `kit.mjs checkpoint` |
| **5.&nbsp;Close** | The request is closed, status and handoff are written, the work branch goes to the local remote | `kit.mjs kapat` |
| **6.&nbsp;Release** | A version is proposed; with your approval it is merged into `master` and tagged | `kit.mjs surum` · `sprint close <NNN>` |

Work that fails step 4 returns to step 3. Small work may skip step 2 with a stated reason, up to 100 lines of code. Steps 1–5 run for every piece of work, step 6 only when you publish.

Three things are always yours: irreversible actions, pushing to a remote on the internet, and approving a release.

## Where the two views meet

Each step of the flow runs at a level of the topology, leaves a lasting record there and stops when something is missing:

| Step | Level | Record it leaves | What stops if it is missing |
|---|---|---|---|
| Open | Session | Opening record | A commit with no opening report in the last 24 hours |
| Plan | Work | `.agents/talimatlar.md`, `.agents/queue.md` | A commit not linked to a written request |
| Build | Work | Test result, updated docs | A commit without its test or docs |
| Commit | Project | A commit linked to its request and work item, `CHANGELOG.md` | A commit with a secret key, an agent identity, or daily work on the release branch |
| Close | Session → project | `CONTEXT.md`, `docs/handoff.md`, chat summary | Closing with an open request; a push that overwrites remote work or carries a secret key |
| Release | Project | Approval record, tag, `.agents/arsiv/<version>/` | A release without approval, tests or a required review |
| Upgrade | Kit → project | `.agents/kit.lock.json`, archive of old files | An upgrade that would write over uncommitted changes |

That is why a new chat or another agent can pick up where things stopped: the information is in a file at its level, not in the conversation.

Keel is not an agent or an AI model. It is a set of files and commands next to the tool you already use. It cannot tell whether the agent understood you or whether the tests are sufficient. The limits and the full gate list are in the [working guide](docs/calisma-duzeni.md) (Turkish).

<a id="decision-matrix"></a>

## Decision matrix

The third view: "state → decision → command". It answers the agent's "what do I do now" question in a single table:

| State | Decision | Command / skill |
|---|---|---|
| Verification red (`verify` FAIL) | Root cause first, then fix; never silence the symptom | `audit-triage` |
| Code/contract changed, step done | Test evidence and docs in the same commit | `adim kos -- <test>` → `checkpoint` |
| A separate request came in | Never switch before the active job; queue it | `queue add` → `queue done` when finished |
| Bug comes from the kit, seen in a project | Fix at the kit root, propagate via sync | `sync` / `upgrade <project>` |
| Mode, branch, pack or capability choice | Record who made the choice | `adim onayla <name> --by user` |
| Irreversible action or scope change | Ask one question, get approval | user |
| Unsure about something | Don't guess; mark `[?]` | `CONTEXT.md` open questions |
| Session or job ending | Handoff files, chat summary, release scope | `kapat` chain |
| Release requested | Agent proposes the number, user approves | `surum` |
| Same need came up twice | Permanent tool, not a throwaway script | `toolbox new` |
| Working in parallel with another agent | Don't write without a scope lock | `session start --scope` |

## What does it look like?

The agent reads the state and the next step before it starts. These images are real output from a trial project with some lines left out; the messages are in Turkish:

![Opening report](assets/ornek-acilis.svg)

When the docs are missing, the commit stops and says what to do:

![A commit stopped because its docs are missing](assets/ornek-kapi.svg)

## Quick start

```bash
# 1) Install the kit on your machine (once; Node 18+, no PowerShell needed)
node scripts/kit.mjs install --claude --codex
#    a new terminal now also has the short command: keel session open

# 2) Open a new project — lite profile
node scripts/kit.mjs init "Order Service" --path D:/projects/order-service --stack rust --git

# 3) Get the opening report inside the project folder
node .agents/bin/kit.mjs open --task "first task"
```

One-line install (Linux/macOS/Windows):

```bash
KEEL_KIT_REPO=<git-url> curl -fsSL <raw-url>/install.sh | sh -s -- --all
$env:KEEL_KIT_REPO="<git-url>"; irm <raw-url>/install.ps1 | iex
```

Details: [Installation](#installation) · [Commands](#commands)

## Commands by need

| Need | Command |
|---|---|
| Open a new project | `kit.mjs init "<Name>" --path <dir> --stack <stack> --git` |
| Align an existing project | `kit.mjs align <dir> --dry-run` → `--apply` |
| Propagate kit updates | `kit.mjs upgrade <project> --dry-run` → apply · `kit.mjs sync --external <project>` |
| Generate a skill / team | `kit.mjs new-skill "<Name>"` · `kit.mjs new-team "<Name>"` |
| Design a new doc template | `kit.mjs new-template designer/briefs/<pack>.json` |
| Spawn a sub-kit | `kit.mjs new-kit "<Name>"` |
| Machine audit | `kit.mjs verify` → work is not done until **0 FAIL** |
| Open / close a session | `kit.mjs open --task "<request>"` · `kit.mjs kapat` |
| Record a request and how it was understood | `kit.mjs talimat add` · `duzelt` · `done` |
| See which step or choice was skipped | `kit.mjs adim list` · `adim check` |
| Run tests with evidence, commit through the gates | `kit.mjs adim kos -- <test>` · `kit.mjs checkpoint` |
| Decide on skills, plugins, MCP servers, teams, hooks, permissions, evals and more; reopened when the project changes | `kit.mjs yetenek list` · `karar` · `ekle` |
| Keep decisions and the work queue | `kit.mjs karar` · `queue` · `adr` |
| Save a chat summary and transcript; in Claude Code and Codex the transcript is written automatically | `kit.mjs sohbet kaydet --ad <topic>` |
| Is this the kit or a product, in which situation, upgraded when | `kit.mjs kimlik` |
| Record a lesson together with its fix | `kit.mjs ders add` · `ders check` |
| Try the tests in a local Linux container (Docker optional) | `kit.mjs linux -- "<test>"` |
| Is the right skill picked, does the MCP server answer, does an outside skill look safe | `kit.mjs yetenek dene skill` · `dene mcp` · `tara <folder>` |
| Which ready-made tool would help (optional, Keel installs none) | `kit.mjs yetenek arac` |
| How much text the agent reads at the start, and is it over the limit | `kit.mjs yuk` |
| See unreleased work, the proposed version and missing conditions | `kit.mjs surum` |
| Several agents at once | `kit.mjs session start` (scope lock, separate worktree) |

## Rules that complete the flow

New projects start with the gates on. Beside the flow above, these also apply:

- Corrected requests and reverted changes go into a lesson log together with the fix that prevents a repeat.
- When a new Keel version is out, the opening report says so in one line; you decide whether to update (`KEEL_SURUM_KONTROL=0` turns it off).
- When a version is released, closed requests and finished work move to that version's archive folder; open work stays in one place.
- Running a command shows the short checklist of the matching skill once, so the agent does not have to look for the right rule.
- Choices such as mode, branch strategy and packs record who made them; a release stops while one is missing.
- Other project names, real e-mail addresses and local paths cannot enter a repository marked public.

Pass `--no-sdlc` at setup to turn the gates off. Details, including what code cannot measure, are in the [working guide](docs/calisma-duzeni.md) (Turkish).

## Kit repository layout

The top level of the topology, this repository:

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
modes/               project types: suggested packs, roles, gates and questions
mcp/                 MCP server that exposes the kit commands
research/            design research
migrations/          version migrations · tests/ — kit tests (node --test)
assets/              logo and static assets
```

Each project root carries `agent.config.json` (identity card): which kit, which version, which templates produced it — so `upgrade` knows what may change without touching the project's own documents.

## Growing the kit

1. **Library** — "I need a skill/team for X" → `new-skill`, `new-team`, `new-skills`
2. **Design** — "I need a new doc type" → brief JSON → template + schema (`new-template`)
3. **Factory** — "clone this machine" → `new-kit` (the kit copy produces its own templates/projects)
4. **Project** — "open a project in domain X" → `init` / `align` + `ask → fill → verify` doc pipeline
5. **Refresh** — fix at kit root, propagate via `upgrade`/`sync` to all projects

## Document pipeline

```
.agents/schemas/X.json ──ask──▶ .answers/X.json ──fill──▶ docs/X.md
        (questions)             (answers)          (anchored output)
```

Answers are stored under `.answers/`; `fill` can be re-run without asking again. Verification via `kit.mjs verify`: schema–template parity, required anchors, terminology, encoding.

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

## Installation

The kit is installed once; agent tools and projects find it wherever it lives (`KEEL_KIT_DIR` → `~/.keel` → source folder, in order). Node 18+, no extra dependencies.

```bash
node scripts/kit.mjs install --claude --codex   # pick tools (or --all, --dry-run)
node scripts/kit.mjs install --list             # installed tools
node scripts/kit.mjs uninstall                  # roll back
```

What gets recorded: config (`%APPDATA%\keel\config.json` / `~/.config/keel/config.json`), `KEEL_KIT_DIR` env var, `project-bootstrap` + `kit-kurulum` skills into each tool's user skill folder, and the `keel` and `kit` commands into `~/.local/bin` (on Windows they work in PowerShell, cmd and Git Bash; the installer tells you if the folder is not on PATH).

**Who configures what:**

| Layer | Done by | Coverage |
| --- | --- | --- |
| Shared rules | The kit (`AGENTS.md`) | Any tool that reads `AGENTS.md`; no extra setup |
| Global skills | `install` | Claude Code, Codex, Kiro, Antigravity, plus the shared `~/.agents/skills` folder (also read by Cursor, Zed, Copilot, Gemini CLI) |
| Tool-specific setup | The agent that opens the session | `.agents/adapters/<tool>.md`; included: Claude Code, Codex, Kiro, Antigravity, Devin. Any other tool writes its own file from `_template.md` |

The kit refuses to run below Node 18. In projects with gates enabled, commits stop when Node is missing.

## Commands

```bash
node scripts/kit.mjs help                 # command list (details: help <command>)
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
