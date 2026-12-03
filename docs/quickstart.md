# Quickstart and FAQ

Follow the [three-step quickstart](../README.md). Open both assistants in the same project. Use `npx ai-task-bridge <command>` after release, or the `atb` alias when you have installed the package globally.

On Windows, if PowerShell's execution policy blocks `npx`, use `npx.cmd ai-task-bridge <command>` (for example, `npx.cmd ai-task-bridge init`). [PowerShell execution policies](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_execution_policies?view=powershell-5.1)

## What happens to existing instructions?

The installer adds or refreshes a marked block and preserves bytes outside it. Originals of changed files go in `.ai/.backup/`. Keep local instructions outside the block.

## What does the exit code mean?

| Code | Meaning |
| --- | --- |
| 0 | Success, a dry run, or doctor warnings only |
| 1 | Invalid command, structure, or input, or an I/O failure |
| 2 | Confirmation required or declined |
| 3 | A managed file has local edits. Review its `.atb-new` candidate. |

For a conflict, compare the candidate and local file. Move project instructions into user-owned files and adopt the candidate if appropriate. Run `atb update` again to record the new baseline. Remove the sidecar manually once you no longer need it.

## Do I need Git?

The workflow also works in a shared folder. Git gives you a history and lets you share task files across checkouts. Keep backups local.
