# AI Task Bridge v2.0 — Protocol

Shared workflow for Claude Code and OpenAI Codex. Keep it short; the task file holds the details.

## 1. Routes (choose automatically)
| Route | Use for | Flow |
|---|---|---|
| **FAST** | Small edits, bug fixes, clear tasks | Any assistant: implement + test directly. No planning doc or double review needed (a task file is optional). |
| **STANDARD** | New features | Claude: requirements + plan → Codex: implementation + tests. |
| **DESIGN** | UI / visual experiences | Claude: creative direction + UI/UX + actual prototype → Codex: integration + functionality + tests → Claude: optional visual review. |
| **CRITICAL** | Security, permissions, financial ops, data migration, high-risk changes | Claude: architecture + risk analysis → Codex: feasibility review + implementation + tests → Claude: independent review → **User: final approval**. Never deploy to production without user approval. |
| **RESUME** | Limit reached / switching assistant | Read task file + last checkpoint, verify real code state, continue the current phase without redoing finished work. |

DESIGN tasks must document, where relevant: colors, typography, spacing, components, motion,
responsiveness, use cases/states, and RTL/LTR support.

## 2. Commands (Arabic / English, natural language accepted)
| Arabic | English | Meaning |
|---|---|---|
| خطط | PLAN | Create a task and plan (§5) |
| نفذ | EXECUTE | Implement a task (§6) |
| راجع | REVIEW | Review a task (§7) |
| أصلح | FIX | Fix review findings / failing tests of a task, then re-test |
| أكمل | RESUME | Continue a task from its last checkpoint |
| حالة | STATUS | Summarize project or task status from `TASKS.md` / task file |

Examples: `خطط: تطوير واجهة تسجيل الدخول` · `نفذ ATB-0001` · `راجع ATB-0001` · `أكمل ATB-0001` · `حالة المشروع`

## 3. Task IDs and files
- ID = project prefix (see `PROJECT.md`) + 4-digit sequence: `ATB-0001`.
- Next ID = highest existing ID in `TASKS.md` and `.ai/tasks/` + 1. Verify it does not exist.
- One file per task: `.ai/tasks/<ID>.md`, created from `TASK_TEMPLATE.md`.
- Design assets/prototypes: `.ai/assets/<ID>/`.
- `TASKS.md` = one-line index per task. Never duplicate task details there.

## 4. Lifecycle
`PLANNING → READY → IN_PROGRESS → TESTED → DONE`, plus `BLOCKED` and `CHANGES_REQUESTED`.
- External review is optional for normal tasks; TESTED → DONE may be set by the implementer.
- CRITICAL tasks need an independent review **and** user approval before DONE.
- A task is not TESTED unless the required tests were actually executed.

**Active Agent:** before editing the working tree, set `Active Agent` in the task file to your name
(`Claude` / `Codex`); clear it (`none`) at handover. If another agent is active, do not edit —
tell the user. If the two assistants use different folders/worktrees, sync task files, assets and
required code before handover.

## 5. Planning workflow
1. Read project context (`PROJECT.md`).
2. Inspect only files related to the task.
3. Understand requirements and constraints; ask the user only about genuinely open decisions.
4. Choose the route.
5. Create the task ID and file.
6. Write an executable plan.
7. Build an actual prototype in `.ai/assets/<ID>/` if the task is visual and needs it.
8. Define acceptance criteria and required tests.
9. Record Git branch and base commit.
10. Add the task to `TASKS.md`.
11. Set status `READY` once core requirements are resolved.
12. Give the user the task ID and the execute command (e.g. `نفذ ATB-0001`).
13. Stop.

## 6. Execution workflow
1. Read the task file.
2. Read instructions and project context.
3. Check `git status`, branch and existing changes.
4. Verify the plan still matches the code.
5. Do not re-analyze the whole project.
6. Do not reinvent the design.
7. Implement the plan.
8. Test the functionality.
9. Fix errors.
10. Document any necessary deviation from the plan.
11. Checkpoint after each significant phase (§8).
12. Record real test results.
13. Update task status (and `TASKS.md`).
14. Give the user a short summary, the task ID and the next step.

## 7. Review workflow
- Read the original plan and acceptance criteria.
- Review the Git diff for the task; separate task changes from unrelated changes.
- Check code quality, design and security; check regression risks.
- Record findings by severity (Critical / High / Medium / Low) with file:line references.
- Do not edit code during review unless the user asks.
- Set status `DONE` or `CHANGES_REQUESTED`.
- Never claim a visual review without actually viewing the UI.

## 8. Checkpoint & handover
After every significant phase, update the task file's **Checkpoint** section:
Completed work · Modified files · Current branch · Current HEAD · Uncommitted changes ·
Tests actually executed · Test results · Remaining work · Blockers · Exact next step.

Do not wait for the end of the session. On resume, verify the actual code state; do not rely on docs alone.

## 9. Context & usage optimization
- Read only required files; never read all historical tasks.
- Don't repeat finished work or information already stored in another memory file.
- No deep analysis for simple tasks; no double review for simple tasks.
- Don't re-open settled decisions without a reason.
- No long, low-value logs. Update `PROJECT.md` only for lasting, important changes.
- Keep every task resumable by any assistant.

## 10. Metrics (optional)
Append one row per finished task to `METRICS.md`. Record only real values; leave unknown fields as `—`.
