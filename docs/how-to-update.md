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
