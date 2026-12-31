# Working Guide — from session open to close

This guide explains how work progresses in a Keel-bound project and which steps cannot be skipped. In harness (`thin`/`attached`) mode commands run directly as global `keel …` and process records live under `~/.keel/workspaces/<id>/` (in legacy `lite`/`full` projects `node keel.mjs …` keeps working). For the detailed 3-root architecture see `docs/harness-runtime.md` in the Keel repository.

## One session

| Order | What to do | Command |
|---|---|---|
| 1 | Get the opening report: state, unfinished work, missing choices | `keel.mjs open --task "<request>"` |
| 2 | Write what was said and what was understood | `keel.mjs instruction add --said … --understood … --plan … --done-when …` |
| 3 | Queue the work and start it; open a sprint if large | `keel.mjs queue add "<work>"`, `queue start` · `sprint open <NNN>` |
| 4 | Change code and the related doc together | — |
| 5 | Run the test leaving evidence | `keel.mjs step run -- <test command>` |
| 6 | Commit | `keel.mjs checkpoint --message "…" --files a,b` |
| 7 | Close the instruction and the work item | `keel.mjs instruction done <T-…> --result … --evidence …` · `queue done` |
| 8 | Close the session | `keel.mjs close` |

A misunderstood request is not deleted, it is corrected: `keel.mjs instruction correct <T-…> --understood "<the right one>"`. If the work of a closed instruction is still ongoing it is reopened: `keel.mjs instruction reopen <T-…> --note "<why>"`. Write a new record for a separate request.

Command names are English. The old Turkish names (`kapat`, `talimat`, `adim`, `sohbet`, `yetenek`, `ders`, `karar` …) keep working as aliases.

## Which step stops

In new projects the gates are on (`agent.config.json` → `sdlc.enforce`). Full list and current state: `keel.mjs step list`; missing only: `keel.mjs step check`.

| Gate | Where it stops | Reasoned bypass |
|---|---|---|
| Opening report in the last 24 h | checkpoint | none |
| Unfinished previous session | checkpoint | `step takeover --note "<state>"` |
| Instruction binding; must exist in the ledger and be open | checkpoint, commit-msg | `--trivial "<reason>"`; never for `feat` code; at most 100 code lines (tests and docs do not count; CSS and HTML count only inside code folders like `src/`) |
| Work unit: feat, fix, refactor, perf must bind to the next work item or an open sprint | checkpoint, commit-msg, close | `--trivial "<reason>"`; same limit |
| Test evidence (feat, fix, refactor, perf; `--trivial` does not skip it) | checkpoint | `--no-tests "<reason>"` |
| CHANGELOG and user docs | checkpoint, commit-msg, close | `--no-docs "<reason>"` |
| Daily work must not land on the release branch | checkpoint, commit-msg | `--milestone` on a release |
| Release: approval, number, CHANGELOG, tests, CI and upgrade declaration; review on high risk | `sprint close`; unapproved tag caught at close | none |
| Commit identity: agent names, missing or different-from-registered names do not pass; a different name is approved only by the user (`committer --approve --by <user>`). To register a teammate on the machine use `committer --add-member --name "<name>" --email "<email>" --by <user>` (list: `--list-members`, remove: `--remove-member`); agents cannot add members or approve. If there is no machine record, the human identity in the global git config is registered automatically at the first checkpoint; an agent identity is never registered | pre-commit, commit-msg, checkpoint | none |
| Secrets: known key formats (GitHub, OpenAI, Anthropic, AWS, Google, GitLab, npm, Slack, Stripe, JWT, NATS) and private-key headers; plain passwords are not detected | pre-commit, commit-msg on `git merge`, pre-push for every outgoing commit | `gitleaks:allow` on the line for sample values |
| Shared branch (`master`, `develop`, `main`): not pushed while the remote has commits we lack, not deleted remotely. Personal branches are free. The project's own push step (e.g. Git LFS) runs in `.githooks/pre-push.local` (line endings must be LF) | pre-push | none |
| Choices recorded and applied | close, release | `--allow-open "<reason>"` |

In harness (`thin`/`attached`) projects a 3-line bridge that does not enter Git (`keel hook pre-commit`, `commit-msg`, `pre-push`) is installed under `.git/hooks/`; this way all projects' hooks instantly use the new version when global `keel-kit` is updated. In legacy `lite`/`full` projects the `.githooks/` scripts call the `keel.mjs` copy inside the project and are refreshed by `keel upgrade`. Do not edit the project bin folder by hand — it breaks alignment.

Reasons are written into the commit body and can be found later. Code cannot measure: that the agent understood correctly, that the doc is correct, that the test is sufficient, that the commit type was chosen correctly, that the approval really came from the user, that the reported CI result is correct. `git commit --no-verify` skips the hooks; such a commit is caught at close; it is not caught only if it was bound to a closed instruction.

## Work unit

Checkpoint writes the active work and open sprint into the commit body itself (`Work: Q-007, SPR-002`); to bind to another work item use `--work Q-NNN`. When making a plain `git commit` you write that line yourself. A small fix does not need a sprint, a queue record is enough.

To queue many items at once use `queue add --file <file>`: one work item per line, a `[Pn]` prefix sets that line's priority, lines starting with `#` and empty lines are skipped, duplicates are deduplicated. A risk list from an analysis or scan output enters the queue in a single command. A commit that closes a record (when inside the ledger file), a merge, a revert and `--amend` do not stop.

## Release

`keel.mjs release` shows the work that entered since the last tag, the proposed number and the missing requirements; it writes nothing. The opening report also counts work that has not reached the release branch.

| Since the last tag | Number |
|---|---|
| Fixes only | patch (1.4.2 → 1.4.3) |
| New feature | minor (1.4.2 → 1.5.0) |
| Breaking change | minor on 0.x, major after 1.0 (1.4.2 → 2.0.0) |
| Docs, notes, tests, session records only | no release |

The agent prepares and proposes the release; the user decides whether it ships. Approval is recorded separately for each number:

```bash
keel.mjs decision add --class kullanici --what "v1.5.0 release" --scope surum/v1.5.0 --approved-by "<name>"
keel.mjs sprint close 004 --evidence "CI: <run>; upgrade: <attempt>; review: <who, what found>" --dry-run
```

Without approval the sprint closes with `--no-release` and `CHANGELOG.md` entries stay under `[Unreleased]`. When approval arrives the same sprint is turned into a release with `--tag v1.5.0`; a clean tree is required and the sprint gates re-run. Work merged by hand with `git merge` is not stopped; it shows up at open as untagged work.

## Choices

For mode, profile, branch strategy, packs and discovery questions, who decided is kept in the card. If the user said it: `keel.mjs step approve <choice> --by user`; if the agent chose: `--by agent`. An agent's choice passes but shows up in every opening report as pending presentation. If the value changes later the approval drops.

## Capability setup: skill, plugin, MCP, team, hook and others

No matter which agent tool runs, the decisions are read from the same file: `.agents/capabilities.json`. The agent determines the need itself and writes the reason; "not needed" is also a decision.

Areas: skill, plugin, MCP, team, persona, subagent, hook, instruction file, command, memory, information source, model, permission, scheduled job, CI agent, evaluation test, budget, observability, agent-to-agent communication and security review of external plugins. A need not in the list is added with `capability field <name> --what … --why …`. In most projects most areas are "none"; areas without evidence are closed in a single command (`capability decide command,a2a,eval --value none …`).

If a need appears later: when a new technology, database, LLM dependency or CI enters the project the related decision reopens by itself. Open and checkpoint show it; close and release stop on it. The agent notices the need code cannot measure and renews the decision by hand.

Source order: already in the project → Keel pack → installed on the machine → produce in the project → official source → community repo. The last two are not recorded without user approval, address, pinned version and license. Authorization, cost and hard-to-revert installs are also asked of the user. Keel does not download plugins itself.

```bash
keel.mjs capability list
keel.mjs capability decide mcp --value none --why "no external system" --by agent
keel.mjs capability add plugin <name> --source official --url https://… --version 1.2.3 --license MIT --why "…" --by user
```

`keel.mjs capability gap` shows in which area Keel offers no producer, audit, trial, transport or tool support, with the reason.

An MCP server, plugin, hook or subagent found in the project but not recorded stops the close.

## Thin project decision-record backlog

A freshly attached thin project accumulates `keel step check` findings until its first close. Fleet scan 2026-12-28: 19 of 20 workspaces carry 12–22 findings each. **Fleet pass done 2026-12-28 (Q-092/Q-093 + batch):** every workspace is now at 0–6 findings; one workspace is fully clean. Two keel bugs were fixed along the way — the `paket.*` gate now checks the engine's `skills/` for thin/attached (Q-092), and `attach` is idempotent, preserving `secimler`/`skillPacks`/`sdlc`/`pack` and normalizing `.codex/hooks.json` (Q-093). Remaining findings are owner/session-bound only:

| Finding | Clear with |
|---|---|
| Choices without a recorded decider (`profil`, `mod`, `kapilar`, `dal-stratejisi`, `paketler`) | `keel step approve <choice> --by agent\|user` |
| ~19 undecided capability areas | `keel capability decide <areas> --value none --why "…" --by agent` |
| Unregistered hooks in `.claude/settings.json` | `keel capability add hook <Event> --source .claude/settings.json --why "chat record" --by agent` |
| Missing `mod.kapi.keel-verify` gate | `keel step apply` |
| Detected-but-unselected packs | `keel packs --add <p>` / `--remove <p>` |
| No opening report in 24h | `keel open --task "…"` (clears naturally) |
| Unclosed previous session | `keel step takeover --note "…"` — needs judgment |
| Missing project brief (`tarif`) | `proje-tarifi` skill — needs user answers |
| Discovery questions (`kesif.*`) | `keel discover` — user decisions (release scope, store, platform order, permissions) |
| Commits without instruction records | backfill `keel instruction add` |
| Missing `master` branch | create per branch strategy |
| Unfilled chat summary | `keel chat` flow at session close |
| Pre-existing open instructions (`kapat`) | project session verifies outcome, then `instruction done`/`drop` — do not bulk-close without checking |

Agent-decidable rows were cleared in one pass per project; `tarif`, `discover`, `takeover`, `kapat` and `sohbet` still need the project owner or a dedicated session.

## Closing a session

`keel.mjs close` processes these rings in order and stops on red; fix and run the same command to resume where it left off:

1. **audit** — verify, doc check, skipped steps, last test result
2. **instruction** — no open record remains; if work is half-done `--handoff "<why>"`
3. **work commit** — no uncommitted work file remains
4. **merge** — a parallel session's branch merges into the work branch, the session record closes
5. **chat** — the dump is refreshed, the summary must be written and current up to the last message; if not needed `--no-chat "<reason>"`
6. **state** — `CONTEXT.md` and `docs/handoff.md` must have been updated in this session
7. **state commit**
8. **push** — the work branch goes only to the repo on the local network; for an internet repo `--push <name>`, to close without pushing `--no-push "<reason>"`

Merging into the release branch and tagging are not in this chain; those are `keel.mjs sprint close`'s job.

A session record closed by hand (`keel.mjs session end --id <id>`) must carry evidence: `--verification "<command and result>"` is required on every close path — plain `end`, `end --merge` and the remote hand-in; when there is genuinely nothing to verify, `--allow-unverified "<reason>"` records why. The `close` chain supplies this itself.

## Identity and state

Keel manages itself with Keel's rules, and the product inherits the same rules. So they do not mix, the opening report writes in the first lines whether this place is **Keel or a product**; it reads this only from `agent.config.json`. The same line states the current state and the rule most easily confused at that state (ADR 0044):

| State | When |
|---|---|
| Developing Keel | In the Keel repo itself or a derived Keel |
| Deriving a new Keel | `new-keel` just finished |
| Product from scratch | Product installed, no profile yet |
| Daily work on a product | Ordinary work on a profiled product |
| Upgrading the product | `upgrade` written, not committed |
| Adding Keel to a project | No Keel in the folder or first alignment not committed |

`keel.mjs identity` shows install, upgrade and gate moments on a single timeline.

## Command bindings

Remembering the right skill is not left to the agent. When a Keel command runs for the first time in a session, the short checklist from that work's skill appears by itself; when the work finishes the next step is stated (ADR 0043). On second use it stays silent and does not change the command's real output. To turn it off: `KEEL_BAG=0`.

Seeing the list does not mean it was applied; skipped steps are still stopped by the gates.

## Review and Linux test

Review depth is chosen by the change's risk (ADR 0046):

| Risk | Example | Expected |
|---|---|---|
| low | docs, tests | audits green |
| normal | ordinary code | tests green |
| high | gates, entry points and authorization, payments, data migration, infrastructure | someone other than the author reviews; a release requires it |

- **Weakening test:** if a test is deleted, reduced or skipped, checkpoint warns and writes it into the commit body. It does not stop, but it is not hidden either.
- **Linux:** `keel.mjs linux -- npm test` tries the committed state as a full package in a local Linux container (Docker is optional; Keel does not install it or pull images). Otherwise the CI result is consulted. Only Keel's own release requires this run.
- **Audit scope (`.agents/verify.ignore`):** `verify` content checks (links, placeholders, i18n) skip vendored/generated trees matched by `.gitignore` and `.agents/verify.ignore` patterns.

## Record archive

When a release ships, closed instructions and finished work items move under `.agents/archive/` into that version's folder. Open items stay in place, identities do not change. Find an old record with `keel.mjs instruction show <T-…>`.

During upgrade, untouched retired Keel files are deleted directly (`[remove]`); only hand-edited or `--allow-dirty` dirty files go under `.agentwork/archive/`, at most the **last 3 upgrade archives** are kept and older ones are deleted automatically.

## Lesson ledger

So the same mistake is not made twice, every lesson is written together with its solution (ADR 0045): what happened, why it was not caught, what changed, what the evidence is. The strongest solution is chosen: **automatic** (code does it itself), **gate** (cannot pass without it), **warning**, last **written rule**.

- If an instruction is corrected or reopened, or a commit is reverted, Keel sees it and asks for its lesson at close. "Not a lesson, because…" is also a valid answer: `keel.mjs lesson none --trace <trace> --why "<reason>"`.
- A lesson that concerns everyone is written as a proposal with `--keel`. In Keel, `keel.mjs lesson apply <product folder>` receives the proposals; turning them into rules is approved only by you.
- Code cannot see a mistake the agent did not notice and you did not mention. Independent review is needed for big changes for this reason.

## Chat record

`keel chat save --name <topic>` writes the full dump under `stateRoot/.agentwork/chats/` (outside git) and opens a summary skeleton under `docs/chats/`. Optionally, background zero-wait automatic recording can be enabled with `keel setup --chat-hooks` (`keel chat hook --bg`); to turn it off `keel setup --no-chat-hooks` (ADR 0042, ADR 0053):

| Tool | Level | What happens |
|---|---|---|
| Claude Code | automatic | Written after every reply, before context compaction and when the session ends |
| Codex | automatic | Same; the project must be marked trusted, you must approve the new hook once |
| Devin | automatic | When the session closes, Devin's on-disk dump (`history_*.md`) is found and converted; `transcript_path` does not come in the hook payload |
| Kiro, Antigravity | reminder | Dump cannot be taken; the agent writes the summary, `close` does not pass an empty summary |

This writing makes no model call, adds nothing to the chat, spends no token. The opening report states the level.

On Windows, agent hosts spawn hook commands with a visible console, so every hook fire flashed a `cmd` window. Keel prefers a launcher that needs no runtime install: when `wscript.exe` is available (always on Windows) and the `keel-hidden.js` JScript launcher sits next to `keel.mjs`, hooks run as `wscript ".agents/bin/keel-hidden.js" open --hook` — the launcher is a GUI-subsystem host that forwards stdin/stdout and starts `node keel.mjs` with `CREATE_NO_WINDOW`, so hooks run with no window and no Python needed. If `pythonw` is on PATH instead, the `keel-hidden.py` launcher is used the same way. Without either launcher the plain `node keel.mjs …` form is kept; the wrapper always exits 0 so a hook failure can never block a turn.

Only the agent can write the summary. If new messages arrived after the summary, `close` and release stop: `keel.mjs chat new` shows unprocessed messages, the summary is updated, `keel.mjs chat processed` marks it.

To turn reading off: `KEEL_SOHBET=0`.

Known secret patterns, emails and IPs are masked; a password made of plain words is not recognized. Read the dump before committing it to git.

Masking happens in Keel's copy; the raw dump the tool keeps on disk (like `%APPDATA%\devin\cli\summaries\history_*.md` in Devin) is the provider's file, Keel cannot mask it. These files are outside git but stay unmasked on disk; be careful on shared machines or synced folders.

## Shared repo

If the repo is public to everyone, write `"paylasim": "public"` into the card. From then on the names of other projects on the same machine, real emails, the user folder and internal network addresses cannot enter a commit. Manual scan: `keel step secrets`; including history: `keel step secrets history`. A name that triggers a false positive is added to the `gizli.haric` list in the user's `keel/config.json`.

## Parallel sessions, Domain Pack and client detection (ADR 0053)

- **Parallel queue:** When multiple clients (Devin, Claude Code, Antigravity, Codex) or chats work on the same project, use `keel queue assign <Q-NNN> --session <id>` (with mailbox notification), `keel queue claim <Q-NNN> --session <id>`, `keel queue release` and `keel queue done --session <id>`.
- **Client detection:** `instruction add`, `decision add`, `lesson add` and `deliver` records automatically write the running client (`detectAgent`) into the `- **Ajan:** <client>` field.
- **Non-software domains (`vcs: none`):** `keel pack init|verify|list` produces sector-specific Domain Packs (`packs/ops-generic/` is the built-in reference); instead of commit use `keel deliver --summary "…" --approved-by "…"`.
- **Setup and backup:** `keel setup` (interactive/parameterized), `keel export --all` / single project and `keel import [--project <new-path>]`.
- **Subagent roles:** `.agents/roles/<role>.md` holds reusable behavior contracts (spec-writer, plan-author, builder, reviewer, workflow-runner); `keel agent new "<name>" --role <role>` injects the contract into the generated agent file for claude-code, devin, kiro and antigravity runtimes (codex keeps a capability record only). `orchestration.md` maps work stages to suggested roles and `recon` proposes `--role` in its agent suggestion.
- **Work board and version:** `keel board` prints one screen with the active/queued queue items, sessions, workflow summary and unread mail; `keel version` (or `--version`) prints the installed release.
