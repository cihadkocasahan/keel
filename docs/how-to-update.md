# Documentation Update Guide

Every agent that changes code or a contract updates the related `docs/*.md` page **in the same commit**.

## Steps

1. Update the `docs/` page related to the changed module/contract (if none exists, add it under `mkdocs.yml` `nav:`).
2. Run the truth and drift check:
   ```bash
   node scripts/keel.mjs doc-check --strict
   ```
3. Verify the MkDocs build:
   ```bash
   node scripts/keel.mjs docs-site build
   ```
4. For a live preview:
   ```bash
   node scripts/keel.mjs docs-site serve --port 8899
   ```

For a new feature, a commit does not pass without a README (both Turkish and English) or a `docs/` guide change; if not needed, use `--no-docs "<reason>"`.

## Document standard

One fact lives in one document; the others link to it.

| Document | Holds | Updated when | Checked by |
|---|---|---|---|
| `README.md`, `README.tr.md` | What Keel is, install, first use | User-visible behavior changes | docs gate (`checkpoint`) |
| `docs/working-guide.md` | Daily flow, gates and their bypasses | A gate or command changes | `tests/doc-commands.test.mjs` (commands, options); reviewer |
| `docs/adr/` | Why a structural decision was made; superseded, not rewritten | A decision is made | `doc-check` (ADR list) |
| `docs/decisions.md` | Short decision log with who decided | `decision add` | `step check` |
| `CONTEXT.md` | Where we are and the single next step | Every session close and release | `doc-check` (stale version) |
| `CHANGELOG.md` | What changed for the user | Every `feat`/`fix` | docs gate, release gate |
| `skills/*/SKILL.md`, `.agents/personas`, `roles`, `workflows` | Instructions an agent follows | The command or file they name changes | `doc-check` (paths), `tests/doc-commands.test.mjs` (commands, options) |
| `INDEX.md`, `.agents/graph.json` | Generated maps, never edited by hand | `index`, `graph` | `index --check`, `verify` |

Rules:

- Write only what was measured or can be opened; a path in backticks must exist.
- Reality wins: if code and document disagree, find which one is wrong before editing either. An accepted ADR makes the code wrong; otherwise the document is.
- Put the command that proves a rule next to the rule. A rule nothing checks is marked as advice.
- Delete outdated text; do not leave old and new side by side.
