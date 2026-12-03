# EXECUTE / FIX / RESUME workflow
1. Read the task file (RESUME: start from its Checkpoint). Check `git status`, branch, existing changes.
2. Take the `active_agent` lock (see core protocol).
3. Confirm the plan still matches the code. Don't re-analyze the project or redesign.
4. Implement in phases; checkpoint after each. Document any necessary deviation under Decisions.
5. Run the required tests; record the exact commands and real results.
6. FIX: address only the open Review Findings, then re-test.
7. Set status (TESTED / BLOCKED) and release the lock. In an auto-run, leave `TASKS.md`
   to the orchestrator and leave all changes in the working tree for user review and commit.
   A commit is never required to finish a non-interactive run. Otherwise update `TASKS.md`.
8. Tell the user: short summary, task ID, next step.
