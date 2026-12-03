# Auto-run

Install the official Codex and Claude Code CLIs and sign in to each. Use a Git checkout you trust with AI Task Bridge installed. Open a regular terminal such as Windows PowerShell outside the Codex app sandbox, and run these commands from the project root.

```sh
npx ai-task-bridge run ATB-0004 --dry-run
npx ai-task-bridge run ATB-0004
```

The preview prints argument arrays and stdin prompts. A real run uses the agents one at a time, reads task status after each step, and completes at most two fix rounds by default. A CRITICAL reviewer records approval in the Checkpoint and leaves the task at TESTED for the user.

Live output shows agent activity, checkpoint updates, and heartbeats. Use `--quiet` to suppress the activity feed. Run `atb status` separately to see active steps. Review the working tree with `git status` and `git diff`, then commit after review.

## Unattended runs

From Claude Code, ask for `RUN <ID>` or `PLAN+RUN` to launch the run in the background. For long or scheduled runs, Claude Code may warn that its sign-in can expire and suggest `claude setup-token`. Keep the token outside the repository.

## Configuration

An optional `auto` object in `.ai/config.json` sets the defaults:

```json
{
  "implementer": "codex",
  "reviewer": "claude",
  "maxFixRounds": 2,
  "stepTimeoutMinutes": 45,
  "reviewCommands": ["npm test"]
}
```

Flags `--implementer`, `--reviewer`, `--max-fix-rounds`, and `--timeout` override the corresponding fields. Use distinct agents. The timeout is in minutes. A fix cap of zero still allows the implementation and first review.

`reviewCommands` sets the local verification commands allowed when Claude is the reviewer or implementer. Examples include `pytest -q`, `go test ./...`, and `npm run lint`. Each entry must be a nonempty string of at most 200 characters with no leading or trailing whitespace. Newlines, NUL, `*`, parentheses, `;`, `&`, `|`, backticks, `>` and `<` are disallowed.

## Stops and records

| Exit code | Meaning |
| --- | --- |
| 0 | DONE, or successful preview |
| 1 | Invalid invocation, task not ready, or launch refused |
| 4 | BLOCKED, agent failure, timeout, interruption, or unexpected status |
| 5 | Fix round cap reached |
| 6 | Awaiting user approval for a CRITICAL task |

On failure, inspect the task Checkpoint and the raw logs in `.ai/.runs/<ID>/`. Resolve the issue, then rerun the same command. Store raw logs locally and review them before sharing. Each run adds a row to `.ai/METRICS.md`. If the lock remains, verify that ATB and its agent subprocesses have stopped before removing `.ai/.atb-lock`.

Codex runs with workspace-write and approval requests disabled. Claude review uses tool permissions for reads, the task file, and selected local verification commands. Follow your workspace policies and use a trusted checkout. For tool permission details, see the [Claude Code settings documentation](https://code.claude.com/docs/en/settings).
