# ATB-0003 — Auto-run design

Author: Claude (Architect) · 2026-12-03 · Status: approved for implementation

## 1. Goal
Remove the manual relay ("نفذ" in Codex → "راجع" in Claude → "أصلح" in Codex …). One command runs the whole loop. Nothing changes for users who keep working manually.

## 2. Mechanism (no API, no MCP, no service)
Both agents have official headless CLIs that run on the user's existing subscription login:

| Agent | Headless command (verify exact flags with `--help` at implementation) |
|---|---|
| Codex | `codex exec --sandbox workspace-write -o <lastmsg file> "<prompt>"` · the default sandbox is read-only; `--full-auto` is deprecated; it requires a Git repo |
| Claude Code | `claude -p "<prompt>" --output-format json --allowedTools … --disallowedTools …` |

A deterministic Node orchestrator, `atb run <ID>`, spawns them **one at a time** and decides the next step **only from the task's front matter `status`**. No LLM sits in the control loop.

## 3. State machine
```
status READY / IN_PROGRESS      → implementer: "EXECUTE <ID>"  → expect TESTED | BLOCKED
status CHANGES_REQUESTED        → implementer: "FIX <ID>"      → expect TESTED | BLOCKED   (fixRound++)
status TESTED (not yet reviewed in this run, or after a fix)
                                → reviewer:    "REVIEW <ID>"   → expect DONE | CHANGES_REQUESTED
status DONE                     → stop ✔ (exit 0)
status BLOCKED                  → stop (exit 4); print reason from Checkpoint + resume command
fixRound > maxFixRounds         → stop (exit 5) "needs you"; status stays CHANGES_REQUESTED
CRITICAL route                  → the reviewer never sets DONE; after an approving review → stop (exit 6) "awaiting user approval"
PLANNING                        → refuse (exit 1): the plan isn't ready
```
- After every step, the orchestrator re-reads the front matter.
- **Status unchanged, or an unexpected value** → stop (exit 4) and append an orchestrator note to the Checkpoint.
- **Agent process exits non-zero, times out, or is interrupted (Ctrl+C):** kill the child, append a note ("auto-run stopped at <step>: <reason>; resume with `atb run <ID>`"), exit 4.
  - Usage-limit errors arrive here too. RESUME already handles continuing.

## 4. Prompts (fixed templates, in English, ID validated by regex; nothing else interpolated)
- **Implementer:** `EXECUTE <ID>` (or `FIX <ID>`), followed by:
  - Follow `.ai/protocol/execute.md`.
  - This is a non-interactive run: never ask the user a question. If you cannot proceed, set `status: BLOCKED` and write the reason in the Checkpoint.
  - Never push, publish, deploy, rewrite history or delete user files.
  - Finish by setting `status: TESTED` or `BLOCKED`.
- **Reviewer:** `REVIEW <ID>`, followed by:
  - Follow `.ai/protocol/review.md`.
  - Do not edit code; edit only the task file.
  - Set `DONE` or `CHANGES_REQUESTED`. For route CRITICAL, never set DONE: record "Review: approved, awaiting user approval" and leave `TESTED`.
  - No visual review is possible in this run; say so for DESIGN tasks.

## 5. Safety
- **Codex:** `--sandbox workspace-write` (network off by default in that sandbox, so it cannot push). Never `--dangerously-bypass-approvals-and-sandbox`.
- **Claude reviewer:**
  - allowed: `Read Grep Glob Edit(.ai/tasks/**) Bash(npm test:*) Bash(node bin/atb.js:*) Bash(git diff:*) Bash(git status:*) Bash(git log:*)`
  - disallowed: `Bash(git push:*) Bash(npm publish:*)`
  - Exact rule syntax to be verified with `claude --help` and the docs.
- **One run at a time:** the orchestrator takes `.ai/.atb-lock`, reusing the ATB-0001 lock (PID message, recovery hint). Agents still use `active_agent` inside the task.
- **The orchestrator never commits, pushes or publishes.** Agents follow the existing protocol rules (local commits allowed, push only with user approval, so never in auto-run).
- **Windows:** npm bins are `.cmd` shims. Spawning `.cmd` needs `shell: true` (Node security change since 2024). This is safe only because the prompt is built from fixed text plus a regex-validated ID. Prefer resolving the real executable when possible.

## 6. Configuration (`.ai/config.json`, optional section; defaults shown)
```json
"auto": { "implementer": "codex", "reviewer": "claude", "maxFixRounds": 2, "stepTimeoutMinutes": 45 }
```
- Roles can be swapped (e.g. Claude implements, Codex reviews). Implementer ≠ reviewer is enforced.
- **CLI flags override config:** `--implementer`, `--reviewer`, `--max-fix-rounds`, `--timeout`, `--dry-run`.

## 7. Output & records
- **Live terminal:** one line per step, e.g. `[1/≤5] Codex  EXECUTE ATB-0004 … TESTED (6m12s)`, plus a final summary and the next command.
- **Raw agent output** goes to `.ai/.runs/<ID>/<UTC>-<step>-<agent>.log` (git-ignored; added to the installed `.ai/.gitignore` by `update`).
- **Task file:** agents write their own checkpoints. The orchestrator only appends short notes when it stops abnormally, written with backup and atomic write.
- **`METRICS.md` row** appended at the end, with real values only:
  - route, implementer, reviewer, elapsed time, fix rounds, final status.
  - Model versions only if the CLI reports them; usage always `—`.

## 8. Entry points
- **Terminal:** `npx ai-task-bridge run ATB-0004`.
- **From a Claude chat — "خطط وشغّل: …" / "PLAN+RUN: …":** Claude plans, then starts `atb run <ID>` in the background, and reports when it finishes. Also "شغّل ATB-0004" / "RUN ATB-0004".
- **From Codex:** same `atb run`, with roles swapped if the user wants.
- **Manual flow:** unchanged and remains the default.

## 9. Testing without real agents
- **Fake agents:** integration tests put stub `codex` / `claude` executables (Node scripts + `.cmd` shims on Windows) first on `PATH`. Each stub rewrites the task's `status` according to a scripted scenario.
- **Scenarios:**
  1. happy path (EXECUTE→TESTED→REVIEW→DONE)
  2. one fix round
  3. max fix rounds exceeded
  4. BLOCKED
  5. agent exit ≠ 0
  6. status unchanged
  7. timeout
  8. CRITICAL stops for approval
  9. PLANNING refused
  10. lock held
  11. `--dry-run` prints commands and spawns nothing
  12. ID with invalid characters rejected
  13. path with spaces + Arabic on Windows
- **CI:** runs on all three OS with the fakes. **The real end-to-end run is manual** (needs the user's logins).

## 10. Out of scope (v1)
- Automatic fallback to the other agent when one hits its limit (planned later; the RESUME command already covers it manually).
- Parallel tasks, a watch/daemon mode, notifications, a GUI.
