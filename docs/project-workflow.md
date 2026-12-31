# Project team and acceptance evidence

Init creates `.agents/project-workflow.json` and the `teams/project-delivery/TEAM.md` contract for the first time in the `lite` and `full` profiles. The single source of the team text is `payload/lite/team.md.tpl` in the Keel repository. For an existing project `keel.mjs align <project> --dry-run` shows the proposal and `--apply` completes the missing pieces; `keel.mjs workflow-init` writes only the team and gate profile. `keel.mjs open` and `keel.mjs project-workflow inspect` show the active team. The project owner can turn the profile's team path into an existing team. Re-running init preserves the profile and the team contract.

Commands below are for the `full` profile. In `lite` projects use `.agents/bin/` instead of `scripts/`; in `thin`/`attached` projects use the global `keel` command.

## Review and Release

While working, learn the responsibility from the team file and the scope from the spec and task list. Use the acceptance checklist in customized projects. The relevant projects determine which design or product-management documents are required.

Keep evidence belonging to the same revision as JSON at a project-relative path. Example schema for process identity and test evidence:

~~~json
{
  "revision": "0123456789abcdef0123456789abcdef01234567",
  "implementer": "builder-id",
  "results": [
    { "id": "scope", "status": "passed", "artifact": "specs/example/tasks.md" },
    { "id": "verification", "status": "passed", "artifact": "evidence/tests.txt" },
    { "id": "independent-review", "status": "passed", "artifact": "evidence/review.md", "reviewer": "reviewer-id" }
  ]
}
~~~

`Review` requires scope, verification and independent-review evidence. `Release` adds these to product acceptance and the relevant surfaces in the profile. Surfaces detected in the profile are included by default. If narrowing the scope, determine the `--area` value reliably in the release workflow. A general `inspect` call shows the profile and step identities.

~~~bash
node scripts/keel.mjs project-workflow verify --stage Review --revision <commit> --evidence evidence/review.json
~~~

If verifying a release candidate, pass the in-project file with `--candidate`. The command compares its SHA-256 with `candidateSha256` in the evidence.

If you want a merge or release condition, call this command from the relevant CI job and enforce the check result in repo or release rules. Leave the status of unrun scenarios open. The script checks that identities and revision are consistent inside the record and that evidence files exist. The real reviewer identity and test output must be provided by CI or the review system's own trusted records. The script does not start tests, editors, subagents, services or deployments.

## Running the persistent workflow

The runner is a Node script (Node 18+). A snapshot of the recipe is recorded into the run record at start. `start` prints the run id, `claim` prints the claim id; both are JSON.

~~~bash
node scripts/workflow.mjs start --recipe full
node scripts/workflow.mjs inspect --run <run>
node scripts/workflow.mjs claim --run <run> --step prepare --role coordinator --actor planner
# Do the preparation step in the defined scope and record the evidence.
node scripts/workflow.mjs complete --run <run> --claim <claim> --result ok
node scripts/workflow.mjs follow --run <run> --seconds 30
~~~

- **Lite:** preparation → verification.
- **Full:** preparation → implementation → parallel verification and doc check → independent review. Review finishes with `approved`, restarts from implementation with `changes_requested`. After two rounds an explicit decision like `resume --extra 1` is required.
- **Handoff pilot:** `start --recipe handoffs` opens two independent audit steps. Workers are split into `Keel` and `relay` steps. Each worker reads the delivery file and Git revision in the relevant repo and records the result with `complete --evidence <reference>`.

| Operation | Behavior |
| --- | --- |
| `list`, `inspect --run <run>` | Current state, steps, attempts, evidence references and liveness. |
| `follow --run <run>` | Publishes state changes as JSON lines. Exits on terminal state or after the duration. |
| `pause`, `resume` | Suspends new claims, pauses when in-flight steps finish. Resume continues from the same record. |
| `stop` | Blocks subsequent steps and late result notifications. Work in an external executor is closed separately; existing files stay on disk. |
| `heartbeat --claim <id>` | Extends the timed ownership of the active step. To reopen an expired step first check the previous executor and side effects, then use `retry --step <step> --confirm`. |
| `complete --result retryable --evidence <error-code>` | Two consecutive identical errors produce a `stalled` wait. `input_required` and `quota` are separate reasons. Continue with `resume --confirm` once resolved. |

The orchestrator and workers may use the same terminal, nested sessions or different clients. The main agent starts the worker from its own client and passes the scope. The CLI claims the step and keeps the state and delivery reference. An MCP client can query states in the Keel root read-only with `keel_workflow_status`. The `keel.mjs session` scope lock and `keel.mjs project-workflow` evidence verification apply. Pass the `claim` value only to that step's worker. The local OS/file access is the trust boundary.

The project profile may enter version control under `.devin/workflows/`. It is selected explicitly with `start --file .devin/workflows/delivery.json`. The recipe contains `schema: 1` and `stages`. Each stage is an array like `[{"id":"verify","role":"verifier"}]`. Steps in the same stage may be claimed in parallel. It accepts optional `repeat`, `from`, `review` and `max` fields. Local records live under `.agentwork/workflow-runs/` as consecutive atomic file revisions. The file system must support hard links. Record the in-project path of the evidence instead of the user session, credentials or sensitive output.
