# AI Task Bridge — Core Protocol (v2.2)
Always-read core. Command details live in `.ai/protocol/*.md` — read only the one you need.

## Language
Instruction/task files, code, commits: English. Talk to the user in `config.json → userLanguage`.

## Routes
- **FAST** — small/clear change: implement + test directly. No task file required.
- **STANDARD** — feature: Claude plans → Codex implements + tests.
- **DESIGN** — UI: Claude designs + prototypes → Codex integrates → optional visual review.
- **CRITICAL** — security, permissions, money, data migration: plan + risk analysis →
  feasibility + implementation → independent review → **user approval**. No production deploy without it.
- **RESUME** — continue from the task's last checkpoint after verifying the real code state.

## Commands (any language, natural phrasing)
PLAN/خطط → `protocol/plan.md` · EXECUTE/نفذ, FIX/أصلح, RESUME/أكمل → `protocol/execute.md` ·
REVIEW/راجع → `protocol/review.md` · STATUS/حالة → read `TASKS.md` (or run `atb status`).
RUN/شغّل <ID> → `npx ai-task-bridge run <ID>` · PLAN+RUN/خطط وشغّل → plan, then run the READY task.

## Tasks
- ID: `<prefix>-NNNN`; next = highest in `TASKS.md` and `tasks/` + 1; only the planner allocates.
- One file per task: `.ai/tasks/<ID>.md` from `TASK_TEMPLATE.md`; front matter is the source of
  truth; `TASKS.md` is an index. Assets: `.ai/assets/<ID>/`.
- Status: PLANNING → READY → IN_PROGRESS → TESTED → DONE; also BLOCKED, CHANGES_REQUESTED.
  TESTED only if required tests were actually run. CRITICAL needs review + user approval for DONE.

## One writer at a time
Before editing code set `active_agent: <Name>@<UTC time>` in the task; set `none` at handover.
Don't edit while another agent holds it, unless it is older than 24 h or the user says it is
stale — then note the takeover in the checkpoint. Sync files first if agents use different worktrees.

## Checkpoint (after every significant step — limits end sessions without warning)
Update the task's Checkpoint: done, files, branch/HEAD, uncommitted changes, tests run + results,
remaining, blockers, exact next step.

## Economy
Read only needed files; never all old tasks. Don't redo finished work or reopen settled decisions.
No double review for simple work. Update `PROJECT.md` only for lasting changes. Never invent
usage/token numbers or test results.

## Safety
No secrets or sensitive personal data in any file. Never revert others' changes. No push, deploy,
destructive deletion or risky migration without user approval. Keep existing project rules.
