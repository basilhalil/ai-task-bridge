# AI Task Bridge

[![CI](https://github.com/basilhalil/ai-task-bridge/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/basilhalil/ai-task-bridge/actions/workflows/ci.yml)

A shared Markdown workflow for planning with Claude Code and implementing with Codex. Each task has a plan, status, and checkpoint in `.ai/` so either assistant can pick up where the other stopped.

[العربية](README.ar.md)

## Quickstart

1. With Node.js 22 or newer, run `npx ai-task-bridge init` from your project. Review the plan and confirm.
2. In Claude Code, say `PLAN: <feature>`. For the first task, ask Claude to fill `.ai/PROJECT.md` from the repository.
3. In Codex, say `EXECUTE <task ID>` using the ID Claude gave you.

Or let Claude Code do step 1. Paste this into a Claude Code session in your project:

```text
Install AI Task Bridge in this project. Run `npx ai-task-bridge init --dry-run` and show me the plan. After I confirm, run it again with `--yes`. Then run `npx ai-task-bridge doctor`, read `.ai/PROTOCOL.md`, and tell me you are ready.
```

For [optional auto-run](docs/auto-run.md), say `PLAN+RUN: <feature>` or run `npx ai-task-bridge run <ID>` for an existing task.

Auto-run requires a Git repository, signed-in Codex CLI and Claude Code installations, and a regular terminal outside the Codex app.

Auto-run streams activity, checkpoint updates, and heartbeats. Use `--quiet` for step results only.

On Windows, if PowerShell's execution policy blocks `npx`, use `npx.cmd ai-task-bridge init`.

The npm command becomes available after release. From a source checkout, use `node /path/to/ai-task-bridge/bin/atb.js init --dir /path/to/project`.

## Commands

| Command | Purpose |
| --- | --- |
| `atb init` | Install. Use `--dir`, `--prefix` or `--lang` to customize it. |
| `atb update` | Update managed blocks and unchanged protocol files. |
| `atb doctor --budget` | Validate installation, task metadata and the 8 KiB context budget. |
| `atb status --write` | Regenerate the task index. Omit `--write` to preview it. |
| `npx ai-task-bridge run <ID>` | [Optional auto-run](docs/auto-run.md) for implementation, review, and fixes. Use `--dry-run` to preview. |

Use `--dry-run` to preview installs and updates. Non-interactive writes require `--yes`. The CLI runs locally with zero runtime dependencies.

See the [quickstart and FAQ](docs/quickstart.md), [protocol](docs/protocol.md), or [v2.0 migration](docs/migration.md).
