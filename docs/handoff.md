<!-- template: handoff | şema: handoff (veya project) | üretim: scripts/fill.ps1 -Schema handoff -->
# Handoff — Keel

- **Date:** 2026-12-31
- **Last work:** docs(context): refresh state and handoff, archive finished work list
- **State:** `v0.63.1` released; Q-118..Q-126 on `develop` and `master` without a tag; Q-128 only on local `develop`, not pushed or installed.
## 1. Done
<!-- @id:DONE @required:true -->
- 2026-12-29 — docs(skills): "Dış kaynaklar" section in skills/README.md (agentskills.io spec + skill-creation guides, agent-plugins.org, community repos, local scout); skill-uretici sources pointer; commit ee8c19d on develop, pushed
- 2026-12-31 — docs(context): archive stale now-bullets to handoffs (Q-113, T-20261231-05)
- 2026-12-31 — [milestone sprint-023] chore: close sprint 023
- 2026-12-31 — fix(hooks): windowless wscript+keel-hidden.js launcher, no Python needed (Q-116)
- 2026-12-31 — fix(doc-check): check agent instructions and stale status, quote step run arguments
- 2026-12-31 — chore(instructions): close T-20261231-11 (gate fixes)
- 2026-12-31 — chore(queue): close Q-120 doc and code audit
- 2026-12-31 — docs(context): refresh state and handoff, archive finished work list
<!-- @end -->
## 2. Work in progress
<!-- @id:WIP @required:true -->
- 15 bağlı proje eski sürümde: çalışma ağacı kirli, bir oturum açık ya da git kaydı bozuk; dokunulmadı.
<!-- @end -->
## 3. Next command
<!-- @id:NEXT @required:true -->
Atlanan 15 bağlı projeyi yükselt: `keel upgrade --all --dry-run`; çalışma ağacı kirli ya da açık oturumu olan proje bitince tek tek `keel upgrade <proje>`.
<!-- @end -->
## 4. Traps
<!-- @id:TRAPS @required:false -->
- In bulk renames the file fields (`sdlc.ders`, `yarim.sohbet`), shell `$$` and Turkish payloads stay unchanged; the mapping lives only in `scripts/lib/aliases.mjs`, audited by `tests/topology.test.mjs`.
- On Windows, if an external path is filtered with `-Only`, normalize it with `Resolve-Path`. Run records live in the local `.agentwork/workflow-runs/` directory.
- This app's (Claude desktop) `%APPDATA%`/HKCU writes are virtualized: `install` must run in the user's own terminal.
- Line endings: repo is `* -text`; the editor writes LF via `.editorconfig`. On Windows the global `core.autocrlf=true` setting may print a warning; the Keel repo uses local `false`.
<!-- @end -->

## 5. File anchors
<!-- @id:ANCHORS @required:false -->
- [Usage guide](project-workflow.md) and [live state](../CONTEXT.md).
<!-- @end -->
