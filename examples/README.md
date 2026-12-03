# Example handoff

Ask Claude `PLAN: Add a health check`. Claude creates a task with scope, a proposed endpoint, and an acceptance test. Send `EXECUTE <task ID>` to Codex. Codex records the implementation and actual test results in that task file so either assistant can resume from the checkpoint.
