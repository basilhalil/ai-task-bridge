# Evaluate a workflow

Run the same small feature on separate checkouts with Claude alone, Codex alone, and Claude planning with Codex executing. Interrupt the paired run once after a checkpoint and conduct a RESUME. Use the same acceptance tests in all runs.

Record elapsed time, clarification questions already answered by the task file, test outcomes on the first TESTED claim, and review rework in `.ai/METRICS.md`. Record usage only if reported by the assistant tooling.

Across several tasks, aim for at least 80% handoffs without redundant questions, at least 90% resumes without repeated work, and at most one rework round per STANDARD or DESIGN task on average. Time a clean installation through the first planned task with a two-minute target. Run `atb doctor --budget` for the 8 KiB always-loaded limit.
