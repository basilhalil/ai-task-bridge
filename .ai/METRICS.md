# Metrics (optional)

Real values only. Unknown → `—`. Never estimate usage or tokens.

| Task ID | Route | Planner | Implementer | Model versions | Elapsed time | Rework rounds | Test results | Usage consumption |
|---|---|---|---|---|---|---|---|---|


## ATB-0003 live smoke checks (2026-12-03)

| Task | Scenario | Elapsed seconds | Fix rounds | Result |
| --- | --- | --- | --- | --- |
| ATB-0003 | Bundled Codex implementation | 27.46 | 0 | Windows provisioning failure; task READY, exit 4 |
| ATB-0003 | Standalone Codex implementation | 22.65 | 0 | Windows provisioning failure; task READY, exit 4 |
| ATB-0003 | Claude review of a seeded fixture | 20.33 | 0 | DONE, exit 0 |
| ATB-0003 | Codex and Claude in normal Windows PowerShell 5.1 | 108.72 | 0 | EXECUTE to TESTED, REVIEW to DONE |

## Auto-run metrics

| Task | Route | Implementer | Reviewer | Elapsed seconds | Fix rounds | Final status | Usage |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ATB-0004 | STANDARD | codex | claude | 806.87 | 0 | BLOCKED | — |
| ATB-0004 | STANDARD | codex | claude | 334.48 | 1 | DONE | — |
