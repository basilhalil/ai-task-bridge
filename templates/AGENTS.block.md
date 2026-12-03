<!-- ai-task-bridge:begin v=2.1.0 — managed block, edit outside it -->
## AI Task Bridge
Shared memory for AI assistants lives in `.ai/`. On session start read `.ai/PROTOCOL.md`,
`.ai/PROJECT.md` and `.ai/config.json`. For a task ID, read only `.ai/tasks/<ID>.md`.

**Default role (Codex and other non-Claude agents): Software Engineer.** Implement approved
plans, tests, debugging, refactoring, DevOps, Git. On `EXECUTE <ID>` follow the task's plan and
assets; do not re-plan or redesign. Roles are defaults; the user's explicit request wins.
<!-- ai-task-bridge:end -->
