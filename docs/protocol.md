# Protocol

| Route | Workflow |
| --- | --- |
| FAST | Implement and test a small, clear change. A task file is optional. |
| STANDARD | Plan in Claude, implement and test in Codex. |
| DESIGN | Store prototypes in `.ai/assets/<ID>/` and integrate the approved design. |
| CRITICAL | Plan risks, implement and test, obtain independent review and user approval. |
| RESUME | Verify the checkout and continue from the task checkpoint. |

Use PLAN to reserve an ID and record acceptance tests, EXECUTE to implement, REVIEW for findings, FIX for corrections, and RESUME to continue interrupted work. STATUS reads the generated index.

The task file is authoritative. Coordinate one writer through `active_agent`, write checkpoints after meaningful steps, and regenerate the index with `atb status --write`. Keep project facts in `.ai/PROJECT.md` and preferences in `.ai/config.json`. The core protocol links to the longer workflow for each command.

Use RUN / شغّل with an existing task ID to start the [optional auto-run loop](auto-run.md). PLAN+RUN / خطط وشغّل asks the planner to write the plan and start the loop when the task is READY.
